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
  }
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
