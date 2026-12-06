import {getConnInfo} from '@hono/node-server/conninfo'
import type {MiddlewareHandler} from 'hono'
import {Hono} from 'hono'
import {cors} from 'hono/cors'

import {authMiddleware} from './auth.js'
import {AudioCache} from './cache.js'
import {config} from './config.js'
import {
	getCacheKey,
	normalizeSpeechOptions,
	type SpeechOptions,
} from './core.js'
import {convertWavToOgg} from './ffmpeg.js'
import {logger} from './logger.js'
import {VoicevoxError, VoicevoxServer} from './voicevox.js'

const app = new Hono()

const cache = new AudioCache()
const voicevox = new VoicevoxServer()

const requests = new Map<string, number[]>()

function getRequestIp(c: Parameters<MiddlewareHandler>[0]): string {
	const forwardedFor = c.req.header('x-forwarded-for')

	if (forwardedFor) {
		return forwardedFor.split(',')[0]?.trim() || 'unknown'
	}

	const realIp = c.req.header('x-real-ip')

	if (realIp) {
		return realIp
	}

	return getConnInfo(c).remote.address || 'unknown'
}

const rateLimitMiddleware: MiddlewareHandler = async function (c, next) {
	const ip = getRequestIp(c)
	const now = Date.now()
	const windowStart = now - config.rateLimit.window

	const timestamps = (requests.get(ip) ?? []).filter(function (timestamp) {
		return timestamp > windowStart
	})

	const requestCount = timestamps.length + 1
	const requestsRemaining = Math.max(0, config.rateLimit.max - requestCount)

	if (timestamps.length >= config.rateLimit.max) {
		requests.set(ip, timestamps)

		logger.rateLimit(ip, requestCount)

		const retryAfter = Math.ceil(
			(timestamps[0]! + config.rateLimit.window - now) / 1000,
		)

		c.header('Retry-After', String(retryAfter))

		return c.json(
			{
				error: {
					code: 'RATE_LIMIT_EXCEEDED',
					message: 'Too many requests. Please try again later.',
				},
			},
			429,
		)
	}

	timestamps.push(now)
	requests.set(ip, timestamps)

	logger.request(ip, requestCount, requestsRemaining)

	await next()
}

app.use(
	'*',
	cors({
		origin: function (origin) {
			if (config.corsOrigins.includes('*')) {
				return '*'
			}

			if (/^https?:\/\/localhost(?::\d+)?$/.test(origin)) {
				return origin
			}

			return config.corsOrigins.includes(origin) ? origin : null
		},
		allowMethods: ['GET', 'OPTIONS'],
		allowHeaders: ['Content-Type', 'Authorization'],
		maxAge: 86400,
	}),
)

app.use('/v1/*', rateLimitMiddleware)
app.use('/v1/*', authMiddleware)

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSpeechOptions(value: unknown): value is SpeechOptions {
	if (!isRecord(value)) return false

	if (
		typeof value.input !== 'string' ||
		value.input.trim() === '' ||
		typeof value.speaker !== 'number' ||
		!Number.isSafeInteger(value.speaker) ||
		value.speaker < 0
	) {
		return false
	}

	if (
		value.speed !== undefined &&
		(typeof value.speed !== 'number' || !Number.isFinite(value.speed))
	) {
		return false
	}

	if (
		value.volume !== undefined &&
		(typeof value.volume !== 'number' || !Number.isFinite(value.volume))
	) {
		return false
	}

	return true
}

function logVoicevoxError(error: unknown): void {
	if (error instanceof VoicevoxError) {
		logger.error('voicevox', error.message, {
			stage: error.stage,
			status: error.status,
			responseBody: error.responseBody,
			originalError: error.originalError,
		})

		return
	}

	logger.error('voicevox', 'Unexpected Voicevox generation error', error)
}

app.get('/v1/speakers', async function (c) {
	try {
		const speakers = await voicevox.getSpeakers()

		return c.json(speakers, 200, {
			'Cache-Control': 'private, max-age=604800, immutable',
		})
	} catch (error) {
		logVoicevoxError(error)

		return c.json(
			{
				error: {
					code: 'VOICEVOX_ERROR',
					message: 'Unable to retrieve the Voicevox speakers.',
				},
			},
			502,
		)
	}
})

app.get('/v1/audio/speech', async function (c) {
	const query = c.req.query()

	const options: unknown = {
		input: query.input,
		speaker:
			query.speaker === undefined || query.speaker.trim() === ''
				? undefined
				: Number(query.speaker),
		speed:
			query.speed === undefined || query.speed.trim() === ''
				? undefined
				: Number(query.speed),
		volume:
			query.volume === undefined || query.volume.trim() === ''
				? undefined
				: Number(query.volume),
	}

	if (!isSpeechOptions(options)) {
		return c.json(
			{
				error: {
					code: 'INVALID_REQUEST',
					message: 'The request must include a valid input and speaker.',
				},
			},
			400,
		)
	}

	const normalizedOptions = normalizeSpeechOptions(options)
	const hash = await getCacheKey(normalizedOptions)

	try {
		const audio = await cache.getOrGenerate(hash, async function () {
			const wav = await voicevox.generateSpeech(normalizedOptions)
			return convertWavToOgg(wav)
		})

		return c.body(new Uint8Array(audio), 200, {
			'Content-Type': 'audio/ogg',
			'Content-Length': String(audio.length),
			'Cache-Control': `private, max-age=${config.cache.maxAge}, immutable`,
			'X-Audio-Hash': hash,
		})
	} catch (error) {
		logVoicevoxError(error)

		return c.json(
			{
				error: {
					code: 'VOICEVOX_GENERATION_ERROR',
					message: 'An error occurred while generating audio.',
				},
			},
			502,
		)
	}
})

export default app
