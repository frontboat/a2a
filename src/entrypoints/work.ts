import { z } from 'zod';

const DEFAULT_DELAY_MS = 30_000; // 30 seconds

export function createWorkEntrypoint(options?: { delayMs?: number }) {
  const delayMs = options?.delayMs ?? DEFAULT_DELAY_MS;

  return {
    key: 'work' as const,
    description: 'Perform paid work (30 second task)',
    input: z.object({ jobName: z.string() }),
    price: { invoke: '$0.01' },
    async handler(ctx: { input: { jobName: string }; signal: AbortSignal }) {
      console.log(`[work] Starting job: ${ctx.input.jobName}`);

      await new Promise((resolve) => setTimeout(resolve, delayMs));

      console.log(`[work] Completed job: ${ctx.input.jobName}`);

      return {
        output: {
          status: 'completed' as const,
          jobName: ctx.input.jobName,
          completedAt: new Date().toISOString(),
        },
      };
    },
  };
}
