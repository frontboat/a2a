import { createAgent } from '@lucid-agents/core';
import { http } from '@lucid-agents/http';
import { a2a } from '@lucid-agents/a2a';
import { payments, paymentsFromEnv } from '@lucid-agents/payments';
import { createChatEntrypoint, type AgentConfig } from './entrypoints/chat';
import { createWorkEntrypoint } from './entrypoints/work';
import Anthropic from '@anthropic-ai/sdk';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000/';

function getAgentConfig(): AgentConfig {
  const paymentsConfig = paymentsFromEnv();

  return {
    name: 'Claude Chat',
    version: '1.0.0',
    description: 'A2A streaming chat agent powered by Claude',
    baseUrl: BASE_URL,
    entrypoints: {
      chat: {
        description: 'Chat with AI assistant',
        streaming: true,
        input_schema: {
          type: 'object',
          properties: { message: { type: 'string' } },
          required: ['message'],
        },
      },
      work: {
        description: 'Perform paid work (30 second task)',
        streaming: false,
        input_schema: {
          type: 'object',
          properties: { jobName: { type: 'string' } },
          required: ['jobName'],
        },
        pricing: { invoke: '$0.01' },
      },
    },
    payments: paymentsConfig.payTo
      ? [
          {
            method: 'x402',
            payee: paymentsConfig.payTo,
            network: paymentsConfig.network ?? 'base-sepolia',
          },
        ]
      : undefined,
  };
}

export async function buildAgent() {
  const client = new Anthropic();
  const agentConfig = getAgentConfig();

  const runtime = await createAgent({
    name: agentConfig.name,
    version: agentConfig.version,
    description: agentConfig.description,
  })
    .use(http())
    .use(a2a())
    .use(payments({ config: paymentsFromEnv() }))
    .addEntrypoint(createChatEntrypoint(client, agentConfig))
    .addEntrypoint(createWorkEntrypoint())
    .build();

  return runtime;
}
