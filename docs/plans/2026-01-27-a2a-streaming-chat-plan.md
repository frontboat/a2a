# A2A Streaming Chat Agent Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Bun/Hono A2A streaming chat agent that wraps Anthropic Claude.

**Architecture:** Lucid Agents `createAgent` with `http()` + `a2a()` extensions, served via `@lucid-agents/hono`. A single streaming entrypoint `chat` accepts a message, streams Claude's response as deltas, and returns usage stats.

**Tech Stack:** Bun, Hono, @lucid-agents/core + http + a2a + hono, @anthropic-ai/sdk, zod

---

### Task 1: Add zod as direct dependency

**Step 1: Install zod**

Run: `bun add zod`

**Step 2: Verify**

Run: `bun run --eval "import { z } from 'zod'; console.log(z.string().parse('ok'))"`
Expected: `ok`

**Step 3: Commit**

```bash
git add package.json bun.lock
git commit -m "chore: add zod as direct dependency"
```

---

### Task 2: Agent creation module (TDD)

**Files:**
- Create: `src/agent.ts`
- Test: `src/__tests__/agent.test.ts`

**Step 1: Write the failing test**

Create `src/__tests__/agent.test.ts`:

```typescript
import { describe, test, expect } from 'bun:test';
import { buildAgent } from '../agent';

describe('buildAgent', () => {
  test('creates agent with correct metadata', async () => {
    const runtime = await buildAgent();

    expect(runtime).toBeDefined();
    expect(runtime.agent.config.name).toBe('irvine');
    expect(runtime.agent.config.version).toBe('1.0.0');
  });

  test('agent has chat entrypoint registered', async () => {
    const runtime = await buildAgent();
    const entrypoints = runtime.agent.listEntrypoints();
    const chat = entrypoints.find(e => e.key === 'chat');

    expect(chat).toBeDefined();
    expect(chat!.streaming).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test src/__tests__/agent.test.ts`
Expected: FAIL - cannot find module `../agent`

**Step 3: Write minimal implementation**

Create `src/agent.ts`:

```typescript
import { createAgent } from '@lucid-agents/core';
import { http } from '@lucid-agents/http';
import { a2a } from '@lucid-agents/a2a';
import { createChatEntrypoint } from './entrypoints/chat';
import Anthropic from '@anthropic-ai/sdk';

export async function buildAgent() {
  const client = new Anthropic();

  const runtime = await createAgent({
    name: 'irvine',
    version: '1.0.0',
    description: 'A2A streaming chat agent powered by Claude',
  })
    .use(http())
    .use(a2a())
    .addEntrypoint(createChatEntrypoint(client))
    .build();

  return runtime;
}
```

Note: This will fail until Task 3 creates `entrypoints/chat.ts`. Create a stub first:

Create `src/entrypoints/chat.ts`:

```typescript
import { z } from 'zod';
import type Anthropic from '@anthropic-ai/sdk';

export function createChatEntrypoint(client: Anthropic) {
  return {
    key: 'chat' as const,
    description: 'Chat with AI assistant',
    input: z.object({ message: z.string() }),
    streaming: true,
    stream: async (_ctx: any, _emit: any) => {
      return { output: { completed: true } };
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `bun test src/__tests__/agent.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/agent.ts src/entrypoints/chat.ts src/__tests__/agent.test.ts
git commit -m "feat: add agent creation with chat entrypoint stub"
```

---

### Task 3: Chat streaming entrypoint (TDD)

**Files:**
- Modify: `src/entrypoints/chat.ts`
- Test: `src/__tests__/chat.test.ts`

**Step 1: Write the failing test**

Create `src/__tests__/chat.test.ts`:

```typescript
import { describe, test, expect, mock } from 'bun:test';
import { createChatEntrypoint } from '../entrypoints/chat';

function createMockClient(textChunks: string[]) {
  return {
    messages: {
      stream: mock(() => {
        const listeners: Record<string, Function[]> = {};
        return {
          on(event: string, cb: Function) {
            if (!listeners[event]) listeners[event] = [];
            listeners[event].push(cb);
            return this;
          },
          async finalMessage() {
            // Fire text events
            for (const chunk of textChunks) {
              for (const cb of (listeners['text'] || [])) {
                cb(chunk, textChunks.join(''));
              }
            }
            return {
              id: 'msg_test',
              model: 'claude-sonnet-4-20250514',
              role: 'assistant' as const,
              type: 'message' as const,
              content: [{ type: 'text', text: textChunks.join('') }],
              stop_reason: 'end_turn' as const,
              stop_sequence: null,
              usage: { input_tokens: 10, output_tokens: 20 },
            };
          },
        };
      }),
    },
  } as any;
}

