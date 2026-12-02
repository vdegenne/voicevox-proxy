import {createHash} from 'node:crypto'

export {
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

export function getCacheKey(options: SpeechOptions): string {
	const normalized = normalizeSpeechOptions(options)

	const payload = JSON.stringify({
		input: normalized.input,
		speaker: normalized.speaker,
		speed: normalized.speed,
		volume: normalized.volume,
	})

	return createHash('sha256').update(payload).digest('hex')
}

export function getAudioPath(hash: string): string {
	return `audio/${hash.slice(0, 2)}/${hash.slice(2, 4)}/${hash}.wav`
}
