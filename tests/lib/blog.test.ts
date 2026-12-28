import {
  buildCommentTree,
  isValidUuid,
  validateCommentInput,
} from '../../src/lib/blog/comments'
import {
  enhancePublishedBlogHtml,
  extractTocAndEnhanceBlogHtml,
} from '../../src/lib/blog/render'
import { parsePastedTableToHtml } from '../../src/lib/blog/tablePaste'
import { extractYouTubeId } from '../../src/lib/blog/tiptapExtensions'
import {
  estimateReadingTime,
  extractCloudinaryPublicIds,
  extractR2ObjectKeys,
  getAdjacentPosts,
  getPublishWarnings,
  localizeInternalHtmlLinks,
  resolveLocalizedNavTitle,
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

describe('parsePastedTableToHtml', () => {
  it('converts a standard Markdown pipe table with column alignments', () => {
    const md = [
      '| Site | Visits | Trend |',
      '| :--- | ---: | :---: |',
      '| example.com | 100K | Up |',
    ].join('\n')

    const html = parsePastedTableToHtml(md)
    expect(html).not.toBeNull()
    expect(html).toContain(
      '<thead><tr><th style="text-align: left"><p>Site</p></th><th style="text-align: right"><p>Visits</p></th><th style="text-align: center"><p>Trend</p></th></tr></thead>'
    )
    expect(html).toContain(
      '<tbody><tr><td style="text-align: left"><p>example.com</p></td><td style="text-align: right"><p>100K</p></td><td style="text-align: center"><p>Up</p></td></tr></tbody>'
    )
  })

  it('converts multi-line ASCII grid tables with intro prose into paragraph + table', () => {
    const ascii = [
      'An AI-assisted study shows that:',
      'Site                | Nov 2026 Est.     | Historical Peak   | vs. Peak',
      '--------------------+-------------------+-------------------+-------------',
      'artofmanliness.com  | 1.76M-2.1M visits | 15M-18M pageviews | Down 65-75%',
      '                    | (~4.8M-5.2M views)| (2013-2015)       | (web only)',
      '--------------------+-------------------+-------------------+-------------',
      'mrmoneymustache.com | ~284K visits      | 7M pageviews      | Down 80-90%',
    ].join('\n')

    const html = parsePastedTableToHtml(ascii)
    expect(html).not.toBeNull()
    expect(html).toContain('<p>An AI-assisted study shows that:</p><table>')
    expect(html).toContain('<th><p>Nov 2026 Est.</p></th>')
    expect(html).toContain('1.76M-2.1M visits (~4.8M-5.2M views)')
    expect(html).toContain('mrmoneymustache.com')
  })

  it('returns null for normal prose and escapes HTML inside cells', () => {
    expect(parsePastedTableToHtml('Just a regular paragraph.')).toBeNull()
    const xss =
      '| Col A | Col B |\n|---|---|\n| <script>alert(1)</script> | ok |'
    const html = parsePastedTableToHtml(xss)
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).not.toContain('<script>')
  })
})

describe('enhancePublishedBlogHtml', () => {
  it('wraps tables in .blog-table-wrap and syntax-highlights language code blocks', () => {
    const html = [
      '<table><thead><tr><th>Metric</th></tr></thead><tbody><tr><td>100</td></tr></tbody></table>',
      '<pre><code class="language-typescript">const x: number = 42</code></pre>',
      '<pre><code class="language-unknownlang">plain text</code></pre>',
    ].join('')

    const enhanced = enhancePublishedBlogHtml(html)
    expect(enhanced).toContain('<div class="blog-table-wrap"><table>')
    expect(enhanced).toContain('</table></div>')
    expect(enhanced).toContain('hljs-keyword')
    expect(enhanced).toContain('hljs-number')
    expect(enhanced).toContain(
      '<pre><code class="language-unknownlang">plain text</code></pre>'
    )
  })

  it('extracts deduplicated H2/H3 TOC entries and renders numbered footnotes', () => {
    const raw = [
      '<h2>Overview</h2>',
      '<p>Fact one<sup data-footnote="First source" class="blog-footnote-ref">[fn]</sup>.</p>',
      '<h3>Details</h3>',
      '<h2>Overview</h2>',
      '<p>Fact two<sup data-footnote="Second source" class="blog-footnote-ref">[fn]</sup>.</p>',
    ].join('')

    const { html, toc } = extractTocAndEnhanceBlogHtml(raw)
    expect(toc).toEqual([
      { id: 'overview', text: 'Overview', level: 2 },
      { id: 'details', text: 'Details', level: 3 },
      { id: 'overview-2', text: 'Overview', level: 2 },
    ])
    expect(html).toContain('<h2 id="overview">Overview</h2>')
    expect(html).toContain('<h2 id="overview-2">Overview</h2>')
    expect(html).toContain('href="#fn-1"')
    expect(html).toContain('href="#fn-2"')
    expect(html).toContain('<section class="blog-footnotes"><ol>')
    expect(html).toContain('<li id="fn-1">First source')
    expect(html).toContain('<li id="fn-2">Second source')
  })
})

