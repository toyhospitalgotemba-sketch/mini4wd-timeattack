import { createSupabaseBackend, supabaseEnabled } from './supabaseBackend.js';
import { createLocalBackend } from './localBackend.js';

export const backend = supabaseEnabled ? createSupabaseBackend() : createLocalBackend();
export const isDemo = !supabaseEnabled;
