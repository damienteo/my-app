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

export type PublishWarningKey =
  'contentEn' | 'excerptEn' | 'tags' | 'jpTranslation'

export interface PublishWarning {
  key: PublishWarningKey
  message: string
}

function hasVisibleHtmlText(html: string | null | undefined): boolean {
  if (!html) return false
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > 0
}

/**
 * Returns soft pre-publish warnings for missing excerpts, tags, body text, or
 * Japanese translations so the author can catch omissions before going live.
 */
export function getPublishWarnings(input: {
  contentEn: string
  excerptEn: string
  tags: readonly string[]
  titleJp: string
  excerptJp: string
  contentJp: string
}): PublishWarning[] {
  const warnings: PublishWarning[] = []

  if (!hasVisibleHtmlText(input.contentEn)) {
    warnings.push({
      key: 'contentEn',
      message: 'English article body is empty.',
    })
  }

  if (!input.excerptEn.trim()) {
    warnings.push({
      key: 'excerptEn',
      message: 'English excerpt is missing (used for cards and SEO previews).',
    })
  }

  if (input.tags.length === 0) {
    warnings.push({
      key: 'tags',
      message:
        'No tag selected (choose at least one: #tech, #life, #travel, #mountains).',
    })
  }

  const missingJpParts: string[] = []
  if (!input.titleJp.trim()) missingJpParts.push('title')
  if (!input.excerptJp.trim()) missingJpParts.push('excerpt')
  if (!hasVisibleHtmlText(input.contentJp)) missingJpParts.push('body')

  if (missingJpParts.length > 0) {
    warnings.push({
      key: 'jpTranslation',
      message: `Japanese translation is incomplete (missing ${missingJpParts.join(', ')}).`,
    })
  }

  return warnings
}

/**
 * Rewrites internal site links inside HTML `href` attributes to the target
 * locale (e.g. `https://www.damienteo.com/en/travel?...` or `/en/travel?...`
 * -> `/jp/travel?...`) while leaving external domains untouched.
 */
export function localizeInternalHtmlLinks(
  html: string,
  targetLocale: 'jp' | 'en' = 'jp'
): string {
  const sourceLocale = targetLocale === 'jp' ? 'en' : 'jp'
  const pattern = new RegExp(
    `(\\bhref=(["']))((?:https?:\\/\\/(?:www\\.)?damienteo\\.com)?)\\/${sourceLocale}(?=[/?#]|\\2)`,
    'gi'
  )
  return html.replace(pattern, `$1$3/${targetLocale}`)
}

export interface BlogNavItem {
  slug: string
  title_en: string
  title_jp: string | null
}

/**
 * Given published posts ordered newest-first (`published_at DESC`), returns the
 * chronologically previous (older) and next (newer) post relative to `currentSlug`.
 */
export function getAdjacentPosts(
  orderedPostsNewestFirst: BlogNavItem[],
  currentSlug: string
): { previous: BlogNavItem | null; next: BlogNavItem | null } {
  const index = orderedPostsNewestFirst.findIndex(
    (post) => post.slug === currentSlug
  )
  if (index === -1) {
    return { previous: null, next: null }
  }

  return {
    previous: orderedPostsNewestFirst[index + 1] ?? null,
    next: orderedPostsNewestFirst[index - 1] ?? null,
  }
}

export function resolveLocalizedNavTitle(
  item: BlogNavItem,
  locale: string
): string {
  if (locale === 'jp' && item.title_jp?.trim()) {
    return item.title_jp.trim()
  }
  return item.title_en
}
