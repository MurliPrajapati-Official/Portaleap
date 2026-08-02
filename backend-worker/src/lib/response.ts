import { Context } from 'hono';

export function sendSuccess(c: Context, data: any, status: number = 200) {
  if (typeof data === 'object' && data !== null && !Array.isArray(data) && !('success' in data)) {
    return c.json({ success: true, ...data }, status as any);
  }
  return c.json(data, status as any);
}

export function sendError(c: Context, message: string, status: number = 400, details?: any) {
  return c.json({
    error: message,
    ...(details ? { details } : {})
  }, status as any);
}
