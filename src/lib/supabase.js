import { createClient } from '@supabase/supabase-js'
import { createOfflineFetch } from './offlineTransport.js'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && publishableKey
  ? createClient(url, publishableKey, {
      auth: {
        storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
        persistSession: true,
        autoRefreshToken: true,
      },
      global: { fetch: createOfflineFetch() },
    })
  : null
