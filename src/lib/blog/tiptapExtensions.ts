import { mergeAttributes, Node } from '@tiptap/core'
import Image from '@tiptap/extension-image'

export type CalloutVariant = 'note' | 'tip' | 'warning'
export type BlogImageSize = 'sm' | 'md' | 'full'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      toggleCallout: (variant?: CalloutVariant) => ReturnType
      setCalloutVariant: (variant: CalloutVariant) => ReturnType
    }
    accordion: {
      insertAccordion: (summary?: string) => ReturnType
    }
    youtubeEmbed: {
      setYouTubeEmbed: (url: string) => ReturnType
    }
    footnote: {
      insertFootnote: (note: string) => ReturnType
      updateFootnote: (note: string) => ReturnType
    }
  }
}

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  // Direct 11-char video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed
  }

  try {
    const url = new URL(
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://${trimmed}`
    )
    const host = url.hostname.replace(/^www\./, '').toLowerCase()

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0]
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const v = url.searchParams.get('v')
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v

      const parts = url.pathname.split('/').filter(Boolean)
      if (
        (parts[0] === 'embed' ||
          parts[0] === 'shorts' ||
          parts[0] === 'live') &&
        parts[1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1]
      }
    }
  } catch {
    return null
  }

  return null
}

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      variant: {
        default: 'note' as CalloutVariant,
        parseHTML: (element) => {
          const val = element.getAttribute('data-callout')
          if (val === 'tip' || val === 'warning' || val === 'note') return val
          return 'note'
        },
        renderHTML: (attributes) => ({
          'data-callout': attributes.variant,
        }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    const variant = (HTMLAttributes['data-callout'] as CalloutVariant) || 'note'
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        class: `blog-callout blog-callout-${variant}`,
      }),
      0,
    ]
  },

  addCommands() {
    return {
      toggleCallout:
        (variant: CalloutVariant = 'note') =>
        ({ commands, editor }) => {
          if (editor.isActive('callout')) {
            const current = editor.getAttributes('callout').variant
            if (current === variant) {
              return commands.lift(this.name)
            }
            return commands.updateAttributes(this.name, { variant })
          }
          return commands.wrapIn(this.name, { variant })
        },
      setCalloutVariant:
        (variant: CalloutVariant) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { variant }),
    }
  },
})

export const AccordionSummary = Node.create({
  name: 'accordionSummary',
  content: 'inline*',
  defining: true,

  parseHTML() {
    return [{ tag: 'summary' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['summary', mergeAttributes(HTMLAttributes), 0]
  },
})

export const AccordionContent = Node.create({
  name: 'accordionContent',
  content: 'block+',
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-accordion-content]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-accordion-content': '',
        class: 'blog-details-body',
      }),
      0,
    ]
  },
})

export const Accordion = Node.create({
  name: 'accordion',
  group: 'block',
  content: 'accordionSummary accordionContent',
  defining: true,

  parseHTML() {
    return [{ tag: 'details.blog-details' }, { tag: 'details' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'details',
      mergeAttributes(HTMLAttributes, {
        class: 'blog-details',
        open: 'open',
      }),
      0,
    ]
  },

  addCommands() {
    return {
      insertAccordion:
        (summary = 'Click to expand') =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            content: [
              {
                type: 'accordionSummary',
                content: [{ type: 'text', text: summary }],
              },
              {
                type: 'accordionContent',
                content: [{ type: 'paragraph' }],
              },
            ],
          }),
    }
  },
})

