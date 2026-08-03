import { Context, Next } from 'hono';
import { createClient } from '@supabase/supabase-js';
import { verifyToken } from '@clerk/backend';
import { sendError } from '../lib/response';

export const authMiddleware = async (c: Context, next: Next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(c, 'Missing or invalid authorization header', 401);
  }
  const token = authHeader.split(' ')[1];

  const clerkSecretKey = c.env.CLERK_SECRET_KEY;
  const supabaseUrl = c.env.VITE_SUPABASE_URL;
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.VITE_SUPABASE_ANON_KEY;

  // 1. Try verifying session token with Clerk
  if (clerkSecretKey) {
    try {
      const verified = await verifyToken(token, { secretKey: clerkSecretKey });
      if (verified && verified.sub) {
        c.set('user', {
          id: verified.sub,
          email: (verified as any).email || '',
          clerkSessionId: verified.sid,
          source: 'clerk'
        });
        return await next();
      }
    } catch (clerkErr) {
      // Token wasn't a Clerk token, fall through to Supabase auth fallback
    }
  }

  // 2. Fallback to Supabase auth verification
  if (supabaseUrl && supabaseKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { apikey: supabaseKey } }
      });
      
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data?.user) {
        c.set('user', data.user);
        return await next();
      }
    } catch (err: any) {
      console.error('[Worker Auth Exception]', err);
    }
  }

  return sendError(c, 'Unauthorized: Invalid authentication session', 401);
};
