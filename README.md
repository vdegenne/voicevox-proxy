# Voicevox Proxy

A self-hosted Voicevox proxy with audio caching and a browser client.

## Requirements

- Node.js
- [Voicevox Engine](https://github.com/VOICEVOX/voicevox_engine)

## Installation

```bash
npm install @vdegenne/voicevox-proxy
```

## Usage

Start the proxy:

```bash
voicevox-proxy
```

By default, the proxy listens on `http://127.0.0.1:50022` and connects to Voicevox Engine at `http://127.0.0.1:50021`.

## Configuration

Configuration is available through environment variables:

| Variable                   | Default                    |
| -------------------------- | -------------------------- |
| `HOST`                     | `0.0.0.0`                  |
| `PORT`                     | `50022`                    |
| `VOICEVOX_URL`             | `http://127.0.0.1:50021`   |
| `CACHE_DIR`                | `./data/voicevox`          |
| `MEMORY_CACHE_MAX_BYTES`   | `67108864`                 |
| `FIREBASE_SERVICE_ACCOUNT` | `./serviceAccountKey.json` |
| `CORS_ORIGINS`             | Empty                      |
| `RATE_LIMIT_MAX`           | `10`                       |
| `RATE_LIMIT_WINDOW`        | `60000`                    |

Firebase authentication is enabled automatically when the configured service-account file exists. In that case, requests require a valid Firebase Bearer token and the `premium` entitlement.

## API

- `GET /v1/speakers` — List available speakers.
- `POST /v1/audio/speech` — Generate speech audio.

## License

[MIT](./LICENSE)
