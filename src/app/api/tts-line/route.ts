import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import {
  DEFAULT_TTS_VOICE,
  MAX_TTS_TEXT_CHARS,
  synthesizeJapaneseSpeechWithFallback,
} from '@/src/lib/textbook/geminiTextbook'
import {
  TranscribeConfigError,
  isQuotaOrBillingError,
} from '@/src/lib/transcribe/geminiTranscribe'
import { createSupabaseCooldownStore } from '@/src/lib/transcribe/quotaCooldown'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }
export const maxDuration = 60
const ALLOWED_VOICES = new Set([
  'Kore',
  'Aoede',
  'Puck',
  'Charon',
  'Fenrir',
  'Leda',
  'Zephyr',
])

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
    text?: unknown
    voiceName?: unknown
  } | null

  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!text) {
    return NextResponse.json(
      { error: 'Japanese text is required for TTS' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (text.length > MAX_TTS_TEXT_CHARS) {
    return NextResponse.json(
      {
        error: `Text exceeds the ${MAX_TTS_TEXT_CHARS}-character limit for line playback`,
      },
      { status: 413, headers: NO_STORE_HEADERS }
    )
  }

  const requestedVoice =
    typeof body?.voiceName === 'string' ? body.voiceName.trim() : ''
  const voiceName = ALLOWED_VOICES.has(requestedVoice)
    ? requestedVoice
    : DEFAULT_TTS_VOICE

  try {
    const cooldownStore = createSupabaseCooldownStore(auth.supabase)
    const inCooldown = await cooldownStore.isInCooldown()
    const result = await synthesizeJapaneseSpeechWithFallback(
      {
        text,
        voiceName,
        paidApiKey: process.env.GEMINI_API_KEY_PAID,
        freeApiKey: process.env.GEMINI_API_KEY_FREE,
      },
      undefined,
      {
        isInCooldown: async () => inCooldown,
        markCooldown: cooldownStore.markCooldown,
      }
    )

    return new Response(Buffer.from(result.audioBytes), {
      status: 200,
      headers: {
        'content-type': result.contentType,
        'content-length': String(result.audioBytes.byteLength),
        'cache-control': 'no-store',
        'x-tts-voice': result.voiceName,
        'x-tts-model': result.model,
        'x-tts-free-tier': String(result.usedFreeTier),
      },
    })
  } catch (err) {
    console.error('[tts-line] failed:', err)
    if (err instanceof TranscribeConfigError) {
      return NextResponse.json(
        { error: err.message },
        { status: 503, headers: NO_STORE_HEADERS }
      )
    }

    if (isQuotaOrBillingError(err)) {
      return NextResponse.json(
        { error: 'Gemini TTS rate limit reached — please wait and retry' },
        { status: 429, headers: NO_STORE_HEADERS }
      )
    }

    const message =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'Audio generation timed out — please retry'
        : 'Failed to generate Japanese audio with Gemini TTS'

    return NextResponse.json(
      { error: message },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
