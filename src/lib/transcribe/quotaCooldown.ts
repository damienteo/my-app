import type { SupabaseClient } from '@supabase/supabase-js'

export const GEMINI_PAID_COOLDOWN_KEY = 'gemini_paid'
export const BILLING_COOLDOWN_MS = 24 * 60 * 60 * 1000 // 24 hours
export const RATE_LIMIT_COOLDOWN_MS = 10 * 60 * 1000 // 10 minutes

export interface QuotaCooldownStore {
  isInCooldown: () => Promise<boolean>
  markCooldown: (status?: number) => Promise<void>
}

export function cooldownDurationForStatus(status?: number): number {
  if (status === 429) {
    return RATE_LIMIT_COOLDOWN_MS
  }
  return BILLING_COOLDOWN_MS
}

export function extractErrorStatus(err: unknown): number | undefined {
  if (err && typeof err === 'object' && 'status' in err) {
    const status = (err as { status?: unknown }).status
    if (typeof status === 'number') return status
  }
  return undefined
}

export function createSupabaseCooldownStore(
  supabase: SupabaseClient
): QuotaCooldownStore {
  return {
    async isInCooldown(): Promise<boolean> {
      try {
        const { data, error } = await supabase
          .from('api_quota_state')
          .select('fallback_until')
          .eq('key', GEMINI_PAID_COOLDOWN_KEY)
          .maybeSingle()

        if (error || !data?.fallback_until) {
          return false
        }

        const until = Date.parse(String(data.fallback_until))
        return Number.isFinite(until) && until > Date.now()
      } catch {
        return false
      }
    },

    async markCooldown(status?: number): Promise<void> {
      try {
        const now = Date.now()
        const durationMs = cooldownDurationForStatus(status)
        const fallbackUntil = new Date(now + durationMs).toISOString()

        await supabase.from('api_quota_state').upsert(
          {
            key: GEMINI_PAID_COOLDOWN_KEY,
            fallback_until: fallbackUntil,
            reason: status ? String(status) : 'quota',
            updated_at: new Date(now).toISOString(),
          },
          { onConflict: 'key' }
        )
      } catch {
        // Ignore cooldown persistence failures so transcription continues
      }
    },
  }
}
