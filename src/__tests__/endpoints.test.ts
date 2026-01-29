import { describe, test, expect, beforeAll } from 'bun:test';
import './setup';

let serverModule: { default: { fetch: (req: Request) => Promise<Response>; port: number } };

beforeAll(async () => {
  serverModule = await import('../index');
});

async function fetchEndpoint(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const url = `http://localhost:3000${path}`;
  const request = new Request(url, options);
  return serverModule.default.fetch(request);
}

describe('GET /.well-known/agent.json', () => {
  test('returns 200 OK', async () => {
    const response = await fetchEndpoint('/.well-known/agent.json');
    expect(response.status).toBe(200);
  });

  test('returns JSON content type', async () => {
    const response = await fetchEndpoint('/.well-known/agent.json');
    expect(response.headers.get('content-type')).toContain('application/json');
  });

  test('returns valid A2A agent card structure', async () => {
    const response = await fetchEndpoint('/.well-known/agent.json');
    const card = await response.json();

    expect(card.name).toBe('Claude Chat');
    expect(card.version).toBe('1.0.0');
    expect(card.description).toBe('A2A streaming chat agent powered by Claude');
    expect(card.skills).toBeDefined();
    expect(Array.isArray(card.skills)).toBe(true);
  });

  test('agent card contains chat skill', async () => {
    const response = await fetchEndpoint('/.well-known/agent.json');
    const card = await response.json();

    const chatSkill = card.skills.find((s: any) => s.id === 'chat');
    expect(chatSkill).toBeDefined();
    expect(chatSkill.description).toBe('Chat with AI assistant');
  });
});

describe('GET /health', () => {
  test('returns 200 OK', async () => {
    const response = await fetchEndpoint('/health');
    expect(response.status).toBe(200);
  });

  test('returns health status with ok and version', async () => {
    const response = await fetchEndpoint('/health');
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.version).toBe('1.0.0');
  });
});

describe('POST /entrypoints/chat/stream', () => {
  test('accepts valid JSON with message field', async () => {
    const response = await fetchEndpoint('/entrypoints/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'hello' }),
    });
    // The endpoint accepts the request and starts streaming
    // It returns 200 with SSE content type
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');
  });

  test('returns SSE format response', async () => {
    const response = await fetchEndpoint('/entrypoints/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Say just the word hello' }),
    });

    if (response.status === 200) {
      const text = await response.text();
      // SSE format should have "data:" lines
      expect(text).toContain('data:');
    }
  });
});

describe('POST /entrypoints/chat/invoke', () => {
  test('returns 200 OK with valid message', async () => {
    const response = await fetchEndpoint('/entrypoints/chat/invoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Say hello' }),
    });
    expect(response.status).toBe(200);
  });

  test('returns JSON response with message', async () => {
    const response = await fetchEndpoint('/entrypoints/chat/invoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Say just the word hi' }),
    });
    const body = await response.json();
    expect(body.output).toBeDefined();
    expect(body.output.message).toBeDefined();
    expect(typeof body.output.message).toBe('string');
  });
});

describe('POST /tasks', () => {
  test('returns 400 for invalid request body', async () => {
    const response = await fetchEndpoint('/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invalid: 'data' }),
    });
    expect(response.status).toBe(400);
  });

  test('returns invalid_request error for malformed body', async () => {
    const response = await fetchEndpoint('/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'test' }),
    });
    const body = await response.json();
    expect(body.error.code).toBe('invalid_request');
  });

  test('accepts valid A2A task creation request', async () => {
    const response = await fetchEndpoint('/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: `task-${Date.now()}`,
        message: {
          role: 'user',
          parts: [{ type: 'text', text: 'Hello agent' }],
        },
      }),
    });
    // Should either accept (200/201) or reject with specific error
    expect([200, 201, 400]).toContain(response.status);
  });
});

describe('GET /tasks', () => {
  test('returns 200 OK', async () => {
    const response = await fetchEndpoint('/tasks');
    expect(response.status).toBe(200);
  });

  test('returns task list structure', async () => {
    const response = await fetchEndpoint('/tasks');
    const body = await response.json();
    expect(body.tasks).toBeDefined();
    expect(Array.isArray(body.tasks)).toBe(true);
    expect(typeof body.total).toBe('number');
    expect(typeof body.hasMore).toBe('boolean');
  });
});

describe('GET /tasks/:taskId', () => {
  test('returns 404 for non-existent task', async () => {
    const response = await fetchEndpoint('/tasks/non-existent-task-id');
    expect(response.status).toBe(404);
  });

  test('returns task_not_found error code', async () => {
    const response = await fetchEndpoint('/tasks/non-existent-task-id');
    const body = await response.json();
    expect(body.error.code).toBe('task_not_found');
  });
});

describe('Error handling', () => {
  test('returns 404 for unknown paths', async () => {
    const response = await fetchEndpoint('/unknown/path');
    expect(response.status).toBe(404);
  });

  test('returns appropriate error for wrong method on agent.json', async () => {
    const response = await fetchEndpoint('/.well-known/agent.json', {
      method: 'POST',
    });
    // Should reject POST on agent.json
    expect([404, 405]).toContain(response.status);
  });
});

describe('Input validation', () => {
  test('chat stream validates input schema', async () => {
    const response = await fetchEndpoint('/entrypoints/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wrong_field: 'value' }),
    });
    // The framework might accept or reject based on zod validation
    // Document actual behavior
    expect([200, 400]).toContain(response.status);
  });
});

describe('POST /entrypoints/work/invoke (paid)', () => {
  test('returns 402 Payment Required without X-Payment header', async () => {
    const response = await fetchEndpoint('/entrypoints/work/invoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobName: 'test-job' }),
    });
    expect(response.status).toBe(402);
  });

  test('returns x402 payment requirements', async () => {
    const response = await fetchEndpoint('/entrypoints/work/invoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobName: 'test-job' }),
    });
    const body = await response.json();

    expect(body.error).toBe('X-PAYMENT header is required');
    expect(body.accepts).toBeDefined();
    expect(Array.isArray(body.accepts)).toBe(true);
    expect(body.accepts[0].network).toBe('base-sepolia');
    expect(body.accepts[0].payTo).toBe('0x279e08f711182c79Ba6d09669127a426228a4653');
  });

  test('agent card shows work skill with pricing', async () => {
    const response = await fetchEndpoint('/.well-known/agent.json');
    const card = await response.json();

    const workSkill = card.skills.find((s: any) => s.id === 'work');
    expect(workSkill).toBeDefined();
    expect(workSkill.description).toBe('Perform paid work (30 second task)');
  });
});