export const YouTubeEmbed = Node.create({
  name: 'youtubeEmbed',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      videoId: {
        default: null as string | null,
        parseHTML: (element) => {
          const direct = element.getAttribute('data-youtube-embed')
          if (direct && /^[a-zA-Z0-9_-]{11}$/.test(direct)) return direct
          const iframeSrc = element.querySelector('iframe')?.getAttribute('src')
          return iframeSrc ? extractYouTubeId(iframeSrc) : null
        },
        renderHTML: (attributes) =>
          attributes.videoId
            ? { 'data-youtube-embed': attributes.videoId }
            : {},
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-youtube-embed]' }]
  },

  renderHTML({ HTMLAttributes }) {
    const videoId = HTMLAttributes['data-youtube-embed'] as string | undefined
    if (!videoId) return ['div', { class: 'blog-youtube' }]
    return [
      'div',
      mergeAttributes(HTMLAttributes, { class: 'blog-youtube' }),
      [
        'iframe',
        {
          src: `https://www.youtube-nocookie.com/embed/${videoId}`,
          title: 'YouTube video',
          frameborder: '0',
          allow:
            'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
          allowfullscreen: 'true',
          loading: 'lazy',
        },
      ],
    ]
  },

  addCommands() {
    return {
      setYouTubeEmbed:
        (url: string) =>
        ({ commands }) => {
          const videoId = extractYouTubeId(url)
          if (!videoId) return false
          return commands.insertContent({
            type: this.name,
            attrs: { videoId },
          })
        },
    }
  },
})

export const Footnote = Node.create({
  name: 'footnote',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      note: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-footnote') ?? '',
        renderHTML: (attributes) => ({
          'data-footnote': attributes.note ?? '',
        }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'sup[data-footnote]' }]
  },

  renderHTML({ HTMLAttributes }) {
    const note = (HTMLAttributes['data-footnote'] as string) ?? ''
    return [
      'sup',
      mergeAttributes(HTMLAttributes, {
        class: 'blog-footnote-ref',
        title: note,
      }),
      '[fn]',
    ]
  },

  addCommands() {
    return {
      insertFootnote:
        (note: string) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: { note: note.trim() },
          }),
      updateFootnote:
        (note: string) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { note: note.trim() }),
    }
  },
})

export const BlogImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      size: {
        default: 'full' as BlogImageSize,
        parseHTML: (element) => {
          const raw =
            element.getAttribute('data-size') ??
            element.closest('figure')?.getAttribute('data-size')
          if (raw === 'sm' || raw === 'md' || raw === 'full') return raw
          return 'full'
        },
        renderHTML: (attributes) => ({
          'data-size': attributes.size || 'full',
        }),
      },
      caption: {
        default: null as string | null,
        parseHTML: (element) => {
          const direct = element.getAttribute('data-caption')
          if (direct) return direct
          const figcap = element
            .closest('figure')
            ?.querySelector('figcaption')
            ?.textContent?.trim()
          return figcap || null
        },
        renderHTML: (attributes) =>
          attributes.caption ? { 'data-caption': attributes.caption } : {},
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-blog-figure]',
        getAttrs: (node) => {
          if (typeof node === 'string') return false
          const img = node.querySelector('img')
          if (!img) return false
          const rawSize =
            node.getAttribute('data-size') ?? img.getAttribute('data-size')
          const size: BlogImageSize =
            rawSize === 'sm' || rawSize === 'md' || rawSize === 'full'
              ? rawSize
              : 'full'
          const caption =
            node.querySelector('figcaption')?.textContent?.trim() || null
          return {
            src: img.getAttribute('src'),
            alt: img.getAttribute('alt'),
            title: img.getAttribute('title'),
            size,
            caption,
          }
        },
      },
      {
        tag: 'img[src]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const {
      'data-size': dataSize,
      'data-caption': dataCaption,
      ...imgAttrs
    } = HTMLAttributes as Record<string, string | undefined>
    const size = dataSize || 'full'

    if (dataCaption) {
      return [
        'figure',
        { 'data-blog-figure': '', 'data-size': size, class: 'blog-figure' },
        [
          'img',
          mergeAttributes(this.options.HTMLAttributes, imgAttrs, {
            'data-size': size,
          }),
        ],
        ['figcaption', {}, dataCaption],
      ]
    }

    return [
      'img',
      mergeAttributes(this.options.HTMLAttributes, imgAttrs, {
        'data-size': size,
      }),
    ]
  },
})
