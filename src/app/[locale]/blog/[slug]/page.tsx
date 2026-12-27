import React, { cache } from 'react'
import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Link } from '@/src/i18n/navigation'
import { routing } from '@/src/i18n/routing'
import { createSupabasePublicClient } from '@/src/lib/supabase/server'
import type { BlogPost } from '@/src/lib/blog/types'
import { resolveLocalizedPost } from '@/src/lib/blog/utils'
import { sanitizeBlogHtml } from '@/src/lib/blog/sanitize'
import { pageAlternates } from '@/src/lib/seo'
import PageContainer from '../../components/layout/PageContainer'
import { focusRing, surfaceCard } from '../../components/common/classes'

export const revalidate = false

export async function generateStaticParams() {
  const supabase = createSupabasePublicClient()
  if (!supabase) return []

  const { data } = await supabase
    .from('blog_posts')
    .select('slug')
    .eq('status', 'published')

  if (!Array.isArray(data)) return []
  return routing.locales.flatMap((locale) =>
    data.map((row) => ({ locale, slug: row.slug as string }))
  )
}

const getPublishedPost = cache(
  async (slug: string): Promise<BlogPost | null> => {
    const supabase = createSupabasePublicClient()
    if (!supabase) return null

    const { data } = await supabase
      .from('blog_posts')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle()

    return (data as BlogPost | null) ?? null
  }
)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}): Promise<Metadata> {
  const { locale, slug } = await params
  const post = await getPublishedPost(slug)
  if (!post) return {}

  const localized = resolveLocalizedPost(post, locale)
  return {
    title: localized.title,
    description: localized.excerpt ?? undefined,
    alternates: pageAlternates(locale, `/blog/${slug}`),
  }
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  const post = await getPublishedPost(slug)
  if (!post) notFound()

  const t = await getTranslations('BlogPage')
  const localized = resolveLocalizedPost(post, locale)
  const safeHtml = sanitizeBlogHtml(localized.content)
  const dateLocale = locale === 'jp' ? 'ja-JP' : 'en-US'
  const dateStr = post.published_at ?? post.created_at

  return (
    <PageContainer width="prose">
      <div className="mb-6">
        <Link
          href="/blog"
          className={`inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-ink ${focusRing}`}
        >
          ← {t('backToBlog')}
        </Link>
      </div>

      <article className={`${surfaceCard} overflow-hidden p-5 sm:p-8`}>
        {post.cover_image_url ? (
          <div className="relative mb-6 aspect-[16/9] w-full overflow-hidden rounded-xl bg-canvas">
            <Image
              src={post.cover_image_url}
              alt={localized.title}
              fill
              sizes="(min-width: 768px) 720px, 95vw"
              preload
              unoptimized
              className="object-cover"
            />
          </div>
        ) : null}

        <header className="border-b border-raised pb-5">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted">
            <time dateTime={dateStr}>
              {new Date(dateStr).toLocaleDateString(dateLocale, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </time>
            <span>•</span>
            <span>
              {t('readingTime', { minutes: post.reading_time_minutes })}
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {localized.title}
          </h1>

          {localized.excerpt ? (
            <p className="mt-3 text-base leading-relaxed text-muted">
              {localized.excerpt}
            </p>
          ) : null}

          {post.tags && post.tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-raised px-2.5 py-0.5 text-xs text-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}

          {localized.isFallback ? (
            <p className="mt-4 rounded-lg bg-raised/70 px-3 py-2 text-xs text-muted">
              {t('jpFallbackNotice')}
            </p>
          ) : null}
        </header>

        <div
          className="mt-6 text-base leading-7 text-ink [&_a]:text-accent-text [&_a]:underline [&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-4 [&_blockquote]:text-muted [&_blockquote]:italic [&_code]:whitespace-nowrap [&_code]:rounded [&_code]:bg-canvas [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm [&_h1]:mt-8 [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mt-7 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold [&_hr]:my-6 [&_hr]:border-raised [&_img]:my-6 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl [&_li]:my-1 [&_mark]:rounded [&_mark]:bg-accent/25 [&_mark]:px-1 [&_mark]:text-ink [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4 [&_p]:text-justify [&_p]:hyphens-auto [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-canvas [&_pre]:p-4 [&_pre_code]:whitespace-pre [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
      </article>
    </PageContainer>
  )
}
