#!/usr/bin/env node

import {serve} from '@hono/node-server'

import {config} from './config.js'
import {logger} from './logger.js'
import app from './proxy.js'

const colors = {
	reset: '\x1b[0m',
	cyan: '\x1b[36m',
	bold: '\x1b[1m',
	green: '\x1b[32m',
	red: '\x1b[31m',
	dim: '\x1b[2m',
}

const HEALTH_CHECK_INTERVAL = 30_000
const HEALTH_CHECK_TIMEOUT = 5_000

let upstreamAvailable: boolean | undefined
let healthCheckTimer: NodeJS.Timeout | undefined
let shuttingDown = false

interface UpstreamStatus {
	available: boolean
	version?: string
}

async function checkUpstream(): Promise<UpstreamStatus> {
	try {
		const response = await fetch(new URL('/version', config.voicevox.url), {
			signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT),
		})

		if (!response.ok) {
			throw new Error(`Voicevox returned HTTP ${response.status}`)
		}

		const version = (await response.text()).trim()
		const wasUnavailable = upstreamAvailable === false

		upstreamAvailable = true

		if (wasUnavailable) {
			logger.info(
				'upstream',
				`Voicevox engine is back online (version ${version})`,
			)
		}

		return {
			available: true,
			version,
		}
	} catch (error) {
		const wasAvailable = upstreamAvailable !== false

		upstreamAvailable = false

		if (wasAvailable) {
			logger.error('upstream', 'Voicevox engine is unavailable', error)
		}

		return {
			available: false,
		}
	}
}

function printBanner(upstream: UpstreamStatus): void {
	const rows = [
		`Server: ${`http://${config.server.host}:${config.server.port}`}`,
		`Voicevox: ${config.voicevox.url}`,
		`Upstream: ${
			upstream.available
				? `Online${upstream.version ? ` (${upstream.version})` : ''}`
				: 'Offline'
		}`,
		`Firebase auth: ${config.firebase.serviceAccountPath ? 'Enabled' : 'Disabled'}`,
		`Cache: ${config.cache.directory}`,
	]

	const width = Math.max(
		48,
		...rows.map(function (row) {
			return row.length
		}),
	)

	const border = '─'.repeat(width + 2)

	function center(value: string): string {
		const left = Math.floor((width - value.length) / 2)
		const right = width - value.length - left

		return ' '.repeat(left) + value + ' '.repeat(right)
	}

	console.log()
	console.log(`${colors.cyan}╭${border}╮${colors.reset}`)
	console.log(
		`${colors.cyan}│${colors.reset}${colors.bold}${center('VOICEVOX PROXY')}${colors.reset}${colors.cyan}│${colors.reset}`,
	)
	console.log(`${colors.cyan}├${border}┤${colors.reset}`)

	for (const row of rows) {
		const statusColor = row.startsWith('Upstream:')
			? upstream.available
				? colors.green
				: colors.red
			: ''

		console.log(
			`${colors.cyan}│${colors.reset} ${statusColor}${row.padEnd(width)}${colors.reset} ${colors.cyan}│${colors.reset}`,
		)
	}

	console.log(`${colors.cyan}╰${border}╯${colors.reset}`)
	console.log()
}

async function startMonitoring(): Promise<void> {
	const status = await checkUpstream()

	printBanner(status)

	healthCheckTimer = setInterval(function () {
		void checkUpstream()
	}, HEALTH_CHECK_INTERVAL)

	healthCheckTimer.unref()
}

const server = serve(
	{
		fetch: app.fetch,
		hostname: config.server.host,
		port: config.server.port,
	},
	function () {
		void startMonitoring()
	},
)

function shutdown(signal: string): void {
	if (shuttingDown) return

	shuttingDown = true

	if (healthCheckTimer) {
		clearInterval(healthCheckTimer)
	}

	logger.info('server', `Received ${signal}, shutting down...`)

	server.close(function (error) {
		if (error) {
			logger.error('server', 'Failed to close HTTP server', error)
			process.exitCode = 1
			return
		}

		logger.info('server', 'HTTP server closed')
	})
}

server.on('error', function (error) {
	logger.error('server', 'HTTP server error', error)
	process.exitCode = 1
})

process.once('SIGINT', function () {
	shutdown('SIGINT')
})

process.once('SIGTERM', function () {
	shutdown('SIGTERM')
})
