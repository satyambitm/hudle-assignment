import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { config } from './config.js';
import { prisma } from './db.js';
import { ApiError, notFound } from './lib/errors.js';
import { adminRoutes } from './routes/admin.js';
import { publicRoutes } from './routes/public.js';

const clientDir = fileURLToPath(new URL('../../client/dist', import.meta.url));

const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) fields[issue.path.join('.')] ??= issue.message;
    const message = err.issues[0]?.message ?? 'Please check the details and try again.';
    res.status(400).json({ error: { code: 'VALIDATION', message, fields } });
  } else if (err instanceof ApiError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
  } else if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    res.status(err.status).json({ error: { code: 'BAD_REQUEST', message: 'The request body is not valid.' } });
  } else {
    console.error(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side.' } });
  }
};

export function createApp() {
  const app = express();
  app.set('trust proxy', config.TRUST_PROXY);
  app.use(
    helmet({
      // The app may be served over plain HTTP (Docker on a LAN), so don't force upgrades.
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: null,
          imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
        },
      },
    }),
  );
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true });
  });
  app.use('/api/admin', adminRoutes);
  app.use('/api', publicRoutes);
  app.use('/api', () => {
    throw notFound('Endpoint');
  });

  // In production the API also serves the built React app, so there is one thing to deploy.
  if (existsSync(clientDir)) {
    app.use('/assets', express.static(path.join(clientDir, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use(express.static(clientDir));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')));
  }

  app.use(handleError);
  return app;
}
