import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import type { JpPage } from '@/src/lib/textbook/types'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_BATCH_PLACEHOLDERS = 30

interface PageRow {
  id: string
  chapter_id: string
  page_number: number
  status: JpPage['status']
  error_message: string | null
  lines: unknown
  created_at: string
}

function mapPage(row: PageRow): JpPage {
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

function authError(reason: 'unconfigured' | 'unauthorized') {
  return NextResponse.json(
    {
      error:
        reason === 'unconfigured'
          ? 'Supabase is not configured'
          : 'Unauthorized',
    },
    { status: reason === 'unconfigured' ? 503 : 401, headers: NO_STORE_HEADERS }
  )
}

export async function GET(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const chapterId =
    new URL(request.url).searchParams.get('chapterId')?.trim() ?? ''
  if (!UUID_RE.test(chapterId)) {
    return NextResponse.json(
      { error: 'Valid chapterId is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { data, error } = await auth.supabase
    .from('jp_pages')
    .select(
      'id, chapter_id, page_number, status, error_message, lines, created_at'
    )
    .eq('chapter_id', chapterId)
    .eq('user_id', auth.user.id)
    .order('page_number', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json(
      { error: 'Failed to load chapter pages' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    { pages: ((data ?? []) as PageRow[]).map(mapPage) },
    { headers: NO_STORE_HEADERS }
  )
}

export async function POST(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const body = (await request.json().catch(() => null)) as {
    chapterId?: unknown
    pageNumbers?: unknown
  } | null

  const chapterId =
    typeof body?.chapterId === 'string' ? body.chapterId.trim() : ''
  if (!UUID_RE.test(chapterId) || !Array.isArray(body?.pageNumbers)) {
    return NextResponse.json(
      { error: 'Valid chapterId and pageNumbers array are required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const pageNumbers = body.pageNumbers
    .filter(
      (n): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0
    )
    .slice(0, MAX_BATCH_PLACEHOLDERS)

  if (pageNumbers.length === 0) {
    return NextResponse.json(
      { error: 'At least one positive page number is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const rows = pageNumbers.map((pageNumber) => ({
    user_id: auth.user.id,
    chapter_id: chapterId,
    page_number: pageNumber,
    status: 'pending' as const,
    error_message: null,
    lines: [],
  }))

  const { data, error } = await auth.supabase
    .from('jp_pages')
    .insert(rows)
    .select(
      'id, chapter_id, page_number, status, error_message, lines, created_at'
    )

  if (error || !data) {
    return NextResponse.json(
      { error: 'Failed to create page placeholders' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    { pages: (data as PageRow[]).map(mapPage) },
    { status: 201, headers: NO_STORE_HEADERS }
  )
}

export async function PATCH(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const body = (await request.json().catch(() => null)) as {
    id?: unknown
    lines?: unknown
  } | null

  const id = typeof body?.id === 'string' ? body.id.trim() : ''
  if (!UUID_RE.test(id) || !Array.isArray(body?.lines)) {
    return NextResponse.json(
      { error: 'Valid page id and lines array are required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const sanitizedLines = body.lines
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object'
    )
    .map((item) => ({
      jp: typeof item.jp === 'string' ? item.jp.trim() : '',
      romaji: typeof item.romaji === 'string' ? item.romaji.trim() : '',
      en: typeof item.en === 'string' ? item.en.trim() : '',
      notes: typeof item.notes === 'string' ? item.notes.trim() : '',
    }))
    .filter((line) => line.jp.length > 0)

  const { data, error } = await auth.supabase
    .from('jp_pages')
    .update({ lines: sanitizedLines })
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .select(
      'id, chapter_id, page_number, status, error_message, lines, created_at'
    )
    .single()

  if (error || !data) {
    return NextResponse.json(
      { error: 'Failed to update page lines' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    { page: mapPage(data) },
    { headers: NO_STORE_HEADERS }
  )
}

export async function DELETE(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const id = new URL(request.url).searchParams.get('id')?.trim() ?? ''
  if (!UUID_RE.test(id)) {
    return NextResponse.json(
      { error: 'Valid page id is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { error } = await auth.supabase
    .from('jp_pages')
    .delete()
    .eq('id', id)
    .eq('user_id', auth.user.id)

  if (error) {
    return NextResponse.json(
      { error: 'Failed to delete page' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS })
}
