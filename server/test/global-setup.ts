import { execSync } from 'node:child_process';

/** Creates the test database if needed and applies the migrations. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? '';
  if (!/_test$/.test(url.split('?')[0]!)) {
    throw new Error('TEST_DATABASE_URL must point to a database whose name ends in _test (it gets wiped).');
  }
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });
}


