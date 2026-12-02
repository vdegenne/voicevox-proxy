import {randomUUID} from 'node:crypto'
import {mkdir, readFile, rename, rm, writeFile} from 'node:fs/promises'
import {basename, dirname, join} from 'node:path'

import {config} from './config.js'
import {getAudioPath} from './core.js'
import {logger} from './logger.js'

type GenerateAudio = () => Promise<Buffer>

type UsageStats = Record<string, number>

export class AudioCache {
	private readonly memory = new Map<string, Buffer>()
	private readonly inFlight = new Map<string, Promise<Buffer>>()

	private memorySize = 0

	private stats: UsageStats = {}
	private statsLoaded = false
	private statsDirty = false
	private statsLoadPromise?: Promise<void>
	private statsWritePromise: Promise<void> = Promise.resolve()

	private readonly statsTimer: NodeJS.Timeout

	constructor(
		private readonly directory = config.cache.directory,
		private readonly memoryMaxBytes = config.cache.memoryMaxBytes,
	) {
		this.statsTimer = setInterval(() => {
			void this.flushStats()
		}, config.cache.statsFlushInterval)

		this.statsTimer.unref()
	}

	async getOrGenerate(hash: string, generate: GenerateAudio): Promise<Buffer> {
		await this.loadStats()

		const cached = this.getFromMemory(hash)

		if (cached) {
			this.recordUsage(hash)
			return cached
		}

		const existing = this.inFlight.get(hash)

		if (existing) {
			const audio = await existing
			this.recordUsage(hash)
			return audio
		}

		const generation = this.loadOrGenerate(hash, generate)

		this.inFlight.set(hash, generation)

		try {
			const audio = await generation
			this.recordUsage(hash)
			return audio
		} finally {
			if (this.inFlight.get(hash) === generation) {
				this.inFlight.delete(hash)
			}
		}
	}

	private getFromMemory(hash: string): Buffer | undefined {
		const audio = this.memory.get(hash)

		if (!audio) return undefined

		// Move the entry to the end to mark it as recently used.
		this.memory.delete(hash)
		this.memory.set(hash, audio)

		return audio
	}

	private addToMemory(hash: string, audio: Buffer): void {
		if (audio.length > this.memoryMaxBytes) return

		const existing = this.memory.get(hash)

		if (existing) {
			this.memorySize -= existing.length
			this.memory.delete(hash)
		}

		while (
			this.memorySize + audio.length > this.memoryMaxBytes &&
			this.memory.size > 0
		) {
			const oldestKey = this.memory.keys().next().value

			if (oldestKey === undefined) break

			const oldestAudio = this.memory.get(oldestKey)

			if (oldestAudio) {
				this.memorySize -= oldestAudio.length
			}

			this.memory.delete(oldestKey)
		}

		this.memory.set(hash, audio)
		this.memorySize += audio.length
	}

	private async loadOrGenerate(
		hash: string,
		generate: GenerateAudio,
	): Promise<Buffer> {
		const path = join(this.directory, getAudioPath(hash))

		try {
			const audio = await readFile(path)

			this.addToMemory(hash, audio)

			return audio
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
				logger.warn('cache', `Failed to read cached audio: ${path}`, error)
			}
		}

		const audio = await generate()

		this.addToMemory(hash, audio)

		try {
			await this.writeAtomically(path, audio)
		} catch (error) {
			// Cache failures must not prevent returning generated audio.
			logger.error('cache', `Failed to write cached audio: ${path}`, error)
		}

		return audio
	}

	private async writeAtomically(
		path: string,
		data: string | Buffer,
	): Promise<void> {
		await mkdir(dirname(path), {recursive: true})

		const temporaryPath = join(
			dirname(path),
			`.${basename(path)}.${randomUUID()}.tmp`,
		)

		try {
			await writeFile(temporaryPath, data)
			await rename(temporaryPath, path)
		} catch (error) {
			await rm(temporaryPath, {force: true}).catch(function () {})
			throw error
		}
	}

	private recordUsage(hash: string): void {
		this.stats[hash] = (this.stats[hash] ?? 0) + 1
		this.statsDirty = true
	}

	private async loadStats(): Promise<void> {
		if (this.statsLoaded) return

		if (!this.statsLoadPromise) {
			this.statsLoadPromise = (async () => {
				const path = join(this.directory, 'stats.json')

				try {
					const content = await readFile(path, 'utf8')
					const parsed: unknown = JSON.parse(content)

					if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
						this.stats = parsed as UsageStats
					} else {
						throw new Error('Invalid stats.json format')
					}
				} catch (error) {
					if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
						logger.error('cache', 'Failed to load cache statistics', error)
					}
				}

				this.statsLoaded = true
			})()
		}

		await this.statsLoadPromise
	}

	private async flushStats(): Promise<void> {
		await this.loadStats()

		if (!this.statsDirty) return

		const snapshot = {...this.stats}
		this.statsDirty = false

		this.statsWritePromise = this.statsWritePromise.then(async () => {
			const path = join(this.directory, 'stats.json')

			try {
				await this.writeAtomically(path, JSON.stringify(snapshot, null, 2))
			} catch (error) {
				this.statsDirty = true
				logger.error('cache', 'Failed to save cache statistics', error)
			}
		})

		await this.statsWritePromise
	}
}
