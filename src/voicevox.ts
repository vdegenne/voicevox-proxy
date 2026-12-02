import {config} from './config.js'
import type {SpeechOptions} from './core.js'
import {getVoiceNames, type VoicevoxSpeaker} from './voices.js'

export class VoicevoxError extends Error {
	constructor(
		public readonly stage: 'speakers' | 'audio_query' | 'synthesis',
		message: string,
		public readonly status?: number,
		public readonly responseBody?: string,
		public readonly originalError?: unknown,
	) {
		super(message)
		this.name = 'VoicevoxError'
	}
}

export class VoicevoxClient {
	private speakersPromise?: Promise<VoicevoxSpeaker[]>

	constructor(private readonly baseUrl = config.voicevox.url) {}

	async getVoices(): Promise<string[]> {
		const speakers = await this.getSpeakers()
		return getVoiceNames(speakers)
	}

	async generateSpeech(options: SpeechOptions): Promise<Buffer> {
		const speakers = await this.getSpeakers()
		const speakerId = this.getSpeakerId(speakers, options.speaker)

		const audioQueryUrl = new URL(`${this.baseUrl}/audio_query`)
		audioQueryUrl.searchParams.set('text', options.input)
		audioQueryUrl.searchParams.set('speaker', String(speakerId))

		const queryResponse = await this.fetch(
			audioQueryUrl,
			{method: 'POST'},
			'audio_query',
		)

		const queryText = await queryResponse.text()

		let audioQuery: Record<string, unknown>

		try {
			const parsed: unknown = JSON.parse(queryText)

			if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
				throw new Error('Invalid audio query response')
			}

			audioQuery = parsed as Record<string, unknown>
		} catch (error) {
			throw new VoicevoxError(
				'audio_query',
				'Failed to parse Voicevox audio query response',
				queryResponse.status,
				queryText,
				error,
			)
		}

		if (options.speed !== undefined) {
			audioQuery.speedScale = options.speed
		}

		if (options.volume !== undefined) {
			audioQuery.volumeScale = options.volume
		}

		const synthesisUrl = new URL(`${this.baseUrl}/synthesis`)
		synthesisUrl.searchParams.set('speaker', String(speakerId))

		const synthesisResponse = await this.fetch(
			synthesisUrl,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify(audioQuery),
			},
			'synthesis',
		)

		const audio = await synthesisResponse.arrayBuffer()

		return Buffer.from(audio)
	}

	private async getSpeakers(): Promise<VoicevoxSpeaker[]> {
		if (!this.speakersPromise) {
			this.speakersPromise = this.fetchSpeakers().catch((error: unknown) => {
				this.speakersPromise = undefined
				throw error
			})
		}

		return this.speakersPromise
	}

	private async fetchSpeakers(): Promise<VoicevoxSpeaker[]> {
		const response = await this.fetch(
			`${this.baseUrl}/speakers`,
			{method: 'GET'},
			'speakers',
		)

		const body = await response.text()

		try {
			const parsed: unknown = JSON.parse(body)

			if (!Array.isArray(parsed)) {
				throw new Error('Invalid speakers response')
			}

			return parsed as VoicevoxSpeaker[]
		} catch (error) {
			throw new VoicevoxError(
				'speakers',
				'Failed to parse Voicevox speakers response',
				response.status,
				body,
				error,
			)
		}
	}

	private getSpeakerId(
		speakers: VoicevoxSpeaker[],
		speakerName: string,
	): number {
		for (const speaker of speakers) {
			for (const style of speaker.styles) {
				const name = `${speaker.name} (${style.name})`

				if (name === speakerName) {
					return style.id
				}
			}
		}

		throw new VoicevoxError(
			'audio_query',
			`Unknown Voicevox speaker: ${speakerName}`,
		)
	}

	private async fetch(
		url: string | URL,
		init: RequestInit,
		stage: VoicevoxError['stage'],
	): Promise<Response> {
		let response: Response

		try {
			response = await globalThis.fetch(url, init)
		} catch (error) {
			throw new VoicevoxError(
				stage,
				'Failed to connect to the Voicevox engine',
				undefined,
				undefined,
				error,
			)
		}

		if (!response.ok) {
			const body = await response.text()

			throw new VoicevoxError(
				stage,
				`Voicevox returned HTTP ${response.status}`,
				response.status,
				body,
			)
		}

		return response
	}
}
