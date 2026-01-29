import { describe, test, expect } from 'bun:test';
import { createWorkEntrypoint } from '../entrypoints/work';

describe('work entrypoint', () => {
  test('has correct key', () => {
    const entrypoint = createWorkEntrypoint();
    expect(entrypoint.key).toBe('work');
  });

  test('has description', () => {
    const entrypoint = createWorkEntrypoint();
    expect(entrypoint.description).toBe('Perform paid work (30 second task)');
  });

  test('has price configured', () => {
    const entrypoint = createWorkEntrypoint();
    expect(entrypoint.price).toEqual({ invoke: '$0.01' });
  });

  test('input schema requires jobName', () => {
    const entrypoint = createWorkEntrypoint();
    const result = entrypoint.input.safeParse({ jobName: 'test-job' });
    expect(result.success).toBe(true);
  });

  test('input schema rejects missing jobName', () => {
    const entrypoint = createWorkEntrypoint();
    const result = entrypoint.input.safeParse({});
    expect(result.success).toBe(false);
  });

  test('handler returns job result after delay', async () => {
    const entrypoint = createWorkEntrypoint({ delayMs: 10 }); // Short delay for test
    const result = await entrypoint.handler({
      input: { jobName: 'test-job' },
      signal: new AbortController().signal,
    });

    expect(result.output.status).toBe('completed');
    expect(result.output.jobName).toBe('test-job');
    expect(typeof result.output.completedAt).toBe('string');
  });
});
