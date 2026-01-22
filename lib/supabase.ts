import { createClient } from '@supabase/supabase-js';

// Access environment variables safely handling different environments
const env = (import.meta as any).env || (typeof process !== 'undefined' ? process.env : {}) || {};

// Fallback values provided
const fallbackUrl = 'https://uvhfkisfllhylnrdcrwi.supabase.co';
const fallbackKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV2aGZraXNmbGxoeWxucmRjcndpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg5OTk1MDgsImV4cCI6MjA4NDU3NTUwOH0.XBIDfe7WbYRuUQzDYcUKGSLhDckbYiE4Xkt2q3B_D5M';

const supabaseUrl = env.VITE_SUPABASE_URL || fallbackUrl;
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || fallbackKey;

// Check if configuration is present (either from env or fallback)
export const isConfigured = !!supabaseUrl && !!supabaseAnonKey;

if (!isConfigured) {
  console.warn('Supabase URL or Key is missing. The app will not function correctly until VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);