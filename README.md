# bare bones lucid-agents a2a example

A2A streaming chat agent powered by Anthropic Claude, built with [Lucid Agents](https://github.com/daydreamsai/lucid-agents) and Hono.

Features x402 payments for paid endpoints. Chat is free, work costs $0.01 USDC.

## Setup

```sh
bun install
```

Copy the environment template and configure:

```sh
cp .env.example .env
# Edit .env with your values
```

Required environment variables:
- `ANTHROPIC_API_KEY` - Your Anthropic API key
- `PAYMENTS_RECEIVABLE_ADDRESS` - Wallet address for receiving payments
- `FACILITATOR_URL` - x402 facilitator URL
- `NETWORK` - Payment network (e.g., `base-sepolia`)

## Run

```sh
bun run dev
```

## Endpoints

| Method | Path | Description | Price |
|--------|------|-------------|-------|
| GET | `/.well-known/agent.json` | A2A agent card | Free |
| POST | `/entrypoints/chat/stream` | Streaming chat (SSE) | Free |
| POST | `/entrypoints/chat/invoke` | Non-streaming chat | Free |
| POST | `/entrypoints/work/invoke` | Paid work (30s task) | $0.01 |
| GET | `/health` | Health check | Free |
| POST | `/tasks` | Create A2A task | - |
| GET | `/tasks` | List tasks | - |
| GET | `/tasks/:taskId` | Get task status | - |

## Usage

### Chat (streaming)

```sh
curl -N -X POST http://localhost:3000/entrypoints/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, what can you do?"}'
```

### Chat (non-streaming)

```sh
curl -X POST http://localhost:3000/entrypoints/chat/invoke \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, what can you do?"}'
```

### Paid work (requires x402 payment)

Without payment (returns 402):
```sh
curl -X POST http://localhost:3000/entrypoints/work/invoke \
  -H "Content-Type: application/json" \
  -d '{"jobName": "my-job"}'
```

## Test

```sh
bun test
```

### Test paid endpoint with real payment

1. Get testnet USDC from https://faucet.circle.com/ (select Base Sepolia)

2. Check your wallet balance:
```sh
PRIVATE_KEY=0x... bun run check:wallet
```

3. Test the paid endpoint:
```sh
PRIVATE_KEY=0x... bun run test:payment
```

The test script uses `wrapFetchWithPayment` from x402-fetch to automatically handle the payment flow.
