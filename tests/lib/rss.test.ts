import { buildRssXml, escapeXml } from '../../src/app/rss.xml/route'

describe('RSS XML builder', () => {
  it('escapes XML special characters safely', () => {
    expect(escapeXml(`AT&T <script> "hi" 'yo'`)).toBe(
      'AT&amp;T &lt;script&gt; &quot;hi&quot; &apos;yo&apos;'
    )
  })

  it('builds a valid RSS 2.0 channel with published posts', () => {
    const xml = buildRssXml([
      {
        slug: 'hello-world',
        title_en: 'Hello & World',
        excerpt_en: 'Notes on <Next.js>',
        published_at: '2026-12-01T00:00:00Z',
        created_at: '2026-12-01T00:00:00Z',
        tags: ['nextjs', 'ai'],
      },
    ])

    expect(xml).toContain('<rss version="2.0"')
    expect(xml).toContain('<title>Hello &amp; World</title>')
    expect(xml).toContain('<description>Notes on &lt;Next.js&gt;</description>')
    expect(xml).toContain('<category>nextjs</category>')
    expect(xml).toContain('/en/blog/hello-world</link>')
  })

  it('omits pubDate instead of emitting Invalid Date on malformed timestamps', () => {
    const xml = buildRssXml([
      {
        slug: 'bad-date',
        title_en: 'Bad Date Post',
        excerpt_en: null,
        published_at: 'not-a-date',
        created_at: 'not-a-date',
        tags: null,
      },
    ])

    expect(xml).not.toContain('Invalid Date')
    expect(xml).not.toContain('<pubDate>')
  })
})
