export {
	getVoiceFromKey,
	getVoiceInfo,
	VOICES,
	type VoiceInfo,
	type VoicevoxSpeaker,
	type VoicevoxStyle,
} from './voices.js'

export interface SpeechOptions {
	input: string
	speaker: number
	speed?: number
	volume?: number
}

export function normalizeSpeechOptions(options: SpeechOptions): SpeechOptions {
	function normalize(value: string): string {
		return value.replace(/[^\S\r\n]+/g, ' ').trim()
	}

	return {
		...options,
		input: normalize(options.input),
	}
}

export async function getCacheKey(options: SpeechOptions): Promise<string> {
	const normalized = normalizeSpeechOptions(options)

	const payload = JSON.stringify({
		input: normalized.input,
		speaker: normalized.speaker,
		speed: normalized.speed,
		volume: normalized.volume,
	})

	const data = new TextEncoder().encode(payload)
	const hash = await globalThis.crypto.subtle.digest('SHA-256', data)

	return Array.from(new Uint8Array(hash))
		.map(function (byte) {
			return byte.toString(16).padStart(2, '0')
		})
		.join('')
}

export function getAudioPath(hash: string): string {
	return `audio/${hash.slice(0, 2)}/${hash.slice(2, 4)}/${hash}.ogg`
}
