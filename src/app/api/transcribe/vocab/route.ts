import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import { extractVocabWithFallback } from '@/src/lib/transcribe/extractVocab'
import {
  TranscribeConfigError,
  isQuotaOrBillingError,
} from '@/src/lib/transcribe/geminiTranscribe'
import { createSupabaseCooldownStore } from '@/src/lib/transcribe/quotaCooldown'
import type { TranscriptLine } from '@/src/lib/transcribe/types'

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
    lines?: unknown
  } | null

  if (!body || !Array.isArray(body.lines) || body.lines.length === 0) {
    return NextResponse.json(
      { error: 'At least one transcript line is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const lines: TranscriptLine[] = body.lines
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object'
    )
    .map((item) => ({
      japanese: typeof item.japanese === 'string' ? item.japanese.trim() : '',
      romaji: typeof item.romaji === 'string' ? item.romaji.trim() : '',
      english: typeof item.english === 'string' ? item.english.trim() : '',
      ...(typeof item.speaker === 'string' && item.speaker.trim()
        ? { speaker: item.speaker.trim() }
        : {}),
    }))
    .filter((line) => line.japanese || line.english)

  if (lines.length === 0) {
    return NextResponse.json(
      { error: 'No valid transcript lines to analyze' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const cooldownStore = createSupabaseCooldownStore(auth.supabase)
    const result = await extractVocabWithFallback(
      {
        lines,
        model: process.env.GEMINI_TRANSCRIBE_MODEL,
        paidApiKey: process.env.GEMINI_API_KEY_PAID,
        freeApiKey: process.env.GEMINI_API_KEY_FREE,
      },
      undefined,
      cooldownStore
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
        ? 'Vocab extraction timed out'
        : 'Failed to extract vocabulary with Gemini'

    return NextResponse.json(
      { error: message },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
