import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ApiResponse } from './api-response.js';

type Handler = (req: Request, res: Response, next: NextFunction) => Promise<ApiResponse | void>;

/** Sends the ApiResponse a handler returns, and passes anything it throws to the error handler. */
export const asyncHandler =
  (handler: Handler): RequestHandler =>
  async (req, res, next) => {
    try {
      const response = await handler(req, res, next);
      if (response) res.status(response.status).json(response.data);
    } catch (err) {
      next(err);
    }
  };
