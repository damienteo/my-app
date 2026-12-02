import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseConfig } from './config'

/**
 * Cookie-less Supabase client for public, ISR-cacheable reads.
 * Does not touch `cookies()`, allowing Next.js to statically cache responses.
 */
export function createSupabasePublicClient() {
  const config = getSupabaseConfig()
  if (!config) {
    return null
  }

  return createClient(config.url, config.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

export async function createSupabaseServerClient() {
  const config = getSupabaseConfig()
  if (!config) {
    return null
  }

  const cookieStore = await cookies()

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {
          // Called from a Server Component where setting cookies is a no-op
        }
      },
    },
  })
}
