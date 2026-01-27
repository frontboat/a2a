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
    expect(emitted.length).toBe(3);
    expect(emitted[0]).toEqual({ kind: 'delta', delta: 'Hello' });
    expect(emitted[1]).toEqual({ kind: 'delta', delta: ' world' });
    expect(emitted[2]).toEqual({ kind: 'delta', delta: '!' });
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
