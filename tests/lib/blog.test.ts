import {
  estimateReadingTime,
  extractCloudinaryPublicIds,
  extractR2ObjectKeys,
  resolveLocalizedPost,
  resolveLocalizedSummary,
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

describe('extractCloudinaryPublicIds', () => {
  it('extracts deduplicated Cloudinary public IDs scoped to the user prefix', () => {
    const cover =
      'https://res.cloudinary.com/demo/image/upload/v1796101604/portfolio-blog/user-1/cover.webp'
    const inline =
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1796101605/portfolio-blog/user-1/inline.webp'
    const otherUser =
      'https://res.cloudinary.com/demo/image/upload/v1796101605/portfolio-blog/user-2/other.webp'

    expect(
      extractCloudinaryPublicIds(
        [
          cover,
          `<p>Hi</p><img src="${inline}" alt="" /><img src="${otherUser}" />`,
          `<p>こんにちは</p><img src="${inline}" alt="" />`,
        ],
        'portfolio-blog/user-1/'
      )
    ).toEqual(['portfolio-blog/user-1/cover', 'portfolio-blog/user-1/inline'])
  })

  it('returns an empty array when no Cloudinary URLs match', () => {
    expect(extractCloudinaryPublicIds([null, '<p>No images</p>'])).toEqual([])
  })
})

describe('extractR2ObjectKeys', () => {
  it('extracts deduplicated R2 keys scoped to the user prefix', () => {
    const base = 'https://media.damienteo.com'
    const cover = `${base}/portfolio-blog/user-1/1700000-abc.webp`
    const inline = `${base}/portfolio-blog/user-1/1700001-def.webp`
    const otherUser = `${base}/portfolio-blog/user-2/1700002-ghi.webp`

    expect(
      extractR2ObjectKeys(
        [
          cover,
          `<p>Hi</p><img src="${inline}" /><img src="${otherUser}" />`,
          `<p>こんにちは</p><img src="${inline}" />`,
        ],
        base,
        'portfolio-blog/user-1/'
      )
    ).toEqual([
      'portfolio-blog/user-1/1700000-abc.webp',
      'portfolio-blog/user-1/1700001-def.webp',
    ])
  })

  it('returns an empty array when no R2 URLs match', () => {
    expect(
      extractR2ObjectKeys(
        [null, '<p>No images</p>'],
        'https://media.damienteo.com'
      )
    ).toEqual([])
  })
})

describe('resolveLocalizedSummary', () => {
  const summary = {
    title_en: 'English Title',
    excerpt_en: 'English Excerpt',
    title_jp: '日本語タイトル',
    excerpt_jp: '日本語概要',
  }

  it('returns Japanese summary fields when present', () => {
    expect(resolveLocalizedSummary(summary, 'jp')).toEqual({
      title: '日本語タイトル',
      excerpt: '日本語概要',
      isFallback: false,
    })
  })

  it('falls back to English summary when Japanese title is missing', () => {
    expect(
      resolveLocalizedSummary(
        { ...summary, title_jp: null, excerpt_jp: null },
        'jp'
      )
    ).toEqual({
      title: 'English Title',
      excerpt: 'English Excerpt',
      isFallback: true,
    })
  })
})
