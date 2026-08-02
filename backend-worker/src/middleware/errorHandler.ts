import { Context } from 'hono';
import { AppError } from '../lib/errors';
import { sendError } from '../lib/response';
import { logger } from '../lib/logger';

export const globalErrorHandler = (err: Error, c: Context) => {
  logger.error(`[Unhandled Exception] ${err.name}: ${err.message}`, err.stack);
  
  if (err instanceof AppError) {
    return sendError(c, err.message, err.statusCode);
  }
  
  return sendError(c, err.message || 'Internal Server Error', 500);
};
