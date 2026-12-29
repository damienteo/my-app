import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import type { JpProject } from '@/src/lib/textbook/types'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface ProjectRow {
  id: string
  title: string
  description: string | null
  created_at: string
  updated_at: string
  jp_chapters?: { count: number }[]
}

function mapProject(row: ProjectRow): JpProject {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    chapterCount: row.jp_chapters?.[0]?.count ?? 0,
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

export async function GET() {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const { data, error } = await auth.supabase
    .from('jp_projects')
    .select(
      'id, title, description, created_at, updated_at, jp_chapters(count)'
    )
    .eq('user_id', auth.user.id)
    .order('updated_at', { ascending: false })
    .limit(50)

  if (error) {
    return NextResponse.json(
      { error: 'Failed to load textbook projects' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    { projects: ((data ?? []) as ProjectRow[]).map(mapProject) },
    { headers: NO_STORE_HEADERS }
  )
}

export async function POST(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const body = (await request.json().catch(() => null)) as {
    title?: unknown
    description?: unknown
  } | null

  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  if (!title || title.length > 160) {
    return NextResponse.json(
      { error: 'Project title is required (max 160 chars)' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const description =
    typeof body?.description === 'string' && body.description.trim()
      ? body.description.trim().slice(0, 500)
      : null

  const { data, error } = await auth.supabase
    .from('jp_projects')
    .insert({
      user_id: auth.user.id,
      title,
      description,
    })
    .select('id, title, description, created_at, updated_at')
    .single()

  if (error || !data) {
    return NextResponse.json(
      { error: 'Failed to create project' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    { project: mapProject(data as ProjectRow) },
    { status: 201, headers: NO_STORE_HEADERS }
  )
}

export async function DELETE(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) return authError(auth.reason)

  const id = new URL(request.url).searchParams.get('id')?.trim() ?? ''
  if (!UUID_RE.test(id)) {
    return NextResponse.json(
      { error: 'Valid project id is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { error } = await auth.supabase
    .from('jp_projects')
    .delete()
    .eq('id', id)
    .eq('user_id', auth.user.id)

  if (error) {
    return NextResponse.json(
      { error: 'Failed to delete project' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS })
}
