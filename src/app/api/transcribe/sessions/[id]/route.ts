import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }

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
  if (!id || !id.trim()) {
    return NextResponse.json(
      { error: 'Session ID is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { error } = await auth.supabase
    .from('transcribe_sessions')
    .delete()
    .eq('id', id.trim())
    .eq('user_id', auth.user.id)

  if (error) {
    return NextResponse.json(
      { error: 'Failed to delete session' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS })
}
