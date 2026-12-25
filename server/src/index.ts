import { createApp } from './app.js';
import { config } from './config.js';
import { prisma } from './db.js';
import { seed } from './seed.js';

if (config.SEED_DEMO_DATA) await seed();

const server = createApp().listen(config.PORT, () => {
  console.log(`API listening on http://localhost:${config.PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => prisma.$disconnect()));
}
