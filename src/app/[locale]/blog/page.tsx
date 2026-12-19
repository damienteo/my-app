import React from 'react'
import { getTranslations } from 'next-intl/server'
import { generatePageMetadata } from '@/src/lib/pageMetadata'
import ScopedIntlProvider from '@/src/i18n/ScopedIntlProvider'
import { createSupabasePublicClient } from '@/src/lib/supabase/server'
import type { BlogListItem } from '@/src/lib/blog/types'
import PageContainer from '../components/layout/PageContainer'
import BlogListClient from './BlogListClient'

export const revalidate = false

const BLOG_LIST_COLUMNS =
  'id, slug, cover_image_url, tags, reading_time_minutes, title_en, excerpt_en, title_jp, excerpt_jp, published_at, created_at'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'blog' })
}

export default async function BlogPage() {
  const t = await getTranslations('BlogPage')
  const supabase = createSupabasePublicClient()

  let posts: BlogListItem[] = []
  const isConfigured = Boolean(supabase)

  if (supabase) {
    const { data } = await supabase
      .from('blog_posts')
      .select(BLOG_LIST_COLUMNS)
      .eq('status', 'published')
      .order('published_at', { ascending: false })

    if (Array.isArray(data)) {
      posts = data
    }
  }

  return (
    <PageContainer>
      <ScopedIntlProvider namespaces={['BlogPage']}>
        <BlogListClient
          posts={posts}
          isConfigured={isConfigured}
          title={t('title')}
          subtitle={t('subtitle')}
        />
      </ScopedIntlProvider>
    </PageContainer>
  )
}
