import { fileURLToPath } from 'node:url';
import { z } from 'zod';

try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
} catch {
  // No .env file: rely on real environment variables (Docker, hosting platforms, CI).
}

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().default(4000),
  ADMIN_PASSWORD: z.string().min(8),
  JWT_SECRET: z.string().min(16),
  SEED_DEMO_DATA: z.string().default('false').transform((v) => v === 'true'),
  TRUST_PROXY: z.coerce.number().default(0),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(
    `Invalid environment (see .env.example):\n${z.prettifyError(parsed.error)}`,
  );
}

export const config = parsed.data;
