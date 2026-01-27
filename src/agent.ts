import { createAgent } from '@lucid-agents/core';
import { http } from '@lucid-agents/http';
import { a2a } from '@lucid-agents/a2a';
import { createChatEntrypoint } from './entrypoints/chat';
import Anthropic from '@anthropic-ai/sdk';

export async function buildAgent() {
  const client = new Anthropic();

  const runtime = await createAgent({
    name: 'Claude Chat',
    version: '1.0.0',
    description: 'A2A streaming chat agent powered by Claude',
  })
    .use(http())
    .use(a2a())
    .addEntrypoint(createChatEntrypoint(client))
    .build();

  return runtime;
}
