import {getCacheKey, type SpeechOptions, type VoicevoxSpeaker} from './core.js'

export interface AuthHeaders {
	Authorization?: `Bearer ${string}`
}

export interface FetchOptions {
	headers?: Record<string, string> & AuthHeaders
}

export interface AudioRequest {
	key: string
	audio: () => Promise<Blob>
}

type CachedAudio = Blob | Promise<Blob>

export class VoicevoxProxyClient {
	endpoint: string

	speakers: VoicevoxSpeaker[] = []

	private cache = new Map<string, CachedAudio>()

	constructor({
		endpoint = 'http://127.0.0.1:50022',
	}: {
		endpoint?: string
	} = {}) {
		this.endpoint = endpoint.replace(/\/+$/, '')
	}

	async getAudio(
		options: SpeechOptions,
		fetchOptions: FetchOptions = {},
	): Promise<Blob> {
		const key = await getCacheKey(options)

		return this.getCachedAudio(key, options, fetchOptions)
	}

	async createAudioRequest(
		options: SpeechOptions,
		fetchOptions: FetchOptions = {},
	): Promise<AudioRequest> {
		const key = await getCacheKey(options)

		return {
			key,
			audio: () => this.getCachedAudio(key, options, fetchOptions),
		}
	}

	async getSpeakers(
		fetchOptions: FetchOptions = {},
	): Promise<VoicevoxSpeaker[]> {
		if (this.speakers.length > 0) {
			return this.speakers
		}

		const response = await this.fetch(`${this.endpoint}/v1/speakers`, {
			headers: new Headers(fetchOptions.headers),
		})

		if (!response.ok) {
			throw await this.createResponseError(
				response,
				'Failed to retrieve Voicevox speakers',
			)
		}

		const speakers: unknown = await response.json()

		if (
			!Array.isArray(speakers) ||
			!speakers.every(function (speaker) {
				return (
					typeof speaker === 'object' &&
					speaker !== null &&
					'name' in speaker &&
					typeof speaker.name === 'string' &&
					'styles' in speaker &&
					Array.isArray(speaker.styles) &&
					speaker.styles.every(function (style: unknown) {
						return (
							typeof style === 'object' &&
							style !== null &&
							'name' in style &&
							typeof style.name === 'string' &&
							'id' in style &&
							typeof style.id === 'number'
						)
					})
				)
			})
		) {
			throw new Error('Voicevox proxy returned an invalid speaker catalogue')
		}

		this.speakers = speakers as VoicevoxSpeaker[]

		return this.speakers
	}

	private async getCachedAudio(
		key: string,
		options: SpeechOptions,
		fetchOptions: FetchOptions,
	): Promise<Blob> {
		const cached = this.cache.get(key)

		if (cached) {
			return cached
		}

		const promise = this.fetchAudio(options, fetchOptions)
		this.cache.set(key, promise)

		try {
			const blob = await promise
			this.cache.set(key, blob)
			return blob
		} catch (error) {
			if (this.cache.get(key) === promise) {
				this.cache.delete(key)
			}

			throw error
		}
	}

	protected async fetchAudio(
		options: SpeechOptions,
		fetchOptions: FetchOptions,
	): Promise<Blob> {
		const url = new URL(`${this.endpoint}/v1/audio/speech`)

		url.searchParams.set('input', options.input)
		url.searchParams.set('speaker', String(options.speaker))

		if (options.speed !== undefined) {
			url.searchParams.set('speed', String(options.speed))
		}

		if (options.volume !== undefined) {
			url.searchParams.set('volume', String(options.volume))
		}

		const response = await this.fetch(url.toString(), {
			headers: new Headers(fetchOptions.headers),
		})

		if (!response.ok) {
			throw await this.createResponseError(
				response,
				'Voicevox synthesis failed',
			)
		}

		return response.blob()
	}

	// HTTP

	private async fetch(url: string, options?: RequestInit): Promise<Response> {
		try {
			return await fetch(url, options)
		} catch (error) {
			const path = new URL(url).pathname

			throw new Error(
				`Voicevox proxy request failed for ${path}. Is the proxy running?`,
				{cause: error},
			)
		}
	}

	// Errors

	private async createResponseError(
		response: Response,
		fallback: string,
	): Promise<Error> {
		try {
			const body: unknown = await response.json()

			if (typeof body === 'object' && body !== null && 'error' in body) {
				const error = body.error

				if (
					typeof error === 'object' &&
					error !== null &&
					'message' in error &&
					typeof error.message === 'string'
				) {
					return new Error(error.message)
				}
			}
		} catch {
			// The response body is not valid JSON.
		}

		return new Error(`${fallback}: ${response.status} ${response.statusText}`)
	}
}
