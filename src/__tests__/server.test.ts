import { describe, test, expect } from 'bun:test';
import './setup';

describe('server', () => {
  test('exports a valid Bun server config with fetch handler', async () => {
    const mod = await import('../index');
    expect(mod.default).toBeDefined();
    expect(mod.default.fetch).toBeInstanceOf(Function);
    expect(typeof mod.default.port).toBe('number');
  });
});
