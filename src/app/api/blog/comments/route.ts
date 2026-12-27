import { NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/src/lib/supabase/server'
import { isValidUuid, validateCommentInput } from '@/src/lib/blog/comments'
import type { BlogComment } from '@/src/lib/blog/types'

interface CreateCommentBody {
  postId?: unknown
  parentId?: unknown
  authorName?: unknown
  body?: unknown
  turnstileToken?: unknown
  website?: unknown // honeypot field
}

const TURNSTILE_EXPECTED_ACTION = 'blog_comment'
const PROD_TURNSTILE_HOSTNAMES = new Set(['damienteo.com', 'www.damienteo.com'])

function isAllowedTurnstileHostname(hostname: unknown): boolean {
  if (typeof hostname !== 'string' || !hostname.trim()) return false
  const normalized = hostname.trim().toLowerCase()
  if (PROD_TURNSTILE_HOSTNAMES.has(normalized)) return true
  if (
    process.env.NODE_ENV !== 'production' &&
    (normalized === 'localhost' || normalized === '127.0.0.1')
  ) {
    return true
  }
  return false
}

async function verifyTurnstile(
  token: string,
  remoteIp: string | null
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim()
  if (!secret) return true
  if (!token || token.length > 2048) return false

  try {
    const form = new URLSearchParams()
    form.set('secret', secret)
    form.set('response', token)
    if (remoteIp) form.set('remoteip', remoteIp)

    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
        signal: AbortSignal.timeout(10_000),
      }
    )
    if (!res.ok) return false
    const data = (await res.json()) as {
      success?: boolean
      action?: string
      hostname?: string
    }
    if (data.success !== true) return false
    if (data.action !== TURNSTILE_EXPECTED_ACTION) return false
    if (!isAllowedTurnstileHostname(data.hostname)) return false
    return true
  } catch {
    return false
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const postId = searchParams.get('postId')

  if (!isValidUuid(postId)) {
    return NextResponse.json({ error: 'Invalid postId' }, { status: 400 })
  }

  const supabase = createSupabasePublicClient()
  if (!supabase) {
    return NextResponse.json({ comments: [] })
  }

  const { data, error } = await supabase
    .from('blog_comments')
    .select('id, post_id, parent_id, author_name, body, status, created_at')
    .eq('post_id', postId)
    .eq('status', 'approved')
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json(
      { error: 'Failed to load comments' },
      { status: 500 }
    )
  }

  return NextResponse.json(
    { comments: (data as BlogComment[] | null) ?? [] },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    }
  )
}

export async function POST(request: Request) {
  const supabase = createSupabasePublicClient()
  if (!supabase) {
    return NextResponse.json(
      { error: 'Comments are not configured' },
      { status: 503 }
    )
  }

  const raw = (await request
    .json()
    .catch(() => null)) as CreateCommentBody | null
  if (!raw) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  // Silently accept honeypot-filled bot submissions without saving
  if (typeof raw.website === 'string' && raw.website.trim().length > 0) {
    return NextResponse.json({ ok: true, status: 'pending' }, { status: 201 })
  }

  if (!isValidUuid(raw.postId)) {
    return NextResponse.json({ error: 'Invalid postId' }, { status: 400 })
  }

  const parentId =
    raw.parentId === null || raw.parentId === undefined || raw.parentId === ''
      ? null
      : isValidUuid(raw.parentId)
        ? raw.parentId.trim()
        : 'INVALID'

  if (parentId === 'INVALID') {
    return NextResponse.json({ error: 'Invalid parentId' }, { status: 400 })
  }

  const validation = validateCommentInput({
    authorName: raw.authorName,
    body: raw.body,
  })
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 })
  }

  // Verify Cloudflare Turnstile when TURNSTILE_SECRET_KEY is configured
  const turnstileToken =
    typeof raw.turnstileToken === 'string' ? raw.turnstileToken.trim() : ''
  const forwardedFor = request.headers.get('x-forwarded-for')
  const remoteIp = forwardedFor ? forwardedFor.split(',')[0].trim() : null
  const turnstileOk = await verifyTurnstile(turnstileToken, remoteIp)
  if (!turnstileOk) {
    return NextResponse.json(
      { error: 'Verification failed. Please try again.' },
      { status: 400 }
    )
  }

  // If replying to a parent comment, verify it belongs to the same post & is approved
  if (parentId) {
    const { data: parent } = await supabase
      .from('blog_comments')
      .select('id, post_id, status')
      .eq('id', parentId)
      .eq('post_id', raw.postId)
      .eq('status', 'approved')
      .maybeSingle()

    if (!parent) {
      return NextResponse.json(
        { error: 'Parent comment not found' },
        { status: 404 }
      )
    }
  }

  const { error } = await supabase.from('blog_comments').insert({
    post_id: raw.postId,
    parent_id: parentId,
    author_name: validation.authorName,
    body: validation.body,
    status: 'pending',
  })

  if (error) {
    return NextResponse.json(
      { error: 'Failed to submit comment' },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true, status: 'pending' }, { status: 201 })
}
