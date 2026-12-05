import { NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/src/lib/supabase/server'
import { SITE_URL } from '@/src/lib/seo'

export const revalidate = 3600

interface RssPostRow {
  slug: string
  title_en: string
  excerpt_en: string | null
  published_at: string | null
  created_at: string
  tags: string[] | null
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function buildRssXml(posts: readonly RssPostRow[]): string {
  const itemsXml = posts
    .map((post) => {
      const link = `${SITE_URL}/en/blog/${encodeURIComponent(post.slug)}`
      const parsedDate = new Date(post.published_at ?? post.created_at)
      const pubDate = Number.isNaN(parsedDate.getTime())
        ? null
        : parsedDate.toUTCString()
      const categories = (post.tags ?? [])
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n')

      return [
        '    <item>',
        `      <title>${escapeXml(post.title_en)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        ...(pubDate ? [`      <pubDate>${escapeXml(pubDate)}</pubDate>`] : []),
        ...(post.excerpt_en
          ? [`      <description>${escapeXml(post.excerpt_en)}</description>`]
          : []),
        ...(categories ? [categories] : []),
        '    </item>',
      ].join('\n')
    })
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>Damien Teo — Blog</title>',
    `    <link>${SITE_URL}/en/blog</link>`,
    `    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />`,
    '    <description>Notes on engineering, AI, and building things.</description>',
    '    <language>en</language>',
    itemsXml,
    '  </channel>',
    '</rss>',
  ]
    .filter(Boolean)
    .join('\n')
}

export async function GET() {
  const supabase = createSupabasePublicClient()
  let posts: RssPostRow[] = []

  if (supabase) {
    const { data } = await supabase
      .from('blog_posts')
      .select('slug, title_en, excerpt_en, published_at, created_at, tags')
      .eq('status', 'published')
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(50)

    if (Array.isArray(data)) {
      posts = data
    }
  }

  const xml = buildRssXml(posts)
  return new NextResponse(xml, {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
