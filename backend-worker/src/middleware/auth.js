import { createClient } from '@supabase/supabase-js';
import { sendError } from '../lib/response';
export const authMiddleware = async (c, next) => {
    const authHeader = c.req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return sendError(c, 'Missing or invalid authorization header', 401);
    }
    const token = authHeader.split(' ')[1];
    const supabaseUrl = c.env.VITE_SUPABASE_URL;
    const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.VITE_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) {
        return sendError(c, 'Server misconfigured: Authentication service unavailable', 500);
    }
    try {
        const supabase = createClient(supabaseUrl, supabaseKey, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { headers: { apikey: supabaseKey } }
        });
        const { data, error } = await supabase.auth.getUser(token);
        if (error || !data.user) {
            console.error('[Worker Auth Error]', error);
            return sendError(c, error?.message || 'Unauthorized: Invalid authentication session', 401);
        }
        c.set('user', data.user);
        await next();
    }
    catch (err) {
        console.error('[Worker Auth Exception]', err);
        return sendError(c, 'Unauthorized: Authentication service failed', 401);
    }
};
