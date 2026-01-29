import { describe, test, expect } from 'bun:test';
import './setup';

describe('A2A integration', () => {
  test('GET /.well-known/agent.json returns agent card', async () => {
    const mod = await import('../index');
    const request = new Request('http://localhost:3000/.well-known/agent.json');
    const response = await mod.default.fetch(request);

    expect(response.status).toBe(200);
    const card = await response.json();
    expect(card.name).toBe('Claude Chat');
    expect(card.version).toBe('1.0.0');
    expect(card.skills).toBeDefined();
  });
});
