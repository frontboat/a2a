# bare bones lucid-agents a2a example

A2A streaming chat agent powered by Anthropic Claude, built with [Lucid Agents](https://github.com/daydreamsai/lucid-agents) and Hono.

No payments. Just http + a2a implementation. Chat with Claude via a2a protocol streaming.

## Setup

```sh
bun install
```

Set your Anthropic API key:

```sh
export ANTHROPIC_API_KEY=your-key
```

## Run

```sh
bun run dev
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/.well-known/agent.json` | A2A agent card |
| POST | `/entrypoints/chat/stream` | Streaming chat (SSE) |
| POST | `/entrypoints/chat/invoke` | Non-streaming chat //todo |
| GET | `/health` | Health check |
| POST | `/tasks` | Create A2A task //test |
| GET | `/tasks` | List tasks //works needs impl|
| GET | `/tasks/:taskId` | Get task status //re:tasks |

## Usage

Stream a chat response:

```sh
curl -N -X POST http://localhost:3000/entrypoints/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, what can you do?"}'
```

Stream chat response with pretty print:

```sh
curl -sN -X POST http://localhost:3000/entrypoints/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, what can you do?"}' | \
  grep --line-buffered '^data: ' | \
  sed -u 's/^data: //' | \
  jq
```

Invoke without streaming (todo):

```sh
curl -X POST http://localhost:3000/entrypoints/chat/invoke \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, what can you do?"}'
```

## Test

```sh
bun test
```
