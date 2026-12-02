import {readFileSync} from 'node:fs'

import {cert, getApps, initializeApp} from 'firebase-admin/app'
import {getAuth, type Auth} from 'firebase-admin/auth'
import type {MiddlewareHandler} from 'hono'

import {config} from './config.js'
import {logger} from './logger.js'

let firebaseAuth: Auth | undefined

function getFirebaseAuth(): Auth {
	if (firebaseAuth) return firebaseAuth

	const serviceAccountPath = config.firebase.serviceAccountPath

	if (!serviceAccountPath) {
		throw new Error('Firebase authentication is not configured')
	}

	const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf8'))

	const app =
		getApps().find(function (app) {
			return app.name === 'voicevox-proxy'
		}) ??
		initializeApp(
			{
				credential: cert(serviceAccount),
			},
			'voicevox-proxy',
		)

	firebaseAuth = getAuth(app)

	return firebaseAuth
}

export const authMiddleware: MiddlewareHandler = async function (c, next) {
	// Firebase authentication is optional.
	if (!config.firebase.serviceAccountPath) {
		return next()
	}

	const authorization = c.req.header('Authorization')
	const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]

	if (!token) {
		return c.json(
			{
				error: {
					code: 'AUTHENTICATION_REQUIRED',
					message: 'A valid Bearer token is required.',
				},
			},
			401,
		)
	}

	let auth: Auth

	try {
		auth = getFirebaseAuth()
	} catch (error) {
		logger.error('auth', 'Failed to initialize Firebase Admin', error)

		return c.json(
			{
				error: {
					code: 'AUTHENTICATION_UNAVAILABLE',
					message: 'Authentication is temporarily unavailable.',
				},
			},
			500,
		)
	}

	let decodedToken

	try {
		decodedToken = await auth.verifyIdToken(token, true)
	} catch {
		return c.json(
			{
				error: {
					code: 'INVALID_TOKEN',
					message: 'The Bearer token is invalid or expired.',
				},
			},
			401,
		)
	}

	if (decodedToken.premium !== true) {
		return c.json(
			{
				error: {
					code: 'PREMIUM_REQUIRED',
					message: 'A premium entitlement is required.',
				},
			},
			403,
		)
	}

	await next()
}
