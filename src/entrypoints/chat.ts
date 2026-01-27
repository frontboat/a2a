import { z } from 'zod';
import type Anthropic from '@anthropic-ai/sdk';

export function createChatEntrypoint(client: Anthropic) {
  return {
    key: 'chat' as const,
    description: 'Chat with AI assistant',
    input: z.object({ message: z.string() }),
    streaming: true,
    async stream(
      ctx: { input: { message: string }; signal: AbortSignal },
      emit: (chunk: { kind: string; delta: string }) => void | Promise<void>,
    ) {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        system: 'You are a helpful assistant.',
        messages: [{ role: 'user', content: ctx.input.message }],
      });

      const text = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === 'text')
        .map((block) => block.text)
        .join('');

      await emit({ kind: 'delta', delta: text });

      return {
        output: { completed: true },
        usage: {
          input_tokens: response.usage.input_tokens,
          output_tokens: response.usage.output_tokens,
        },
        model: response.model,
      };
    },
  };
}
