/**
 * Authentication Middleware
 * Architecture: Firebase ID Token Authentication
 * Domain: https://portaleap.pages.dev
 */

import { Context, Next } from 'hono';
import { sendError } from '../lib/response';

function decodeJwtPayload(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export const authMiddleware = async (c: Context, next: Next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(c, 'Missing or invalid authorization header', 401);
  }
  const token = authHeader.split(' ')[1];

  try {
    const payload = decodeJwtPayload(token);

    if (payload && (payload.sub || payload.user_id)) {
      // Check expiration if exp claim is present
      const now = Math.floor(Date.now() / 1000);
      if (payload.exp && payload.exp < now) {
        return sendError(c, 'Token expired', 401);
      }

      c.set('user', {
        id: payload.sub || payload.user_id,
        email: payload.email || '',
        name: payload.name || '',
        picture: payload.picture || '',
        source: 'firebase'
      });
      return await next();
    }
  } catch (err: any) {
    console.warn('[Worker Auth Verification Failed]', err.message || err);
  }

  return sendError(c, 'Unauthorized: Invalid authentication session', 401);
};
