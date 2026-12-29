import React from 'react'
import { redirect } from 'next/navigation'
import ScopedIntlProvider from '@/src/i18n/ScopedIntlProvider'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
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
  const auth = await requireMfa()
  if (!auth.ok) {
    redirect(
      auth.reason === 'unconfigured'
        ? `/${locale}/blog`
        : `/${locale}/blog/login`
    )
  }

  const { supabase, user } = auth

  const { data } = await supabase
    .from('blog_posts')
    .select('*')
    .eq('author_id', user.id)
    .order('updated_at', { ascending: false })

  return (
    <PageContainer>
      <ScopedIntlProvider namespaces={['BlogPage']}>
        <BlogEditorClient
          userId={user.id}
          userEmail={user.email ?? ''}
          initialPosts={(data as BlogPost[] | null) ?? []}
        />
      </ScopedIntlProvider>
    </PageContainer>
  )
}
