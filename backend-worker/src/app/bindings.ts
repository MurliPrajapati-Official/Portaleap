export type Bindings = {
  VITE_SUPABASE_URL: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  RESEND_API_KEY?: string;
  SENDER_EMAIL?: string;
  ALLOWED_ORIGIN?: string;
  MY_RATE_LIMITER?: any;
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  CLERK_SECRET_KEY?: string;
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?: string;
};

export type UserContext = {
  id: string;
  email: string;
  [key: string]: any;
};

export type Variables = {
  user: UserContext;
};
