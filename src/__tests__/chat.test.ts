import { describe, test, expect, mock } from 'bun:test';
import { createChatEntrypoint, type AgentConfig } from '../entrypoints/chat';

function createMockClient(responseText: string) {
  return {
    messages: {
      create: mock(async () => ({
        id: 'msg_test',
        model: 'claude-sonnet-4-20250514',
        role: 'assistant' as const,
        type: 'message' as const,
        content: [{ type: 'text' as const, text: responseText }],
        stop_reason: 'end_turn' as const,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 20 },
      })),
    },
  } as any;
}

const testConfig: AgentConfig = {
  name: 'Test Agent',
  version: '1.0.0',
  description: 'A test agent',
  baseUrl: 'http://localhost:3000/',
  entrypoints: {
    chat: {
      description: 'Chat endpoint',
      streaming: true,
      input_schema: { type: 'object', required: ['message'] },
    },
    work: {
      description: 'Paid work',
      streaming: false,
      input_schema: { type: 'object', required: ['jobName'] },
      pricing: { invoke: '$0.01' },
    },
  },
  payments: [
    { method: 'x402', payee: '0x123', network: 'base-sepolia' },
  ],
};

describe('createChatEntrypoint', () => {
  test('returns entrypoint with correct key and streaming flag', () => {
    const client = createMockClient('');
    const entrypoint = createChatEntrypoint(client);

    expect(entrypoint.key).toBe('chat');
    expect(entrypoint.streaming).toBe(true);
    expect(entrypoint.description).toBe('Chat with AI assistant');
  });

  test('stream handler emits full response as single delta', async () => {
    const client = createMockClient('Hello world!');
    const entrypoint = createChatEntrypoint(client);

    const emitted: any[] = [];
    const emit = mock((chunk: any) => { emitted.push(chunk); });

    const ctx = {
      key: 'chat',
      input: { message: 'Hi there' },
      signal: new AbortController().signal,
    };

    const result = await entrypoint.stream!(ctx as any, emit);

    expect(client.messages.create).toHaveBeenCalledTimes(1);
    expect(emitted.length).toBe(1);
    expect(emitted[0]).toEqual({ kind: 'delta', delta: 'Hello world!' });
    expect(result.output).toEqual({ completed: true });
    expect(result.model).toBe('claude-sonnet-4-20250514');
  });

  test('uses default system prompt without config', async () => {
    const client = createMockClient('test');
    const entrypoint = createChatEntrypoint(client);

    const emit = mock(() => {});
    const ctx = {
      key: 'chat',
      input: { message: 'What is 2+2?' },
      signal: new AbortController().signal,
    };

    await entrypoint.stream!(ctx as any, emit);

    const callArgs = (client.messages.create as any).mock.calls[0][0];
    expect(callArgs.system).toBe('You are a helpful assistant.');
  });

  test('builds dynamic system prompt with config', async () => {
    const client = createMockClient('test');
    const entrypoint = createChatEntrypoint(client, testConfig);

    const emit = mock(() => {});
    const ctx = {
      key: 'chat',
      input: { message: 'What can you do?' },
      signal: new AbortController().signal,
    };

    await entrypoint.stream!(ctx as any, emit);

    const callArgs = (client.messages.create as any).mock.calls[0][0];
    const systemPrompt = callArgs.system;

    expect(systemPrompt).toContain('You are Test Agent');
    expect(systemPrompt).toContain('Free Endpoints');
    expect(systemPrompt).toContain('Paid Endpoints');
    expect(systemPrompt).toContain('$0.01 USDC');
    expect(systemPrompt).toContain('x402');
    expect(systemPrompt).toContain('0x123');
    expect(systemPrompt).toContain('base-sepolia');
  });

  test('invoke handler returns message in output', async () => {
    const client = createMockClient('Hello from invoke!');
    const entrypoint = createChatEntrypoint(client);

    const ctx = {
      key: 'chat',
      input: { message: 'Hi there' },
      signal: new AbortController().signal,
    };

    const result = await entrypoint.handler(ctx as any);

    expect(client.messages.create).toHaveBeenCalledTimes(1);
    expect(result.output.message).toBe('Hello from invoke!');
    expect(result.model).toBe('claude-sonnet-4-20250514');
  });

  test('invoke handler uses same system prompt as stream', async () => {
    const client = createMockClient('test');
    const entrypoint = createChatEntrypoint(client, testConfig);

    const ctx = {
      key: 'chat',
      input: { message: 'What can you do?' },
      signal: new AbortController().signal,
    };

    await entrypoint.handler(ctx as any);

    const callArgs = (client.messages.create as any).mock.calls[0][0];
    expect(callArgs.system).toContain('You are Test Agent');
  });
});
