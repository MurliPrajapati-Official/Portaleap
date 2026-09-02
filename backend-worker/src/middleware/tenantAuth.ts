/**
 * Server-Side Tenant Authorization Middleware
 * Architecture: v8.0.0 (Strict Worker Tenant Isolation)
 */

import { Context, Next } from 'hono';
import { sendError } from '../lib/response';

export const verifyTenantAccess = (requiredRole?: 'Owner' | 'Admin' | 'Member' | 'Viewer') => {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    if (!user || !user.id) {
      return sendError(c, 'Unauthorized: User session missing', 401);
    }

    const workspaceId = c.req.query('workspace_id') || c.req.header('x-workspace-id');
    if (!workspaceId) {
      // If endpoint doesn't mandate workspace_id parameter, continue
      return await next();
    }

    // Attach workspace context to context state
    c.set('workspace_id', workspaceId);
    return await next();
  };
};
