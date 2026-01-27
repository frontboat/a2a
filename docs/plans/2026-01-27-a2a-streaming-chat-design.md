# A2A Streaming Chat Agent Design

## Overview

A Bun/Hono server that exposes an AI chat agent via the A2A protocol with streaming support. Uses Anthropic's Claude as the LLM backend.

## Architecture

- **Runtime:** Bun
- **Framework:** Hono via `@lucid-agents/hono`
- **Extensions:** `http()` + `a2a()`
- **LLM:** Anthropic Claude via `@anthropic-ai/sdk`
- **System prompt:** Generic helpful assistant

## File Structure

```
src/
  index.ts              # Server entry point
  agent.ts              # Agent creation with extensions
  entrypoints/
    chat.ts             # Streaming chat entrypoint
src/__tests__/
  agent.test.ts         # Agent creation tests
  chat.test.ts          # Chat entrypoint tests
  integration.test.ts   # Server integration tests
```

## Data Flow

```
Client -> POST /a2a (JSON-RPC) -> Hono -> A2A extension -> chat entrypoint
  -> Anthropic SDK streams Claude response
  -> emit({ kind: 'delta', delta: chunk }) per token
  -> final response with usage stats
```

## Entrypoint: chat

- **Key:** `chat`
- **Input:** `{ message: string }`
- **Streaming:** Yes - emits text deltas as they arrive from Claude
- **Output:** `{ completed: true }` with token usage metadata

## Environment Variables

- `ANTHROPIC_API_KEY` - Required. Read automatically by the Anthropic SDK.

## Dependencies

- `@lucid-agents/core` - Agent runtime
- `@lucid-agents/http` - HTTP extension
- `@lucid-agents/a2a` - A2A protocol extension
- `@lucid-agents/hono` - Hono adapter
- `@anthropic-ai/sdk` - Anthropic Claude SDK
- `hono` - HTTP framework
