import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import type { JpChapter } from '@/src/lib/textbook/types'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface ChapterRow {
  id: string
  project_id: string
  title: string
  order_index: number
  created_at: string
  jp_pages?: { count: number }[]
}

function mapChapter(row: ChapterRow): JpChapter {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    orderIndex: row.order_index,
    createdAt: row.created_at,
    pageCount: row.jp_pages?.[0]?.count ?? 0,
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

  const projectId =
    new URL(request.url).searchParams.get('projectId')?.trim() ?? ''
  if (!UUID_RE.test(projectId)) {
    return NextResponse.json(
      { error: 'Valid projectId is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { data, error } = await auth.supabase
    .from('jp_chapters')
    .select('id, project_id, title, order_index, created_at, jp_pages(count)')
    .eq('project_id', projectId)
    .eq('user_id', auth.user.id)
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json(
      { error: 'Failed to load chapters' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    { chapters: ((data ?? []) as ChapterRow[]).map(mapChapter) },
    { headers: NO_STORE_HEADERS }
  )
}

export async function POST(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const body = (await request.json().catch(() => null)) as {
    projectId?: unknown
    title?: unknown
    orderIndex?: unknown
  } | null

  const projectId =
    typeof body?.projectId === 'string' ? body.projectId.trim() : ''
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  if (!UUID_RE.test(projectId) || !title || title.length > 160) {
    return NextResponse.json(
      { error: 'Valid projectId and chapter title are required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const orderIndex =
    typeof body?.orderIndex === 'number' && Number.isFinite(body.orderIndex)
      ? Math.max(0, Math.floor(body.orderIndex))
      : 0

  const { data, error } = await auth.supabase
    .from('jp_chapters')
    .insert({
      user_id: auth.user.id,
      project_id: projectId,
      title,
      order_index: orderIndex,
    })
    .select('id, project_id, title, order_index, created_at')
    .single()

  if (error || !data) {
    return NextResponse.json(
      { error: 'Failed to create chapter' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  await auth.supabase
    .from('jp_projects')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', projectId)
    .eq('user_id', auth.user.id)

  return NextResponse.json(
    { chapter: mapChapter(data as ChapterRow) },
    { status: 201, headers: NO_STORE_HEADERS }
  )
}

export async function DELETE(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const id = new URL(request.url).searchParams.get('id')?.trim() ?? ''
  if (!UUID_RE.test(id)) {
    return NextResponse.json(
      { error: 'Valid chapter id is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { error } = await auth.supabase
    .from('jp_chapters')
    .delete()
    .eq('id', id)
    .eq('user_id', auth.user.id)

  if (error) {
    return NextResponse.json(
      { error: 'Failed to delete chapter' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS })
}
