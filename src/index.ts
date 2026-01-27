import { createAgentApp } from '@lucid-agents/hono';
import { buildAgent } from './agent';

const runtime = await buildAgent();
const { app } = await createAgentApp(runtime);

export default {
  port: Number(process.env.PORT ?? 3000),
  fetch: app.fetch,
};
