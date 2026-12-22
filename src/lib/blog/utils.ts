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

export function resolveLocalizedSummary(
  post: Pick<BlogPost, 'title_en' | 'excerpt_en' | 'title_jp' | 'excerpt_jp'>,
  locale: string
): {
  title: string
  excerpt: string | null
  isFallback: boolean
} {
  if (locale === 'jp' && post.title_jp?.trim()) {
    return {
      title: post.title_jp,
      excerpt: post.excerpt_jp,
      isFallback: false,
    }
  }

  return {
    title: post.title_en,
    excerpt: post.excerpt_en,
    isFallback: locale === 'jp',
  }
}

const CLOUDINARY_PUBLIC_ID_REGEX =
  /https?:\/\/res\.cloudinary\.com\/[^/\s"'<>]+\/image\/upload\/(?:[^/\s"'<>]+\/)*?(portfolio-blog\/[^\s"'<>?#]+?)(?:\.[a-zA-Z0-9]+)?(?=[\s"'<>?#]|$)/g

/**
 * Extract deduplicated Cloudinary public IDs (`portfolio-blog/...`) from post
 * cover URLs and HTML content, optionally scoped to a folder prefix.
 */
export function extractCloudinaryPublicIds(
  sources: Array<string | null | undefined>,
  requiredPrefix = 'portfolio-blog/'
): string[] {
  const ids = new Set<string>()

  for (const source of sources) {
    if (!source) continue
    for (const match of source.matchAll(CLOUDINARY_PUBLIC_ID_REGEX)) {
      const rawId = match[1]
      if (!rawId) continue
      let decoded = rawId
      try {
        decoded = decodeURIComponent(rawId)
      } catch {
        // Keep raw value if percent-decoding fails
      }
      if (decoded.startsWith(requiredPrefix)) {
        ids.add(decoded)
      }
    }
  }

  return Array.from(ids)
}

/**
 * Extract deduplicated Cloudflare R2 object keys (`portfolio-blog/...`) from
 * post cover URLs and HTML content, scoped to a required prefix.
 */
export function extractR2ObjectKeys(
  sources: Array<string | null | undefined>,
  publicBaseUrl: string,
  requiredPrefix = 'portfolio-blog/'
): string[] {
  const base = publicBaseUrl.replace(/\/+$/, '')
  if (!base) return []

  const escapedBase = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`${escapedBase}/(portfolio-blog/[^\\s"'<>?#]+)`, 'g')
  const keys = new Set<string>()

  for (const source of sources) {
    if (!source) continue
    for (const match of source.matchAll(regex)) {
      const rawKey = match[1]
      if (!rawKey) continue
      let decoded = rawKey
      try {
        decoded = decodeURIComponent(rawKey)
      } catch {
        // Keep raw value if percent-decoding fails
      }
      if (decoded.startsWith(requiredPrefix)) {
        keys.add(decoded)
      }
    }
  }

  return Array.from(keys)
}
