import sanitizeHtml from 'sanitize-html'

const YOUTUBE_EMBED_SRC_RE =
  /^https:\/\/www\.youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]{11})$/

export function sanitizeBlogHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'h1',
      'h2',
      'h3',
      'h4',
      'p',
      'br',
      'strong',
      'em',
      'u',
      's',
      'mark',
      'sub',
      'sup',
      'blockquote',
      'pre',
      'code',
      'ul',
      'ol',
      'li',
      'a',
      'img',
      'figure',
      'figcaption',
      'hr',
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'colgroup',
      'col',
      'div',
      'span',
      'label',
      'input',
      'details',
      'summary',
      'iframe',
      'section',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel', 'id', 'class'],
      img: [
        'src',
        'alt',
        'title',
        'width',
        'height',
        'loading',
        'decoding',
        'data-size',
        'data-caption',
      ],
      figure: ['data-blog-figure', 'data-size', 'class'],
      p: ['style'],
      h1: ['style', 'id'],
      h2: ['style', 'id'],
      h3: ['style', 'id'],
      h4: ['style', 'id'],
      th: ['colspan', 'rowspan', 'style'],
      td: ['colspan', 'rowspan', 'style'],
      col: ['style'],
      div: [
        'data-callout',
        'data-accordion-content',
        'data-youtube-embed',
        'class',
      ],
      details: ['class', 'open'],
      sup: ['data-footnote', 'class', 'title', 'id'],
      section: ['class'],
      ul: ['data-type'],
      li: ['data-type', 'data-checked', 'id'],
      input: ['type', 'checked', 'disabled'],
      code: ['class'],
      span: ['class'],
      iframe: [
        'src',
        'title',
        'frameborder',
        'allow',
        'allowfullscreen',
        'loading',
      ],
    },
    allowedClasses: {
      div: [
        'blog-callout',
        'blog-callout-note',
        'blog-callout-tip',
        'blog-callout-warning',
        'blog-table-wrap',
        'blog-details-body',
        'blog-youtube',
      ],
      details: ['blog-details'],
      figure: ['blog-figure'],
      sup: ['blog-footnote-ref'],
      section: ['blog-footnotes'],
      a: ['blog-footnote-back'],
      code: [/^language-[a-z0-9-]+$/i, 'hljs'],
      span: [/^hljs-[a-z0-9_-]+$/i],
    },
    allowedStyles: {
      '*': {
        'text-align': [/^(left|center|right|justify)$/],
      },
      col: {
        width: [/^\d+(px|%)$/],
        'min-width': [/^\d+(px|%)$/],
      },
      th: {
        'text-align': [/^(left|center|right|justify)$/],
        'min-width': [/^\d+(px|%)$/],
      },
      td: {
        'text-align': [/^(left|center|right|justify)$/],
        'min-width': [/^\d+(px|%)$/],
      },
    },
    allowedSchemes: ['http', 'https'],
    allowProtocolRelative: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', {
        rel: 'noopener noreferrer',
      }),
      img: sanitizeHtml.simpleTransform('img', {
        loading: 'lazy',
        decoding: 'async',
      }),
      details: (_tagName, attribs) => ({
        tagName: 'details',
        attribs: {
          // Strip `open` so accordions start cleanly collapsed on published posts
          ...(attribs.class ? { class: attribs.class } : {}),
        },
      }),
      iframe: (_tagName, attribs): sanitizeHtml.Tag => {
        const src = attribs.src ?? ''
        const match = YOUTUBE_EMBED_SRC_RE.exec(src)
        if (!match) {
          return { tagName: 'span', attribs: {} }
        }
        return {
          tagName: 'iframe',
          attribs: {
            src: `https://www.youtube-nocookie.com/embed/${match[1]}`,
            title: 'YouTube video',
            frameborder: '0',
            allow:
              'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
            allowfullscreen: 'true',
            loading: 'lazy',
          },
        }
      },
      input: (_tagName, attribs) => ({
        tagName: 'input',
        attribs: {
          type: 'checkbox',
          disabled: 'disabled',
          ...(attribs.checked !== undefined ? { checked: 'checked' } : {}),
        },
      }),
    },
  })
}
