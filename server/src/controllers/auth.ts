import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { Prisma, type Customer } from '../generated/prisma/client.js';
import { ApiResponse } from '../lib/api-response.js';
import { asyncHandler } from '../lib/async-handler.js';
import { ApiError, conflict } from '../lib/errors.js';
import { checkPassword, hashPassword } from '../lib/password.js';
import { adminLoginInput, loginInput, signupInput } from '../lib/validation.js';

/** Sent after signing up or logging in. Leaves out the password hash. */
function session({ id, name, phone, email }: Customer) {
  const token = jwt.sign({ userId: id, role: 'customer' }, config.JWT_SECRET, { expiresIn: '30d' });
  return { token, customer: { name, phone, email } };
}

const emailTaken = () =>
  conflict('EMAIL_TAKEN', 'An account with this email already exists. Sign in instead.');

export const signup = asyncHandler(async (req: Request) => {
  const parsedRequest = signupInput.safeParse(req.body);
  if (!parsedRequest.success) {
    throw parsedRequest.error; // the error handler turns this into a 400 with a message per field
  }
  const { password, ...details } = parsedRequest.data;

  const existingUser = await prisma.customer.findUnique({ where: { email: details.email } });
  if (existingUser) {
    throw emailTaken();
  }

  const passwordHash = await hashPassword(password);
  try {
    const newUser = await prisma.customer.create({ data: { ...details, passwordHash } });
    return new ApiResponse(201, session(newUser));
  } catch (err) {
    // Two sign-ups with the same email at once both pass the check above; the database allows one.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw emailTaken();
    }
    throw err;
  }
});

export const login = asyncHandler(async (req: Request) => {
  const parsedRequest = loginInput.safeParse(req.body);
  if (!parsedRequest.success) {
    throw parsedRequest.error;
  }
  const { email, password } = parsedRequest.data;

  const user = await prisma.customer.findUnique({ where: { email } });
  const isPasswordCorrect = await checkPassword(password, user?.passwordHash);
  // One message for both cases, so nobody can find out which emails have accounts.
  if (!user || !isPasswordCorrect) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'That email or password is not correct.');
  }
  return new ApiResponse(200, session(user));
});

const digest = (v: string) => createHash('sha256').update(v).digest();

export const adminLogin = asyncHandler(async (req: Request) => {
  const parsedRequest = adminLoginInput.safeParse(req.body);
  if (!parsedRequest.success) {
    throw parsedRequest.error;
  }
  if (!timingSafeEqual(digest(parsedRequest.data.password), digest(config.ADMIN_PASSWORD))) {
    throw new ApiError(401, 'INVALID_PASSWORD', 'That password is not correct.');
  }
  const token = jwt.sign({ role: 'admin' }, config.JWT_SECRET, { expiresIn: '12h' });
  return new ApiResponse(200, { token });
});