describe('extractYouTubeId', () => {
  it('extracts 11-char IDs from standard, short, shorts, and embed URLs', () => {
    expect(
      extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    ).toBe('dQw4w9WgXcQ')
    expect(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=42')).toBe(
      'dQw4w9WgXcQ'
    )
    expect(extractYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ'
    )
    expect(
      extractYouTubeId('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
    ).toBe('dQw4w9WgXcQ')
    expect(extractYouTubeId('https://example.com/not-youtube')).toBeNull()
  })
})

describe('blog comments helpers', () => {
  it('validates author name, body length, and UUID format', () => {
    expect(isValidUuid('3cf5c961-f228-408a-9916-c4d185118c2f')).toBe(true)
    expect(isValidUuid('not-a-uuid')).toBe(false)

    expect(
      validateCommentInput({ authorName: '  Alice  ', body: '  Great post! ' })
    ).toEqual({ ok: true, authorName: 'Alice', body: 'Great post!' })
    expect(validateCommentInput({ authorName: '   ', body: 'Hi' }).ok).toBe(
      false
    )
    expect(
      validateCommentInput({ authorName: 'Bob', body: 'a'.repeat(2001) }).ok
    ).toBe(false)
  })

  it('builds nested reply chains and promotes orphaned replies safely', () => {
    const base = {
      post_id: 'p1',
      status: 'approved' as const,
      created_at: '2026-12-27T00:00:00Z',
    }
    const tree = buildCommentTree([
      { ...base, id: 'c1', parent_id: null, author_name: 'A', body: 'Root' },
      { ...base, id: 'c2', parent_id: 'c1', author_name: 'B', body: 'Reply 1' },
      {
        ...base,
        id: 'c3',
        parent_id: 'c2',
        author_name: 'C',
        body: 'Nested reply',
      },
      {
        ...base,
        id: 'c4',
        parent_id: 'missing-parent',
        author_name: 'D',
        body: 'Orphan promoted',
      },
    ])

    expect(tree).toHaveLength(2)
    expect(tree[0].id).toBe('c1')
    expect(tree[0].replies[0].id).toBe('c2')
    expect(tree[0].replies[0].replies[0].id).toBe('c3')
    expect(tree[1].id).toBe('c4')
  })
})

describe('getPublishWarnings', () => {
  it('returns no warnings when EN content, excerpt, tag, and JP translation are filled', () => {
    expect(
      getPublishWarnings({
        contentEn: '<p>Hello world</p>',
        excerptEn: 'A short summary.',
        tags: ['tech'],
        titleJp: 'こんにちは',
        excerptJp: '短い要約。',
        contentJp: '<p>本文です。</p>',
      })
    ).toEqual([])
  })

  it('flags missing excerpt, tags, body, and incomplete JP translation', () => {
    const warnings = getPublishWarnings({
      contentEn: '<p></p>',
      excerptEn: '   ',
      tags: [],
      titleJp: 'タイトルのみ',
      excerptJp: '',
      contentJp: '<p></p>',
    })

    expect(warnings.map((w) => w.key)).toEqual([
      'contentEn',
      'excerptEn',
      'tags',
      'jpTranslation',
    ])
    expect(warnings[3].message).toContain('missing excerpt, body')
  })
})

describe('localizeInternalHtmlLinks', () => {
  it('rewrites internal damienteo.com and relative /en/ links to /jp/ while leaving external links untouched', () => {
    const html = [
      '<p><a href="https://www.damienteo.com/en/travel?city=Minami-Alps&amp;year=2026">Shirane Sanzan</a></p>',
      '<p><a href="https://damienteo.com/en/blog/first-post">First Post</a></p>',
      '<p><a href="/en/travel?city=Mt%20Kumotori">Mt Kumotori</a></p>',
      '<p><a href="/en">Home</a></p>',
      '<p><a href="https://example.com/en/docs">External Docs</a></p>',
      '<p><a href="/english-notes">Non-locale path</a></p>',
    ].join('')

    const result = localizeInternalHtmlLinks(html, 'jp')

    expect(result).toContain(
      'href="https://www.damienteo.com/jp/travel?city=Minami-Alps&amp;year=2026"'
    )
    expect(result).toContain('href="https://damienteo.com/jp/blog/first-post"')
    expect(result).toContain('href="/jp/travel?city=Mt%20Kumotori"')
    expect(result).toContain('href="/jp"')
    expect(result).toContain('href="https://example.com/en/docs"')
    expect(result).toContain('href="/english-notes"')
  })
})

describe('getAdjacentPosts', () => {
  const posts = [
    { slug: 'newest', title_en: 'Newest', title_jp: '最新' },
    { slug: 'middle', title_en: 'Middle', title_jp: null },
    { slug: 'oldest', title_en: 'Oldest', title_jp: '最古' },
  ]

  it('returns older post as previous and newer post as next', () => {
    expect(getAdjacentPosts(posts, 'middle')).toEqual({
      previous: posts[2],
      next: posts[0],
    })
    expect(getAdjacentPosts(posts, 'newest')).toEqual({
      previous: posts[1],
      next: null,
    })
    expect(getAdjacentPosts(posts, 'oldest')).toEqual({
      previous: null,
      next: posts[1],
    })
    expect(getAdjacentPosts(posts, 'unknown')).toEqual({
      previous: null,
      next: null,
    })
  })

  it('resolves localized navigation titles with English fallback', () => {
    expect(resolveLocalizedNavTitle(posts[0], 'jp')).toBe('最新')
    expect(resolveLocalizedNavTitle(posts[1], 'jp')).toBe('Middle')
    expect(resolveLocalizedNavTitle(posts[0], 'en')).toBe('Newest')
  })
})
