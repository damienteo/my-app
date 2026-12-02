import type { User } from '@supabase/supabase-js'
import { createSupabaseServerClient } from './server'

export type MfaCheckResult =
  | {
      ok: true
      user: User
      supabase: NonNullable<
        Awaited<ReturnType<typeof createSupabaseServerClient>>
      >
    }
  | { ok: false; reason: 'unconfigured' | 'unauthorized' }

/**
 * Verifies that the current request has a valid Supabase session elevated to
 * TOTP MFA level (`aal2`), matching the blog editor's authentication guard.
 */
export async function requireMfa(): Promise<MfaCheckResult> {
  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return { ok: false, reason: 'unconfigured' }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, reason: 'unauthorized' }
  }

  const { data: aalData } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

  if (aalData?.currentLevel !== 'aal2') {
    return { ok: false, reason: 'unauthorized' }
  }

  return { ok: true, user, supabase }
}
