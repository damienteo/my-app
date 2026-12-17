import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import {
  TranscribeConfigError,
  isQuotaOrBillingError,
  sanitizeRecentContext,
  transcribeAudioWithFallback,
} from '@/src/lib/transcribe/geminiTranscribe'
import { createSupabaseCooldownStore } from '@/src/lib/transcribe/quotaCooldown'

export const MAX_AUDIO_BYTES = 3_500_000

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

  const formData = await request.formData().catch(() => null)
  if (!formData) {
    return NextResponse.json(
      { error: 'Expected multipart/form-data payload' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const audio = formData.get('audio')
  if (!(audio instanceof Blob) || audio.size === 0) {
    return NextResponse.json(
      { error: 'Audio file is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: 'Audio clip exceeds the 3.5 MB size limit' },
      { status: 413, headers: NO_STORE_HEADERS }
    )
  }

  const rawMimeType = audio.type || 'audio/wav'
  const mimeType = rawMimeType.split(';')[0].trim().toLowerCase() || 'audio/wav'
  if (!mimeType.startsWith('audio/')) {
    return NextResponse.json(
      { error: 'Invalid audio MIME type' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  let recentContext: string[] = []
  const rawContext = formData.get('recentContext')
  if (typeof rawContext === 'string' && rawContext.trim()) {
    try {
      recentContext = sanitizeRecentContext(JSON.parse(rawContext))
    } catch {
      return NextResponse.json(
        { error: 'Invalid recentContext JSON' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
  }

  try {
    const cooldownStore = createSupabaseCooldownStore(auth.supabase)
    const [audioBuffer, inCooldown] = await Promise.all([
      audio.arrayBuffer(),
      cooldownStore.isInCooldown(),
    ])
    const audioBase64 = Buffer.from(audioBuffer).toString('base64')
    const result = await transcribeAudioWithFallback(
      {
        audioBase64,
        mimeType,
        recentContext,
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
        ? 'Transcription request timed out'
        : 'Failed to transcribe audio with Gemini'

    return NextResponse.json(
      { error: message },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
