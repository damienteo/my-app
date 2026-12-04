import React from 'react'
import { redirect } from 'next/navigation'
import ScopedIntlProvider from '@/src/i18n/ScopedIntlProvider'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'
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

  const { data: aalData } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

  if (!user || aalData?.currentLevel !== 'aal2') {
    redirect(`/${locale}/blog/login`)
  }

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
