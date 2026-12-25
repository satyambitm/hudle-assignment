import { defineConfig } from 'vitest/config';

try {
  process.loadEnvFile('../.env');
} catch {
  // CI passes real environment variables.
}

export default defineConfig({
  test: {
    globalSetup: './test/global-setup.ts',
    fileParallelism: false, // the files share one database
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
      ADMIN_PASSWORD: 'test-password',
      JWT_SECRET: 'test-secret-test-secret',
    },
  },
});
