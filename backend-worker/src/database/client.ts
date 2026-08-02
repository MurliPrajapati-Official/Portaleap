import { Context } from 'hono';
import { createClient } from '@supabase/supabase-js';

export const getSupabaseClient = (c: Context) => {
  const supabaseUrl = c.env.VITE_SUPABASE_URL;
  const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.VITE_SUPABASE_ANON_KEY;
  
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase URL or Key configuration missing in Worker environment");
  }

  const authHeader = c.req.header('Authorization');
  const headers: Record<string, string> = {
    apikey: supabaseKey
  };
  if (authHeader) {
    headers['Authorization'] = authHeader;
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers }
  });
};
