'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/src/i18n/navigation'
import { focusRing, surfaceCard } from '../components/common/classes'
import type { BlogListItem } from '@/src/lib/blog/types'
import { resolveLocalizedSummary } from '@/src/lib/blog/utils'
import { getSupabaseConfig } from '@/src/lib/supabase/config'

function hasSupabaseAuthCookie(): boolean {
  if (typeof document === 'undefined') return false
  return /(?:^|;\s*)sb-[^=]+=/.test(document.cookie)
}

interface BlogListClientProps {
  posts: BlogListItem[]
  isConfigured: boolean
  title: string
  subtitle: string
}

const BlogListClient: React.FC<BlogListClientProps> = ({
  posts,
  isConfigured,
  title,
  subtitle,
}) => {
  const t = useTranslations('BlogPage')
  const locale = useLocale()
  const dateLocale = locale === 'jp' ? 'ja-JP' : 'en-US'
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [isSignedIn, setIsSignedIn] = useState(false)

  useEffect(() => {
    if (!getSupabaseConfig() || !hasSupabaseAuthCookie()) return
    let active = true
    let unsubscribe: (() => void) | null = null

    void import('@/src/lib/supabase/client').then(
      ({ createSupabaseBrowserClient }) => {
        if (!active) return
        const supabase = createSupabaseBrowserClient()
        void supabase.auth.getSession().then(({ data }) => {
          if (active) setIsSignedIn(Boolean(data.session))
        })
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (active) setIsSignedIn(Boolean(session))
        })
        unsubscribe = () => subscription.unsubscribe()
      }
    )

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  const allTags = useMemo(() => {
    const set = new Set<string>()
    for (const post of posts) {
      for (const tag of post.tags ?? []) {
        set.add(tag)
      }
    }
    return Array.from(set).sort()
  }, [posts])

  const filteredPosts = useMemo(() => {
    if (!selectedTag) return posts
    return posts.filter((post) => post.tags?.includes(selectedTag))
  }, [posts, selectedTag])

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-2xl border border-raised bg-[radial-gradient(ellipse_at_top_left,rgba(23,97,255,0.14),transparent_60%)] px-5 py-5 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-ink">
              {title}
            </h1>
            <p className="mt-1 text-sm text-muted">{subtitle}</p>
          </div>
          {isSignedIn && (
            <Link
              href="/blog/editor"
              className={`inline-flex min-h-11 w-fit shrink-0 items-center rounded-lg bg-surface px-3.5 py-2 text-xs font-medium text-ink ring-1 ring-raised transition hover:ring-accent sm:min-h-8 ${focusRing}`}
            >
              {t('writePost')}
            </Link>
          )}
        </div>
      </header>

      {allTags.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedTag(null)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${focusRing} ${
              selectedTag === null
                ? 'bg-accent text-white'
                : 'bg-surface text-muted ring-1 ring-raised hover:text-ink'
            }`}
          >
            {t('allTags')}
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${focusRing} ${
                selectedTag === tag
                  ? 'bg-accent text-white'
                  : 'bg-surface text-muted ring-1 ring-raised hover:text-ink'
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      ) : null}

      {!isConfigured ? (
        <div className={`${surfaceCard} p-6 text-sm text-muted`}>
          {t('notConfigured')}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className={`${surfaceCard} p-8 text-center text-sm text-muted`}>
          {t('empty')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredPosts.map((post, index) => {
            const localized = resolveLocalizedSummary(post, locale)
            const dateStr = post.published_at ?? post.created_at
            return (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className={`group flex flex-col overflow-hidden ${surfaceCard} transition hover:bg-raised/60 hover:ring-accent ${focusRing}`}
              >
                {post.cover_image_url ? (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-canvas">
                    <Image
                      src={post.cover_image_url}
                      alt={localized.title}
                      fill
                      sizes="(min-width: 768px) 480px, 95vw"
                      preload={index === 0}
                      unoptimized={
                        !post.cover_image_url.startsWith(
                          'https://res.cloudinary.com/'
                        )
                      }
                      className="object-cover transition duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                ) : null}

                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-2 flex items-center gap-2 text-xs text-muted">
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

                  <h2 className="text-xl font-semibold text-ink group-hover:text-accent-text">
                    {localized.title}
                  </h2>

                  {localized.excerpt ? (
                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">
                      {localized.excerpt}
                    </p>
                  ) : null}

                  {post.tags && post.tags.length > 0 ? (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-raised px-2 py-0.5 text-xs text-muted"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <span className="mt-4 text-xs font-medium text-accent-text">
                    {t('readMore')} →
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default BlogListClient
