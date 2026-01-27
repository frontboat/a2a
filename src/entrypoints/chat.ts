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
