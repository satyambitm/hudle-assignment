import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { asyncHandler } from '../lib/async-handler.js';
import { ApiError } from '../lib/errors.js';

declare global {
  namespace Express {
    interface Request {
      /** The signed-in customer. Set by authMiddleware. */
      userId: number;
    }
  }
}

/**
 * Reads the token from "Authorization: Bearer <token>". Customer and admin tokens are signed with
 * the same secret, so the role must match: a customer's token never opens the admin area.
 */
function readToken(req: Request, role: 'customer' | 'admin', message: string): jwt.JwtPayload {
  const unauthenticated = new ApiError(401, 'UNAUTHENTICATED', message);
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    throw unauthenticated;
  }
  let decoded: string | jwt.JwtPayload;
  try {
    decoded = jwt.verify(authHeader.slice('Bearer '.length), config.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw unauthenticated; // expired, changed or not a token
  }
  if (typeof decoded === 'string' || decoded.role !== role) {
    throw unauthenticated;
  }
  return decoded;
}

export const authMiddleware = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const message = 'Please sign in to continue.';
  const { userId } = readToken(req, 'customer', message);
  const user = await prisma.customer.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) {
    throw new ApiError(401, 'UNAUTHENTICATED', message);
  }
  req.userId = user.id;
  next();
});

export const adminMiddleware = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  readToken(req, 'admin', 'Please sign in as an admin.');
  next();
});
