import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('CRITICAL ERROR: Supabase credentials not found. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment variables.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const OWNER_EMAIL = import.meta.env.VITE_OWNER_EMAIL || 'murliprajapati228@gmail.com';
export const SUPPORT_EMAIL = 'portaleapofficial@gmail.com';
export const UPI_ID = import.meta.env.VITE_UPI_ID || '';
export const RAZORPAY_STARTER_LINK = import.meta.env.VITE_RAZORPAY_STARTER_LINK || 'https://rzp.io/rzp/a7Za4oKS';
