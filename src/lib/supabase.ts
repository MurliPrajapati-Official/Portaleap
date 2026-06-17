import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// We only initialize if keys are present, otherwise we can log a warning.
export const supabase = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

if (!supabase) {
  console.warn('Supabase credentials not found. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env.local file.');
}

export const OWNER_EMAIL = import.meta.env.VITE_OWNER_EMAIL || 'murliprajapati228@gmail.com';
export const SUPPORT_EMAIL = 'portaleapofficial@gmail.com';
export const UPI_ID = import.meta.env.VITE_UPI_ID || '';
