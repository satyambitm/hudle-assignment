import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';

export const limitAttempts = (max: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.NODE_ENV === 'test',
    message: {
      error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again in a few minutes.' },
    },
  });
