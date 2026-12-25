import { defineConfig } from 'prisma/config';

try {
  // Real environment variables (Docker, tests, hosting platforms) take priority over .env.
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  // No .env file.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx src/seed.ts' },
  // Optional here because `prisma generate` doesn't need a database.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