describe('createChatEntrypoint', () => {
  test('returns entrypoint with correct key and streaming flag', () => {
    const client = createMockClient([]);
    const entrypoint = createChatEntrypoint(client);

    expect(entrypoint.key).toBe('chat');
    expect(entrypoint.streaming).toBe(true);
    expect(entrypoint.description).toBe('Chat with AI assistant');
  });

  test('stream handler emits deltas for each text chunk', async () => {
    const client = createMockClient(['Hello', ' world', '!']);
    const entrypoint = createChatEntrypoint(client);

    const emitted: any[] = [];
    const emit = mock((chunk: any) => { emitted.push(chunk); });

    const ctx = {
      key: 'chat',
      input: { message: 'Hi there' },
      signal: new AbortController().signal,
    };

    const result = await entrypoint.stream!(ctx as any, emit);

    expect(client.messages.stream).toHaveBeenCalledTimes(1);

    // Verify deltas were emitted
    expect(emitted.length).toBe(3);
    expect(emitted[0]).toEqual({ kind: 'delta', delta: 'Hello' });
    expect(emitted[1]).toEqual({ kind: 'delta', delta: ' world' });
    expect(emitted[2]).toEqual({ kind: 'delta', delta: '!' });

    // Verify result
    expect(result.output).toEqual({ completed: true });
    expect(result.model).toBe('claude-sonnet-4-20250514');
  });

  test('stream handler passes correct params to Anthropic', async () => {
    const client = createMockClient(['test']);
    const entrypoint = createChatEntrypoint(client);

    const emit = mock(() => {});
    const ctx = {
      key: 'chat',
      input: { message: 'What is 2+2?' },
      signal: new AbortController().signal,
    };

    await entrypoint.stream!(ctx as any, emit);

    const callArgs = (client.messages.stream as any).mock.calls[0][0];
    expect(callArgs.messages).toEqual([
      { role: 'user', content: 'What is 2+2?' },
    ]);
    expect(callArgs.system).toBe('You are a helpful assistant.');
    expect(callArgs.model).toBe('claude-sonnet-4-20250514');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test src/__tests__/chat.test.ts`
Expected: FAIL - stream handler doesn't emit deltas (stub returns immediately)

**Step 3: Write the real implementation**

Modify `src/entrypoints/chat.ts`:

```typescript
import { z } from 'zod';
import type Anthropic from '@anthropic-ai/sdk';

export function createChatEntrypoint(client: Anthropic) {
  return {
    key: 'chat' as const,
    description: 'Chat with AI assistant',
    input: z.object({ message: z.string() }),
    streaming: true,
    async stream(ctx: { input: { message: string }; signal: AbortSignal }, emit: (chunk: { kind: string; delta: string }) => void | Promise<void>) {
      const messageStream = client.messages.stream({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        system: 'You are a helpful assistant.',
        messages: [{ role: 'user', content: ctx.input.message }],
      });

      messageStream.on('text', (textDelta: string) => {
        emit({ kind: 'delta', delta: textDelta });
      });

      const finalMessage = await messageStream.finalMessage();

      return {
        output: { completed: true },
        usage: {
          input_tokens: finalMessage.usage.input_tokens,
          output_tokens: finalMessage.usage.output_tokens,
        },
        model: finalMessage.model,
      };
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `bun test src/__tests__/chat.test.ts`
Expected: PASS

**Step 5: Run all tests**

Run: `bun test`
Expected: All PASS

**Step 6: Commit**

```bash
git add src/entrypoints/chat.ts src/__tests__/chat.test.ts
git commit -m "feat: implement streaming chat entrypoint with Anthropic SDK"
```

---

### Task 4: Server entry point

**Files:**
- Modify: `src/index.ts`

**Step 1: Write the failing test**

Create `src/__tests__/server.test.ts`:

```typescript
import { describe, test, expect } from 'bun:test';

describe('server', () => {
  test('exports a valid Bun server config with fetch handler', async () => {
    const mod = await import('../index');
    expect(mod.default).toBeDefined();
    expect(mod.default.fetch).toBeInstanceOf(Function);
    expect(typeof mod.default.port).toBe('number');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test src/__tests__/server.test.ts`
Expected: FAIL - current index.ts exports a Hono app, not { port, fetch }

**Step 3: Write the implementation**

Modify `src/index.ts`:

```typescript
import { createAgentApp } from '@lucid-agents/hono';
import { buildAgent } from './agent';

const runtime = await buildAgent();
const { app } = await createAgentApp(runtime);

export default {
  port: Number(process.env.PORT ?? 3000),
  fetch: app.fetch,
};
```

**Step 4: Run test to verify it passes**

Run: `bun test src/__tests__/server.test.ts`
Expected: PASS

**Step 5: Run all tests**

Run: `bun test`
Expected: All PASS

**Step 6: Commit**

```bash
git add src/index.ts src/__tests__/server.test.ts
git commit -m "feat: wire up Hono server with agent runtime"
```

---

### Task 5: Integration test

**Files:**
- Test: `src/__tests__/integration.test.ts`

**Step 1: Write the integration test**

Create `src/__tests__/integration.test.ts`:

```typescript
import { describe, test, expect } from 'bun:test';

describe('A2A integration', () => {
  test('GET /.well-known/agent.json returns agent card', async () => {
    const mod = await import('../index');
    const request = new Request('http://localhost:3000/.well-known/agent.json');
    const response = await mod.default.fetch(request);

    expect(response.status).toBe(200);
    const card = await response.json();
    expect(card.name).toBe('irvine');
    expect(card.version).toBe('1.0.0');
    expect(card.skills).toBeDefined();
  });
});
```

**Step 2: Run test to verify it passes**

Run: `bun test src/__tests__/integration.test.ts`
Expected: PASS (all routes are already wired)

**Step 3: Run all tests**

Run: `bun test`
Expected: All PASS

**Step 4: Commit**

```bash
git add src/__tests__/integration.test.ts
git commit -m "test: add A2A integration test for agent card"
```

---

## Verification

After all tasks, run:

```bash
bun test
```

All tests should pass. Then manually verify with:

```bash
ANTHROPIC_API_KEY=your-key bun run dev
# In another terminal:
curl http://localhost:3000/.well-known/agent.json
```

Should return the agent card with the `chat` skill listed.
