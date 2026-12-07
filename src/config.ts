import 'dotenv/config'

import {existsSync} from 'node:fs'
import {resolve} from 'node:path'

function getPositiveInteger(name: string, fallback: number): number {
	const value = process.env[name]

	if (value === undefined || value.trim() === '') return fallback

	const parsed = Number(value)

	if (!Number.isSafeInteger(parsed) || parsed <= 0) {
		throw new Error(`${name} must be a positive integer`)
	}

	return parsed
}

const nodeEnv = process.env.NODE_ENV || 'production'

const serviceAccountPath = resolve(
	process.env.FIREBASE_SERVICE_ACCOUNT ?? './serviceAccountKey.json',
)

export const config = {
	nodeEnv,
	isDevelopment: nodeEnv.startsWith('dev'),

	server: {
		host: process.env.HOST || '0.0.0.0',
		port: getPositiveInteger('PORT', 50022),
	},

	voicevox: {
		url: (process.env.VOICEVOX_URL || 'http://127.0.0.1:50021').replace(
			/\/+$/,
			'',
		),
	},

	cache: {
		directory: resolve(process.env.CACHE_DIR || './data/voicevox'),
		memoryMaxBytes: getPositiveInteger(
			'MEMORY_CACHE_MAX_BYTES',
			64 * 1024 * 1024,
		),
		statsFlushInterval: getPositiveInteger('STATS_FLUSH_INTERVAL', 5000),
		// maxAge: 31536000, // 1 year
		maxAge: 2592000, // 30 jours
	},

	firebase: {
		serviceAccountPath: existsSync(serviceAccountPath)
			? serviceAccountPath
			: null,
	},

	corsOrigins:
		process.env.CORS_ORIGINS?.split(',')
			.map(function (origin) {
				return origin.trim()
			})
			.filter(Boolean) ?? [],

	rateLimit: {
		max: getPositiveInteger('RATE_LIMIT_MAX', 10),
		window: getPositiveInteger('RATE_LIMIT_WINDOW', 60_000),
	},
} as const
