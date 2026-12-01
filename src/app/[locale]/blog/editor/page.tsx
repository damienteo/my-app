import React from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'
import { BLOG_2FA_COOKIE } from '@/src/app/api/blog/2fa/route'
import type { BlogPost } from '@/src/lib/blog/types'
import PageContainer from '../../components/layout/PageContainer'
import BlogEditorClient from './BlogEditorClient'

export const dynamic = 'force-dynamic'

export default async function BlogEditorPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    redirect(`/${locale}/blog`)
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const cookieStore = await cookies()
  const verifiedUid = cookieStore.get(BLOG_2FA_COOKIE)?.value

  if (!user || verifiedUid !== user.id) {
    redirect(`/${locale}/blog/login`)
  }

  const { data } = await supabase
    .from('blog_posts')
    .select('*')
    .eq('author_id', user.id)
    .order('updated_at', { ascending: false })

  return (
    <PageContainer>
      <BlogEditorClient
        userId={user.id}
        userEmail={user.email ?? ''}
        initialPosts={(data as BlogPost[] | null) ?? []}
      />
    </PageContainer>
  )
}
