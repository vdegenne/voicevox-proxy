#!/usr/bin/env node

import {readFileSync} from 'node:fs'

import {serve} from '@hono/node-server'

import {config} from './config.js'
import {getFFmpegInfo, initializeFFmpeg} from './ffmpeg.js'
import {logger} from './logger.js'
import app from './proxy.js'

const HEALTH_CHECK_INTERVAL = 30_000
const HEALTH_CHECK_TIMEOUT = 5_000

const colors = {
	reset: '\x1B[0m',
	bold: '\x1B[1m',
	dim: '\x1B[2m',
	green: '\x1B[32m',
	red: '\x1B[31m',
	cyan: '\x1B[36m',
	yellow: '\x1B[33m',
}

const {version} = JSON.parse(
	readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as {version: string}

let upstreamAvailable: boolean | undefined
let healthCheckTimer: NodeJS.Timeout | undefined
let shuttingDown = false

interface UpstreamStatus {
	available: boolean
	version?: string
}

function status(
	loaded: boolean,
	success = 'Loaded',
	failure = 'Missing',
): string {
	return loaded
		? `${colors.green}● ${success}${colors.reset}`
		: `${colors.red}● ${failure}${colors.reset}`
}

function formatBytes(bytes: number): string {
	if (bytes < 1024 * 1024) {
		return `${(bytes / 1024).toFixed(0)} KB`
	}

	return `${(bytes / (1024 * 1024)).toFixed(0)} MB`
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
	const serviceAccountConfigured = Boolean(config.firebase.serviceAccountPath)
	const corsOrigins = config.corsOrigins
	const ffmpeg = getFFmpegInfo()

	const upstreamStatus = upstream.available
		? `${colors.green}● Online${upstream.version ? ` (${upstream.version})` : ''}${colors.reset}`
		: `${colors.red}● Offline${colors.reset}`

	const title = 'VOICEVOX PROXY'
	const width = 46
	const padding = Math.floor((width - title.length) / 2)
	const centeredTitle = `${' '.repeat(padding)}${title}${' '.repeat(width - title.length - padding)}`

	console.log(`
${colors.cyan}${colors.bold}╭${'─'.repeat(width)}╮
│${centeredTitle}│
╰${'─'.repeat(width)}╯${colors.reset}

  ${colors.dim}SERVER${colors.reset}
  ${colors.bold}Version${colors.reset}          ${version}
  ${colors.bold}Address${colors.reset}          http://${config.server.host}:${config.server.port}
  ${colors.bold}Node.js${colors.reset}          ${process.version}

  ${colors.dim}SERVICES${colors.reset}
  ${colors.bold}Voicevox Engine${colors.reset}  ${upstreamStatus} @ ${config.voicevox.url}
  ${colors.bold}FFmpeg${colors.reset}           ${colors.green}● ${ffmpeg.version}${colors.reset}
  ${colors.bold}Service account${colors.reset}  ${status(serviceAccountConfigured, 'Configured', 'Missing')}
  ${colors.bold}Firebase Auth${colors.reset}    ${status(serviceAccountConfigured, 'Enabled', 'Disabled')}

  ${colors.dim}STORAGE${colors.reset}
  ${colors.bold}Cache directory${colors.reset}  ${config.cache.directory}
  ${colors.bold}Memory cache${colors.reset}     ${formatBytes(config.cache.memoryMaxBytes)}

  ${colors.dim}CORS ORIGINS (${corsOrigins.length + 1})${colors.reset}
  ${colors.green}●${colors.reset} http://localhost:*
${
	corsOrigins.length
		? corsOrigins
				.map(function (origin) {
					return `  ${colors.green}●${colors.reset} ${origin}`
				})
				.join('\n')
		: `  ${colors.red}● No additional origins configured${colors.reset}`
}

${colors.dim}────────────────────────────────────────────────${colors.reset}
`)
}

async function startMonitoring(): Promise<void> {
	const status = await checkUpstream()

	printBanner(status)

	healthCheckTimer = setInterval(function () {
		void checkUpstream()
	}, HEALTH_CHECK_INTERVAL)

	healthCheckTimer.unref()
}

async function startServer(): Promise<void> {
	await initializeFFmpeg()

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
}

startServer().catch(function (error) {
	logger.error('server', 'Unable to start server', error)
	process.exitCode = 1
})
