import React from 'react'
import { getTranslations } from 'next-intl/server'
import { generatePageMetadata } from '@/src/lib/pageMetadata'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'
import type { BlogPost } from '@/src/lib/blog/types'
import PageContainer from '../components/layout/PageContainer'
import BlogListClient from './BlogListClient'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'blog' })
}

export default async function BlogPage() {
  const t = await getTranslations('BlogPage')
  const supabase = await createSupabaseServerClient()

  let posts: BlogPost[] = []
  const isConfigured = Boolean(supabase)

  if (supabase) {
    const { data } = await supabase
      .from('blog_posts')
      .select('*')
      .eq('status', 'published')
      .order('published_at', { ascending: false })

    if (Array.isArray(data)) {
      posts = data as BlogPost[]
    }
  }

  return (
    <PageContainer>
      <BlogListClient
        posts={posts}
        isConfigured={isConfigured}
        title={t('title')}
        subtitle={t('subtitle')}
      />
    </PageContainer>
  )
}
