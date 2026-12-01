import type { BlogPost } from './types'

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export function estimateReadingTime(html: string): number {
  const plainText = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plainText) return 1
  const words = plainText.split(' ').length
  return Math.max(1, Math.ceil(words / 200))
}

export function resolveLocalizedPost(
  post: Pick<
    BlogPost,
    | 'title_en'
    | 'excerpt_en'
    | 'content_en'
    | 'title_jp'
    | 'excerpt_jp'
    | 'content_jp'
  >,
  locale: string
): {
  title: string
  excerpt: string | null
  content: string
  isFallback: boolean
} {
  if (locale === 'jp' && post.title_jp?.trim() && post.content_jp?.trim()) {
    return {
      title: post.title_jp,
      excerpt: post.excerpt_jp,
      content: post.content_jp,
      isFallback: false,
    }
  }

  return {
    title: post.title_en,
    excerpt: post.excerpt_en,
    content: post.content_en,
    isFallback: locale === 'jp',
  }
}
