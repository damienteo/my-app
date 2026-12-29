import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import {
  MAX_PAGE_IMAGE_BYTES,
  translateTextbookPageWithFallback,
} from '@/src/lib/textbook/geminiTextbook'
import type { JpPage } from '@/src/lib/textbook/types'
import {
  TranscribeConfigError,
  isQuotaOrBillingError,
} from '@/src/lib/transcribe/geminiTranscribe'
import { createSupabaseCooldownStore } from '@/src/lib/transcribe/quotaCooldown'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }
export const maxDuration = 60
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface PageRow {
  id: string
  chapter_id: string
  page_number: number
  status: JpPage['status']
  error_message: string | null
  lines: unknown
  created_at: string
}

function mapPageRow(row: PageRow): JpPage {
  return {
    id: row.id,
    chapterId: row.chapter_id,
    pageNumber: row.page_number,
    status: row.status,
    errorMessage: row.error_message ?? null,
    lines: Array.isArray(row.lines) ? (row.lines as JpPage['lines']) : [],
    createdAt: row.created_at,
  }
}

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

  const image = formData.get('image')
  if (!(image instanceof Blob) || image.size === 0) {
    return NextResponse.json(
      { error: 'Page image is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (image.size > MAX_PAGE_IMAGE_BYTES) {
    return NextResponse.json(
      { error: 'Compressed page image exceeds the 4 MB limit' },
      { status: 413, headers: NO_STORE_HEADERS }
    )
  }

  const rawMime = (image.type || 'image/jpeg')
    .split(';')[0]
    .trim()
    .toLowerCase()
  if (!rawMime.startsWith('image/')) {
    return NextResponse.json(
      { error: 'Invalid image MIME type' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const rawPageId = formData.get('pageId')
  const pageId =
    typeof rawPageId === 'string' && rawPageId.trim() ? rawPageId.trim() : null
  if (pageId && !UUID_RE.test(pageId)) {
    return NextResponse.json(
      { error: 'Invalid pageId format' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const rawChapterId = formData.get('chapterId')
  const chapterId =
    typeof rawChapterId === 'string' && rawChapterId.trim()
      ? rawChapterId.trim()
      : null
  if (chapterId && !UUID_RE.test(chapterId)) {
    return NextResponse.json(
      { error: 'Invalid chapterId format' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const rawPageNumber = formData.get('pageNumber')
  const pageNumber =
    typeof rawPageNumber === 'string' && rawPageNumber.trim()
      ? Number.parseInt(rawPageNumber, 10)
      : 1

  // Mark existing placeholder row as processing before calling Gemini.
  if (pageId) {
    await auth.supabase
      .from('jp_pages')
      .update({ status: 'processing', error_message: null })
      .eq('id', pageId)
      .eq('user_id', auth.user.id)
  }

  try {
    const cooldownStore = createSupabaseCooldownStore(auth.supabase)
    const [imageBuffer, inCooldown] = await Promise.all([
      image.arrayBuffer(),
      cooldownStore.isInCooldown(),
    ])
    const imageBase64 = Buffer.from(imageBuffer).toString('base64')

    const result = await translateTextbookPageWithFallback(
      {
        imageBase64,
        mimeType: rawMime,
        paidApiKey: process.env.GEMINI_API_KEY_PAID,
        freeApiKey: process.env.GEMINI_API_KEY_FREE,
      },
      undefined,
      {
        isInCooldown: async () => inCooldown,
        markCooldown: cooldownStore.markCooldown,
      }
    )

    let savedPage: JpPage | undefined
    if (pageId) {
      const { data, error } = await auth.supabase
        .from('jp_pages')
        .update({
          status: 'completed',
          error_message: null,
          lines: result.lines,
        })
        .eq('id', pageId)
        .eq('user_id', auth.user.id)
        .select(
          'id, chapter_id, page_number, status, error_message, lines, created_at'
        )
        .single()
      if (!error && data) {
        savedPage = mapPageRow(data)
      }
    } else if (chapterId) {
      const { data, error } = await auth.supabase
        .from('jp_pages')
        .insert({
          user_id: auth.user.id,
          chapter_id: chapterId,
          page_number:
            Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1,
          status: 'completed',
          error_message: null,
          lines: result.lines,
        })
        .select(
          'id, chapter_id, page_number, status, error_message, lines, created_at'
        )
        .single()
      if (!error && data) {
        savedPage = mapPageRow(data)
      }
    }

    return NextResponse.json(
      {
        lines: result.lines,
        ...(savedPage ? { page: savedPage } : {}),
        usedFreeTier: result.usedFreeTier,
        model: result.model,
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (err) {
    console.error('[translate-page] failed:', err)
    let status = 502
    let message = 'Failed to translate textbook page with Gemini'

    if (err instanceof TranscribeConfigError) {
      status = 503
      message = err.message
    } else if (isQuotaOrBillingError(err)) {
      status = 429
      message = 'Gemini quota or rate limit reached — please retry shortly'
    } else if (err instanceof Error && err.name === 'TimeoutError') {
      status = 504
      message = 'Page translation timed out — please retry'
    }

    if (pageId) {
      await auth.supabase
        .from('jp_pages')
        .update({ status: 'error', error_message: message })
        .eq('id', pageId)
        .eq('user_id', auth.user.id)
    }

    return NextResponse.json(
      { error: message },
      { status, headers: NO_STORE_HEADERS }
    )
  }
}
