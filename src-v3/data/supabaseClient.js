import { createClient } from '@supabase/supabase-js'

const environment = import.meta.env || {}
const projectUrl = environment.VITE_SUPABASE_URL
const publishableKey = environment.VITE_SUPABASE_PUBLISHABLE_KEY

export const isSupabaseConfigured = Boolean(projectUrl && publishableKey)

export const supabase = isSupabaseConfigured
  ? createClient(projectUrl, publishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null
