import {spawn} from 'node:child_process'
import {constants} from 'node:fs'
import {access} from 'node:fs/promises'
import {delimiter, join} from 'node:path'
import {performance} from 'node:perf_hooks'

import {logger} from './logger.js'

const MINIMUM_VERSION = [5, 0, 0] as const

const STANDARD_DIRECTORIES = [
	'/usr/bin',
	'/usr/local/bin',
	'/opt/homebrew/bin',
	'/opt/local/bin',
]

export interface FFmpegInfo {
	path: string
	version: string
	versionNumber: [number, number, number]
}

let ffmpegInfo: FFmpegInfo | undefined

function runCommand(
	executable: string,
	args: string[],
	input?: Buffer,
): Promise<{stdout: Buffer; stderr: string}> {
	return new Promise(function (resolve, reject) {
		const child = spawn(executable, args, {
			stdio: ['pipe', 'pipe', 'pipe'],
		})

		const stdout: Buffer[] = []
		const stderr: Buffer[] = []

		child.stdout.on('data', function (chunk: Buffer) {
			stdout.push(chunk)
		})

		child.stderr.on('data', function (chunk: Buffer) {
			stderr.push(chunk)
		})

		child.on('error', reject)

		child.on('close', function (code) {
			const errorOutput = Buffer.concat(stderr).toString('utf8')

			if (code !== 0) {
				reject(
					new Error(`FFmpeg exited with code ${code}: ${errorOutput.trim()}`),
				)
				return
			}

			resolve({
				stdout: Buffer.concat(stdout),
				stderr: errorOutput,
			})
		})

		child.stdin.on('error', function () {})
		child.stdin.end(input)
	})
}

async function findFFmpeg(): Promise<string> {
	const executable = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'

	const directories = [
		...(process.env.PATH ?? '').split(delimiter),
		...STANDARD_DIRECTORIES,
		...(process.platform === 'win32'
			? ['C:\\ffmpeg\\bin', 'C:\\Program Files\\ffmpeg\\bin']
			: []),
	]

	const checked = new Set<string>()

	for (const directory of directories) {
		if (!directory) continue

		const path = join(directory, executable)

		if (checked.has(path)) continue
		checked.add(path)

		try {
			await access(
				path,
				process.platform === 'win32' ? constants.F_OK : constants.X_OK,
			)

			return path
		} catch {
			// Try the next location.
		}
	}

	throw new Error(
		'FFmpeg was not found. Install FFmpeg and make sure it is available in PATH.',
	)
}

function parseVersion(output: string): [number, number, number] {
	const match = output.match(/ffmpeg version n?(\d+)\.(\d+)(?:\.(\d+))?/i)

	if (!match) {
		throw new Error(`Unable to parse FFmpeg version: ${output.trim()}`)
	}

	return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)]
}

function compareVersions(a: readonly number[], b: readonly number[]): number {
	for (let i = 0; i < 3; i++) {
		const difference = (a[i] ?? 0) - (b[i] ?? 0)

		if (difference !== 0) return difference
	}

	return 0
}

export async function initializeFFmpeg(): Promise<FFmpegInfo> {
	if (ffmpegInfo) return ffmpegInfo

	const path = await findFFmpeg()

	const versionResult = await runCommand(path, ['-version'])
	const version = versionResult.stdout.toString('utf8').split('\n')[0] ?? ''
	const versionNumber = parseVersion(version)

	if (compareVersions(versionNumber, MINIMUM_VERSION) < 0) {
		throw new Error(
			`FFmpeg ${versionNumber.join('.')} is too old. Minimum required version is ${MINIMUM_VERSION.join('.')}.`,
		)
	}

	const encoderResult = await runCommand(path, ['-hide_banner', '-encoders'])

	if (!/^\s*A\S*D\s+libopus\s/m.test(encoderResult.stdout.toString('utf8'))) {
		throw new Error(
			'FFmpeg was found, but it does not provide the libopus encoder.',
		)
	}

	ffmpegInfo = {
		path,
		version: version.replace(/^ffmpeg version /i, ''),
		versionNumber,
	}

	logger.info('conversion', `Found FFmpeg ${ffmpegInfo.version}`, {
		path,
	})

	return ffmpegInfo
}

export function getFFmpegInfo(): FFmpegInfo {
	if (!ffmpegInfo) {
		throw new Error('FFmpeg has not been initialized.')
	}

	return ffmpegInfo
}

export async function convertWavToOgg(wav: Buffer): Promise<Buffer> {
	const {path} = getFFmpegInfo()
	const startedAt = performance.now()

	try {
		const result = await runCommand(
			path,
			[
				'-hide_banner',
				'-loglevel',
				'error',
				'-f',
				'wav',
				'-i',
				'pipe:0',
				'-c:a',
				'libopus',
				'-b:a',
				'32k',
				'-vbr',
				'on',
				'-f',
				'ogg',
				'pipe:1',
			],
			wav,
		)

		const ogg = result.stdout
		const duration = performance.now() - startedAt

		logger.info('conversion', 'WAV converted to Ogg/Opus', {
			inputBytes: wav.length,
			outputBytes: ogg.length,
			durationMs: Number(duration.toFixed(2)),
		})

		return ogg
	} catch (error) {
		logger.error('conversion', 'WAV to Ogg conversion failed', error)
		throw error
	}
}
