import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function unauthorizedResponse(reason: 'unconfigured' | 'unauthorized') {
  return NextResponse.json(
    {
      error:
        reason === 'unconfigured'
          ? 'Supabase is not configured'
          : 'Unauthorized',
    },
    {
      status: reason === 'unconfigured' ? 503 : 401,
      headers: NO_STORE_HEADERS,
    }
  )
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireMfa()
  if (!auth.ok) {
    return unauthorizedResponse(auth.reason)
  }

  const { id } = await context.params
  const trimmedId = id?.trim() ?? ''
  if (!trimmedId || !UUID_RE.test(trimmedId)) {
    return NextResponse.json(
      { error: 'Valid session ID is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { error } = await auth.supabase
    .from('transcribe_sessions')
    .delete()
    .eq('id', trimmedId)
    .eq('user_id', auth.user.id)

  if (error) {
    return NextResponse.json(
      { error: 'Failed to delete session' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS })
}
