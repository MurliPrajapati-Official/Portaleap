import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export async function generateSignature(token: string, plan: string, email: string, logo: string): Promise<string> {
  const message = `${plan}:${email}:${logo}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(message + token);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
