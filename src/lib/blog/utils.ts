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

const BLOG_IMAGES_PATH_REGEX =
  /\/storage\/v1\/object\/public\/blog-images\/([^\s"'<>?#]+)/g

/**
 * Extract deduplicated `blog-images` Storage object paths referenced by a post's
 * cover image or inline HTML content.
 */
export function extractBlogImagePaths(
  post: Pick<BlogPost, 'cover_image_url' | 'content_en' | 'content_jp'>
): string[] {
  const paths = new Set<string>()
  const sources = [post.cover_image_url, post.content_en, post.content_jp]

  for (const source of sources) {
    if (!source) continue
    for (const match of source.matchAll(BLOG_IMAGES_PATH_REGEX)) {
      const rawPath = match[1]
      if (!rawPath) continue
      try {
        paths.add(decodeURIComponent(rawPath))
      } catch {
        paths.add(rawPath)
      }
    }
  }

  return Array.from(paths)
}
