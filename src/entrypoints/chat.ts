import { z } from 'zod';
import type Anthropic from '@anthropic-ai/sdk';

export interface AgentConfig {
  name: string;
  version: string;
  description: string;
  baseUrl: string;
  entrypoints: {
    [key: string]: {
      description: string;
      streaming: boolean;
      input_schema: Record<string, unknown>;
      pricing?: { invoke?: string; stream?: string };
    };
  };
  payments?: {
    method: string;
    payee: string;
    network: string;
  }[];
}

function buildSystemPrompt(config: AgentConfig): string {
  const freeEndpoints: string[] = [];
  const paidEndpoints: string[] = [];

  for (const [key, ep] of Object.entries(config.entrypoints)) {
    const method = ep.streaming ? 'stream' : 'invoke';
    const path = `${config.baseUrl}entrypoints/${key}/${method}`;
    const requiredFields = (ep.input_schema as { required?: string[] }).required ?? [];

    if (ep.pricing) {
      const price = ep.pricing.invoke ?? ep.pricing.stream ?? 'unknown';
      paidEndpoints.push(
        `${key} (${price} USDC): ${ep.description}\n  POST ${path}\n  Required fields: ${requiredFields.join(', ')}`
      );
    } else {
      freeEndpoints.push(
        `${key}: ${ep.description}\n  POST ${path}\n  Required fields: ${requiredFields.join(', ')}`
      );
    }
  }

  const paymentInfo = config.payments?.[0];
  const paymentSection = paymentInfo
    ? `

Payment Information:
  Network: ${paymentInfo.network}
  Method: ${paymentInfo.method}
  Payment Address: ${paymentInfo.payee}

To use paid endpoints, include an X-Payment header with valid x402 payment proof.`
    : '';

  return `You are ${config.name}, ${config.description}.

Your Capabilities

Free Endpoints:
${freeEndpoints.length > 0 ? freeEndpoints.join('\n\n') : 'None'}

Paid Endpoints:
${paidEndpoints.length > 0 ? paidEndpoints.join('\n\n') : 'None'}
${paymentSection}

Instructions:
- When users ask what you can do, explain your capabilities based on the endpoints above.
- When users want to use a paid service, explain the pricing and how to call the endpoint.
- Be helpful and concise.
- Do not use any markdown formatting in your responses. No headers, bold, italic, code blocks, or lists with special characters.
- If users ask about pricing, give specific costs.
- The base URL for all endpoints is: ${config.baseUrl}`;
}

export function createChatEntrypoint(client: Anthropic, config?: AgentConfig) {
  const getSystemPrompt = () =>
    config ? buildSystemPrompt(config) : 'You are a helpful assistant.';

  async function callClaude(message: string) {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: getSystemPrompt(),
      messages: [{ role: 'user', content: message }],
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    return { text, response };
  }

  return {
    key: 'chat' as const,
    description: 'Chat with AI assistant',
    input: z.object({ message: z.string() }),
    streaming: true,

    async handler(ctx: { input: { message: string }; signal: AbortSignal }) {
      const { text, response } = await callClaude(ctx.input.message);

      return {
        output: { message: text },
        usage: {
          input_tokens: response.usage.input_tokens,
          output_tokens: response.usage.output_tokens,
        },
        model: response.model,
      };
    },

    async stream(
      ctx: { input: { message: string }; signal: AbortSignal },
      emit: (chunk: { kind: string; delta: string }) => void | Promise<void>,
    ) {
      const { text, response } = await callClaude(ctx.input.message);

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
