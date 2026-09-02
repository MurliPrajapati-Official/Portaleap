/**
 * Legacy Exports & App Constants
 * Note: Supabase database and storage clients are removed in Architecture v8.0.0.
 * All database operations are proxied through the Cloudflare Edge Worker API.
 */

export const OWNER_EMAIL = import.meta.env.VITE_OWNER_EMAIL || 'murliprajapati228@gmail.com';
export const SUPPORT_EMAIL = 'portaleapofficial@gmail.com';
export const UPI_ID = import.meta.env.VITE_UPI_ID || '';
export const RAZORPAY_STARTER_LINK = import.meta.env.VITE_RAZORPAY_STARTER_LINK || 'https://rzp.io/rzp/a7Za4oKS';

// Legacy stub export for compatibility
export const supabase = null;
