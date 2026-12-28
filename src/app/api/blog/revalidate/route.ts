import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { routing } from '@/src/i18n/routing'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured' },
      { status: 503 }
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = (await request.json().catch(() => null)) as {
    slugs?: string[]
  } | null

  const slugs = Array.from(
    new Set(
      (body?.slugs ?? [])
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !s.includes('/'))
    )
  )

  for (const locale of routing.locales) {
    revalidatePath(`/${locale}/blog`)
    for (const slug of slugs) {
      revalidatePath(`/${locale}/blog/${slug}`)
    }
  }
  // Keep previous/next post navigation links fresh on neighboring articles.
  revalidatePath('/[locale]/blog/[slug]', 'page')
  revalidatePath('/rss.xml')

  return NextResponse.json({ revalidated: true, slugs })
}
