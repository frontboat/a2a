import { describe, test, expect } from 'bun:test';
import { buildAgent } from '../agent';

describe('buildAgent', () => {
  test('creates agent with correct metadata', async () => {
    const runtime = await buildAgent();

    expect(runtime).toBeDefined();
    expect(runtime.agent.config.meta.name).toBe('Claude Chat');
    expect(runtime.agent.config.meta.version).toBe('1.0.0');
  });

  test('agent has chat entrypoint registered', async () => {
    const runtime = await buildAgent();
    const entrypoints = runtime.agent.listEntrypoints();
    const chat = entrypoints.find((e: any) => e.key === 'chat');

    expect(chat).toBeDefined();
    expect(chat!.streaming).toBe(true);
  });
});
