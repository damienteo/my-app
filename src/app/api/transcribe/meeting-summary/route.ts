import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import {
  TranscribeConfigError,
  isQuotaOrBillingError,
} from '@/src/lib/transcribe/geminiTranscribe'
import {
  sanitizeMeetingLines,
  sanitizeMeetingSummary,
  summarizeMeetingWithFallback,
} from '@/src/lib/transcribe/meetingSummary'
import { createSupabaseCooldownStore } from '@/src/lib/transcribe/quotaCooldown'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }

export async function POST(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) {
    return NextResponse.json(
      {
        error:
          auth.reason === 'unconfigured'
            ? 'Supabase is not configured'
            : 'Unauthorized',
      },
      {
        status: auth.reason === 'unconfigured' ? 503 : 401,
        headers: NO_STORE_HEADERS,
      }
    )
  }

  const body = (await request.json().catch(() => null)) as {
    newLines?: unknown
    previousSummary?: unknown
  } | null

  const newLines = sanitizeMeetingLines(body?.newLines)
  if (newLines.length === 0) {
    return NextResponse.json(
      { error: 'At least one transcript line is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const previousSummary = sanitizeMeetingSummary(body?.previousSummary)

  try {
    const cooldownStore = createSupabaseCooldownStore(auth.supabase)
    const inCooldown = await cooldownStore.isInCooldown()
    const result = await summarizeMeetingWithFallback(
      {
        newLines,
        previousSummary,
        model: process.env.GEMINI_TRANSCRIBE_MODEL,
        paidApiKey: process.env.GEMINI_API_KEY_PAID,
        freeApiKey: process.env.GEMINI_API_KEY_FREE,
      },
      undefined,
      {
        isInCooldown: async () => inCooldown,
        markCooldown: cooldownStore.markCooldown,
      }
    )

    return NextResponse.json(result, { headers: NO_STORE_HEADERS })
  } catch (err) {
    if (err instanceof TranscribeConfigError) {
      return NextResponse.json(
        { error: err.message },
        { status: 503, headers: NO_STORE_HEADERS }
      )
    }

    if (isQuotaOrBillingError(err)) {
      return NextResponse.json(
        { error: 'Gemini quota or billing limit reached on available keys' },
        { status: 429, headers: NO_STORE_HEADERS }
      )
    }

    const message =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'Meeting summary request timed out'
        : 'Failed to summarize meeting with Gemini'

    return NextResponse.json(
      { error: message },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
