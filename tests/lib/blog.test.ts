import {
  estimateReadingTime,
  extractBlogImagePaths,
  resolveLocalizedPost,
  slugify,
} from '../../src/lib/blog/utils'

describe('slugify', () => {
  it('converts a title into a clean URL slug', () => {
    expect(slugify('Hello, World! Next.js 16 & Supabase')).toBe(
      'hello-world-nextjs-16-supabase'
    )
  })

  it('trims leading and trailing hyphens', () => {
    expect(slugify('--- My First Post ---')).toBe('my-first-post')
  })
})

describe('estimateReadingTime', () => {
  it('returns at least 1 minute for short posts', () => {
    expect(estimateReadingTime('<p>Short post.</p>')).toBe(1)
  })

  it('estimates minutes at 200 words per minute', () => {
    const words = Array.from({ length: 450 }, () => 'word').join(' ')
    expect(estimateReadingTime(`<p>${words}</p>`)).toBe(3)
  })
})

describe('resolveLocalizedPost', () => {
  const post = {
    title_en: 'English Title',
    excerpt_en: 'English Excerpt',
    content_en: '<p>English Body</p>',
    title_jp: '日本語タイトル',
    excerpt_jp: '日本語概要',
    content_jp: '<p>日本語本文</p>',
  }

  it('returns Japanese fields for jp locale when present', () => {
    expect(resolveLocalizedPost(post, 'jp')).toEqual({
      title: '日本語タイトル',
      excerpt: '日本語概要',
      content: '<p>日本語本文</p>',
      isFallback: false,
    })
  })

  it('falls back to English when Japanese translation is missing', () => {
    const untranslated = {
      ...post,
      title_jp: null,
      excerpt_jp: null,
      content_jp: null,
    }
    expect(resolveLocalizedPost(untranslated, 'jp')).toEqual({
      title: 'English Title',
      excerpt: 'English Excerpt',
      content: '<p>English Body</p>',
      isFallback: true,
    })
  })
})

describe('extractBlogImagePaths', () => {
  it('extracts deduplicated blog-images storage paths from cover and HTML bodies', () => {
    const cover =
      'https://proj.supabase.co/storage/v1/object/public/blog-images/user-1/123-cover.webp'
    const inline =
      'https://proj.supabase.co/storage/v1/object/public/blog-images/user-1/456-inline.webp'

    expect(
      extractBlogImagePaths({
        cover_image_url: cover,
        content_en: `<p>Hi</p><img src="${inline}" alt="" /><img src="https://example.com/other.png" />`,
        content_jp: `<p>こんにちは</p><img src="${inline}" alt="" />`,
      })
    ).toEqual(['user-1/123-cover.webp', 'user-1/456-inline.webp'])
  })

  it('returns an empty array when no storage URLs are present', () => {
    expect(
      extractBlogImagePaths({
        cover_image_url: null,
        content_en: '<p>No images</p>',
        content_jp: null,
      })
    ).toEqual([])
  })
})
