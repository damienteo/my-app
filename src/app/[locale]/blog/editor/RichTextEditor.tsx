'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import StarterKit from '@tiptap/starter-kit'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import Highlight from '@tiptap/extension-highlight'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { TableKit } from '@tiptap/extension-table'
import TaskItem from '@tiptap/extension-task-item'
import TaskList from '@tiptap/extension-task-list'
import TextAlign from '@tiptap/extension-text-align'
import { common, createLowlight } from 'lowlight'

import { parsePastedTableToHtml } from '@/src/lib/blog/tablePaste'
import {
  Accordion,
  AccordionContent,
  AccordionSummary,
  BlogImage,
  Callout,
  extractYouTubeId,
  Footnote,
  YouTubeEmbed,
  type BlogImageSize,
  type CalloutVariant,
} from '@/src/lib/blog/tiptapExtensions'
import { focusRing } from '../../components/common/classes'

const lowlight = createLowlight(common)

const CODE_LANGUAGES: ReadonlyArray<{ value: string; label: string }> = [
  { value: '', label: 'Plain text' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash' },
  { value: 'json', label: 'JSON' },
  { value: 'xml', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'yaml', label: 'YAML' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'markdown', label: 'Markdown' },
]

interface SlashCommandItem {
  id: string
  command: string
  label: string
  description: string
}

const SLASH_COMMANDS: readonly SlashCommandItem[] = [
  {
    id: 'h2',
    command: '/h2',
    label: 'Heading 2',
    description: 'Section heading (added to Table of Contents)',
  },
  {
    id: 'h3',
    command: '/h3',
    label: 'Heading 3',
    description: 'Sub-section heading',
  },
  {
    id: 'table',
    command: '/table',
    label: 'Table',
    description: 'Insert a 3×3 table with header row',
  },
  {
    id: 'callout',
    command: '/callout',
    label: 'Callout Box',
    description: 'Highlighted Note / Tip / Warning box',
  },
  {
    id: 'accordion',
    command: '/details',
    label: 'Collapsible Accordion',
    description: 'Expandable "Show more" <details> block',
  },
  {
    id: 'tasks',
    command: '/tasks',
    label: 'Task Checklist',
    description: 'Interactive checklist items',
  },
  {
    id: 'code',
    command: '/code',
    label: 'Code Block',
    description: 'Syntax-highlighted code block',
  },
  {
    id: 'quote',
    command: '/quote',
    label: 'Blockquote',
    description: 'Styled quotation block',
  },
  {
    id: 'youtube',
    command: '/youtube',
    label: 'YouTube Embed',
    description: 'Embed a privacy-enhanced YouTube video',
  },
  {
    id: 'footnote',
    command: '/footnote',
    label: 'Footnote',
    description: 'Insert numbered inline reference note',
  },
  {
    id: 'divider',
    command: '/divider',
    label: 'Horizontal Divider',
    description: 'Insert a visual section divider',
  },
]

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  onUploadImage: (file: File) => Promise<string | null>
  insertImageLabel: string
  uploadingLabel: string
  placeholder?: string
  lang?: 'en' | 'ja'
}

const toolbarBtn = `rounded-md px-2 py-1 text-xs font-medium transition disabled:opacity-40 ${focusRing}`
const toolbarDivider = 'mx-0.5 h-4 w-px bg-raised'
const subBarClass =
  'flex flex-wrap items-center gap-1.5 border-b border-raised bg-canvas/80 px-2.5 py-1.5 text-xs'

function computeTextStats(text: string): {
  words: number
  chars: number
  minutes: number
} {
  const trimmed = text.trim()
  if (!trimmed) return { words: 0, chars: 0, minutes: 1 }
  const cjkChars = (trimmed.match(/[\u3040-\u30ff\u3400-\u9fff]/g) ?? []).length
  const nonCjkWords = trimmed
    .replace(/[\u3040-\u30ff\u3400-\u9fff]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length
  const words = nonCjkWords + Math.round(cjkChars / 2)
  const minutes = Math.max(1, Math.ceil(words / 200))
  return { words, chars: trimmed.length, minutes }
}

const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  onUploadImage,
  insertImageLabel,
  uploadingLabel,
  placeholder = 'Write your post... (type / for commands)',
  lang = 'en',
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)
  const youtubeInputRef = useRef<HTMLInputElement>(null)
  const footnoteInputRef = useRef<HTMLInputElement>(null)
  const lastEmittedHtmlRef = useRef<string>(value)
  const uploadHandlerRef = useRef(onUploadImage)

  const [uploading, setUploading] = useState(false)
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [youtubePopoverOpen, setYoutubePopoverOpen] = useState(false)
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [youtubeError, setYoutubeError] = useState<string | null>(null)
  const [footnotePopoverOpen, setFootnotePopoverOpen] = useState(false)
  const [footnoteDraft, setFootnoteDraft] = useState('')
  const [captionDraft, setCaptionDraft] = useState('')
  const [selectionTick, setSelectionTick] = useState(0)

  // Slash command state
  const [slashState, setSlashState] = useState<{
    query: string
    from: number
    to: number
  } | null>(null)
  const [slashIndex, setSlashIndex] = useState(0)
  const slashStateRef = useRef(slashState)
  const slashIndexRef = useRef(slashIndex)

  useEffect(() => {
    uploadHandlerRef.current = onUploadImage
  }, [onUploadImage])

  const filteredSlashCommands = useMemo(() => {
    if (!slashState) return []
    const q = slashState.query.toLowerCase()
    return SLASH_COMMANDS.filter(
      (item) =>
        item.command.slice(1).includes(q) ||
        item.label.toLowerCase().includes(q)
    )
  }, [slashState])

  const filteredSlashRef = useRef(filteredSlashCommands)
  useEffect(() => {
    slashStateRef.current = slashState
    slashIndexRef.current = slashIndex
    filteredSlashRef.current = filteredSlashCommands
  }, [slashState, slashIndex, filteredSlashCommands])

  const executeSlashCommandRef = useRef<(item: SlashCommandItem) => void>(
    () => {}
  )

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        codeBlock: false,
      }),
      CodeBlockLowlight.configure({ lowlight }),
      Highlight,
      Subscript,
      Superscript,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      BlogImage.configure({ inline: false }),
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder }),
      TableKit.configure({
        table: { resizable: true },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Callout,
      Accordion,
      AccordionSummary,
      AccordionContent,
      YouTubeEmbed,
      Footnote,
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          'blog-prose min-h-[340px] p-4 text-sm leading-relaxed text-ink focus:outline-none',
        spellcheck: 'true',
        lang,
      },
      handleKeyDown: (_view, event) => {
        const activeSlash = slashStateRef.current
        const items = filteredSlashRef.current
        if (!activeSlash || items.length === 0) return false

        if (event.key === 'ArrowDown') {
          event.preventDefault()
          setSlashIndex((i) => (i + 1) % items.length)
          return true
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          setSlashIndex((i) => (i - 1 + items.length) % items.length)
          return true
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          const chosen = items[slashIndexRef.current] ?? items[0]
          if (chosen) executeSlashCommandRef.current(chosen)
          return true
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          setSlashState(null)
          return true
        }
        return false
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
          f.type.startsWith('image/')
        )
        if (files.length > 0) {
          event.preventDefault()
          void insertImageFiles(files)
          return true
        }

        const htmlClip = event.clipboardData?.getData('text/html') ?? ''
        const plainClip = event.clipboardData?.getData('text/plain') ?? ''
        if (plainClip && !/<table[\s>]/i.test(htmlClip)) {
          const tableHtml = parsePastedTableToHtml(plainClip)
          if (tableHtml && editorRef.current) {
            event.preventDefault()
            editorRef.current.chain().focus().insertContent(tableHtml).run()
            return true
          }
        }

        return false
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
          f.type.startsWith('image/')
        )
        if (files.length === 0) return false
        event.preventDefault()
        void insertImageFiles(files)
        return true
      },
    },
    onUpdate: ({ editor: current }) => {
      const html = current.getHTML()
      lastEmittedHtmlRef.current = html
      onChange(html)
      setSelectionTick((n) => n + 1)
      detectSlashQuery(current)
    },
    onSelectionUpdate: ({ editor: current }) => {
      setSelectionTick((n) => n + 1)
      detectSlashQuery(current)
      if (current.isActive('image')) {
        const cap = (current.getAttributes('image').caption as string) ?? ''
        setCaptionDraft(cap)
      }
      if (current.isActive('footnote')) {
        const note = (current.getAttributes('footnote').note as string) ?? ''
        setFootnoteDraft(note)
      }
    },
  })

  const detectSlashQuery = (current: NonNullable<typeof editor>) => {
    const { selection } = current.state
    if (!selection.empty || current.isActive('codeBlock')) {
      setSlashState(null)
      return
    }
    const { $from } = selection
    const textBefore = $from.parent.textBetween(
      0,
      $from.parentOffset,
      undefined,
      '\ufffc'
    )
    const match = /(?:^|\s)\/([a-z0-9]*)$/i.exec(textBefore)
    if (!match) {
      setSlashState(null)
      return
    }
    const query = match[1]
    const to = selection.from
    const from = to - query.length - 1
    setSlashState({ query, from, to })
    setSlashIndex(0)
  }

  const editorRef = useRef(editor)
  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  const executeSlashCommand = (item: SlashCommandItem) => {
    const current = editorRef.current
    const activeSlash = slashStateRef.current
    if (!current || !activeSlash) return

    current
      .chain()
      .focus()
      .deleteRange({ from: activeSlash.from, to: activeSlash.to })
      .run()
    setSlashState(null)

    switch (item.id) {
      case 'h2':
        current.chain().focus().toggleHeading({ level: 2 }).run()
        break
      case 'h3':
        current.chain().focus().toggleHeading({ level: 3 }).run()
        break
      case 'table':
        current
          .chain()
          .focus()
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run()
        break
      case 'callout':
        current.chain().focus().toggleCallout('note').run()
        break
      case 'accordion':
        current.chain().focus().insertAccordion('Click to expand').run()
        break
      case 'tasks':
        current.chain().focus().toggleTaskList().run()
        break
      case 'code':
        current.chain().focus().toggleCodeBlock().run()
        break
      case 'quote':
        current.chain().focus().toggleBlockquote().run()
        break
      case 'youtube':
        setYoutubeUrl('')
        setYoutubeError(null)
        setYoutubePopoverOpen(true)
        break
      case 'footnote':
        setFootnoteDraft('')
        setFootnotePopoverOpen(true)
        break
      case 'divider':
        current.chain().focus().setHorizontalRule().run()
        break
    }
  }

  useEffect(() => {
    executeSlashCommandRef.current = executeSlashCommand
  })

  const insertImageFiles = async (files: File[]) => {
    const current = editorRef.current
    if (!current || files.length === 0) return
    setUploading(true)
    try {
      const uploaded: Array<{ src: string; alt: string }> = []
      for (const file of files) {
        const url = await uploadHandlerRef.current(file)
        if (url) {
          uploaded.push({ src: url, alt: file.name })
        }
      }
      if (uploaded.length > 0) {
        current
          .chain()
          .focus()
          .insertContent(
            uploaded.flatMap((img) => [
              { type: 'image', attrs: { src: img.src, alt: img.alt } },
              { type: 'paragraph' },
            ])
          )
          .run()
      }
    } finally {
      setUploading(false)
    }
  }

  useEffect(() => {
    if (!editor || value === lastEmittedHtmlRef.current) return
    if (editor.getHTML() !== value) {
      lastEmittedHtmlRef.current = value
      editor.commands.setContent(value || '', { emitUpdate: false })
    }
  }, [editor, value])

  useEffect(() => {
    if (linkPopoverOpen) {
      linkInputRef.current?.focus()
      linkInputRef.current?.select()
    }
  }, [linkPopoverOpen])

  useEffect(() => {
    if (youtubePopoverOpen) {
      youtubeInputRef.current?.focus()
    }
  }, [youtubePopoverOpen])

  useEffect(() => {
    if (footnotePopoverOpen) {
      footnoteInputRef.current?.focus()
    }
  }, [footnotePopoverOpen])

  const stats = useMemo(() => {
    if (!editor) return { words: 0, chars: 0, minutes: 1 }
    void selectionTick
    return computeTextStats(editor.getText())
  }, [editor, selectionTick])

  if (!editor) {
    return (
      <div className="min-h-[360px] rounded-xl border border-raised bg-canvas p-4 text-xs text-muted">
        ...
      </div>
    )
  }

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return
    await insertImageFiles(files)
  }

  const openLinkPopover = () => {
    const prev = (editor.getAttributes('link').href as string | undefined) ?? ''
    setLinkUrl(prev || 'https://')
    setLinkPopoverOpen(true)
  }

  const applyLink = () => {
    const trimmed = linkUrl.trim()
    if (!trimmed || trimmed === 'https://') {
      editor.chain().focus().unsetLink().run()
    } else {
      editor.chain().focus().setLink({ href: trimmed }).run()
    }
    setLinkPopoverOpen(false)
  }

  const removeLink = () => {
    editor.chain().focus().unsetLink().run()
    setLinkPopoverOpen(false)
  }

  const applyYouTube = () => {
    const id = extractYouTubeId(youtubeUrl)
    if (!id) {
      setYoutubeError(
        'Enter a valid YouTube URL (youtube.com/watch?v=... or youtu.be/...)'
      )
      return
    }
    editor.chain().focus().setYouTubeEmbed(youtubeUrl).run()
    setYoutubeUrl('')
    setYoutubeError(null)
    setYoutubePopoverOpen(false)
  }

  const applyFootnote = () => {
    const trimmed = footnoteDraft.trim()
    if (!trimmed) {
      setFootnotePopoverOpen(false)
      return
    }
    if (editor.isActive('footnote')) {
      editor.chain().focus().updateFootnote(trimmed).run()
    } else {
      editor.chain().focus().insertFootnote(trimmed).run()
    }
    setFootnoteDraft('')
    setFootnotePopoverOpen(false)
  }

  const setImageSize = (size: BlogImageSize) => {
    editor.chain().focus().updateAttributes('image', { size }).run()
  }

  const applyImageCaption = () => {
    const trimmed = captionDraft.trim()
    editor
      .chain()
      .focus()
      .updateAttributes('image', { caption: trimmed || null })
      .run()
  }

  const btnStyle = (active: boolean) =>
    `${toolbarBtn} ${
      active ? 'bg-accent text-white' : 'bg-raised/70 text-muted hover:text-ink'
    }`

  const inTable = editor.isActive('table')
  const inCallout = editor.isActive('callout')
  const inCodeBlock = editor.isActive('codeBlock')
  const inImage = editor.isActive('image')
  const inFootnote = editor.isActive('footnote')
  const activeCalloutVariant = (editor.getAttributes('callout').variant ??
    'note') as CalloutVariant
  const activeCodeLang =
    (editor.getAttributes('codeBlock').language as string | undefined) ?? ''
  const activeImageSize = (editor.getAttributes('image').size ??
    'full') as BlogImageSize

  return (
    <div className="overflow-hidden rounded-xl border border-raised bg-canvas">
      {/* Main Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-raised bg-surface/60 p-2">
        <button
          type="button"
          title="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnStyle(editor.isActive('bold'))}
        >
          B
        </button>
        <button
          type="button"
          title="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnStyle(editor.isActive('italic'))}
        >
          <span className="italic">I</span>
        </button>
        <button
          type="button"
          title="Underline"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={btnStyle(editor.isActive('underline'))}
        >
          <span className="underline">U</span>
        </button>
        <button
          type="button"
          title="Strikethrough"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={btnStyle(editor.isActive('strike'))}
        >
          <span className="line-through">S</span>
        </button>
        <button
          type="button"
          title="Inline code"
          onClick={() => editor.chain().focus().toggleCode().run()}
          className={btnStyle(editor.isActive('code'))}
        >
          {'</>'}
        </button>
        <button
          type="button"
          title="Highlight"
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          className={btnStyle(editor.isActive('highlight'))}
        >
          Mark
        </button>
        <button
          type="button"
          title="Subscript"
          onClick={() => editor.chain().focus().toggleSubscript().run()}
          className={btnStyle(editor.isActive('subscript'))}
        >
          X<sub>2</sub>
        </button>
        <button
          type="button"
          title="Superscript"
          onClick={() => editor.chain().focus().toggleSuperscript().run()}
          className={btnStyle(editor.isActive('superscript'))}
        >
          X<sup>2</sup>
        </button>

        <span aria-hidden="true" className={toolbarDivider} />

        <button
          type="button"
          title="Heading 2"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          className={btnStyle(editor.isActive('heading', { level: 2 }))}
        >
          H2
        </button>
        <button
          type="button"
          title="Heading 3"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
          className={btnStyle(editor.isActive('heading', { level: 3 }))}
        >
          H3
        </button>
        <button
          type="button"
          title="Bullet list"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btnStyle(editor.isActive('bulletList'))}
        >
          • List
        </button>
        <button
          type="button"
          title="Numbered list"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btnStyle(editor.isActive('orderedList'))}
        >
          1. List
        </button>
        <button
          type="button"
          title="Task checklist"
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          className={btnStyle(editor.isActive('taskList'))}
        >
          ☑ Tasks
        </button>
        <button
          type="button"
          title="Blockquote"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btnStyle(editor.isActive('blockquote'))}
        >
          Quote
        </button>
        <button
          type="button"
          title="Callout box (Note / Tip / Warning)"
          onClick={() => editor.chain().focus().toggleCallout('note').run()}
          className={btnStyle(inCallout)}
        >
          Callout
        </button>
        <button
          type="button"
          title="Collapsible accordion (<details>)"
          onClick={() =>
            editor.chain().focus().insertAccordion('Click to expand').run()
          }
          className={btnStyle(editor.isActive('accordion'))}
        >
          Details
        </button>
        <button
          type="button"
          title="Syntax-highlighted code block"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={btnStyle(inCodeBlock)}
        >
          Code
        </button>
        <button
          type="button"
          title="Insert 3×3 table"
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
          className={btnStyle(inTable)}
        >
          Table
        </button>
        <button
          type="button"
          title="Horizontal divider"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          className={btnStyle(false)}
        >
          ―
        </button>

        <span aria-hidden="true" className={toolbarDivider} />

        <button
          type="button"
          title="Align left"
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          className={btnStyle(editor.isActive({ textAlign: 'left' }))}
        >
          Left
        </button>
        <button
          type="button"
          title="Align center"
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          className={btnStyle(editor.isActive({ textAlign: 'center' }))}
        >
          Center
        </button>
        <button
          type="button"
          title="Align right"
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          className={btnStyle(editor.isActive({ textAlign: 'right' }))}
        >
          Right
        </button>
        <button
          type="button"
          title="Justify"
          onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          className={btnStyle(editor.isActive({ textAlign: 'justify' }))}
        >
          Justify
        </button>

        <span aria-hidden="true" className={toolbarDivider} />

        <button
          type="button"
          title="Insert or edit link"
          onClick={openLinkPopover}
          className={btnStyle(editor.isActive('link') || linkPopoverOpen)}
        >
          Link
        </button>
        <button
          type="button"
          title="Insert footnote reference"
          onClick={() => {
            setFootnoteDraft(
              inFootnote
                ? ((editor.getAttributes('footnote').note as string) ?? '')
                : ''
            )
            setFootnotePopoverOpen(true)
          }}
          className={btnStyle(inFootnote || footnotePopoverOpen)}
        >
          Footnote
        </button>
        <button
          type="button"
          title="Embed YouTube video"
          onClick={() => {
            setYoutubeUrl('')
            setYoutubeError(null)
            setYoutubePopoverOpen(true)
          }}
          className={btnStyle(youtubePopoverOpen)}
        >
          YouTube
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            void handleImagePick(e)
          }}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className={`${toolbarBtn} bg-raised text-ink hover:ring-1 hover:ring-accent`}
        >
          {uploading ? uploadingLabel : insertImageLabel}
        </button>

        <span aria-hidden="true" className={toolbarDivider} />

        <button
          type="button"
          title="Undo"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
          className={btnStyle(false)}
        >
          ↶
        </button>
        <button
          type="button"
          title="Redo"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
          className={btnStyle(false)}
        >
          ↷
        </button>
      </div>

      {/* Contextual: Slash Commands Palette */}
      {slashState && filteredSlashCommands.length > 0 ? (
        <div className="border-b border-raised bg-surface/95 p-2 text-xs">
          <div className="mb-1 flex items-center justify-between px-1 text-[11px] text-muted">
            <span>
              Slash commands (↑↓ to choose, Enter to insert, Esc to close)
            </span>
            <span className="font-mono">/{slashState.query}</span>
          </div>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {filteredSlashCommands.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  executeSlashCommand(item)
                }}
                className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-left transition ${
                  idx === slashIndex
                    ? 'bg-accent text-white'
                    : 'bg-canvas/70 text-ink hover:bg-raised'
                }`}
              >
                <span className="font-medium">{item.label}</span>
                <span
                  className={`font-mono text-[11px] ${
                    idx === slashIndex ? 'text-white/85' : 'text-muted'
                  }`}
                >
                  {item.command}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Contextual: Inline Link Popover */}
      {linkPopoverOpen ? (
        <div className={subBarClass}>
          <span className="font-medium text-muted">Link URL:</span>
          <input
            ref={linkInputRef}
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyLink()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                setLinkPopoverOpen(false)
              }
            }}
            placeholder="https://example.com"
            className="min-w-[200px] flex-1 rounded-md border border-raised bg-surface px-2.5 py-1 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={applyLink}
            className={`${toolbarBtn} bg-accent text-white`}
          >
            Apply
          </button>
          {editor.isActive('link') ? (
            <button
              type="button"
              onClick={removeLink}
              className={`${toolbarBtn} bg-raised/70 text-down hover:text-ink`}
            >
              Unlink
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setLinkPopoverOpen(false)}
            className={`${toolbarBtn} bg-raised/70 text-muted hover:text-ink`}
          >
            Cancel
          </button>
        </div>
      ) : null}

      {/* Contextual: YouTube Embed Popover */}
      {youtubePopoverOpen ? (
        <div className={subBarClass}>
          <span className="font-medium text-muted">YouTube URL:</span>
          <input
            ref={youtubeInputRef}
            type="url"
            value={youtubeUrl}
            onChange={(e) => {
              setYoutubeUrl(e.target.value)
              setYoutubeError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyYouTube()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                setYoutubePopoverOpen(false)
              }
            }}
            placeholder="https://www.youtube.com/watch?v=..."
            className="min-w-[200px] flex-1 rounded-md border border-raised bg-surface px-2.5 py-1 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={applyYouTube}
            className={`${toolbarBtn} bg-accent text-white`}
          >
            Embed
          </button>
          <button
            type="button"
            onClick={() => setYoutubePopoverOpen(false)}
            className={`${toolbarBtn} bg-raised/70 text-muted hover:text-ink`}
          >
            Cancel
          </button>
          {youtubeError ? (
            <span className="w-full text-[11px] text-down">{youtubeError}</span>
          ) : null}
        </div>
      ) : null}

      {/* Contextual: Footnote Popover / Editor */}
      {footnotePopoverOpen || inFootnote ? (
        <div className={subBarClass}>
          <span className="font-medium text-muted">Footnote:</span>
          <input
            ref={footnoteInputRef}
            type="text"
            value={footnoteDraft}
            onChange={(e) => setFootnoteDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyFootnote()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                setFootnotePopoverOpen(false)
              }
            }}
            placeholder="Source URL or side note..."
            className="min-w-[200px] flex-1 rounded-md border border-raised bg-surface px-2.5 py-1 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={applyFootnote}
            className={`${toolbarBtn} bg-accent text-white`}
          >
            {inFootnote ? 'Update' : 'Insert'}
          </button>
          {inFootnote ? (
            <button
              type="button"
              onClick={() => {
                editor.chain().focus().deleteSelection().run()
                setFootnotePopoverOpen(false)
              }}
              className={`${toolbarBtn} bg-raised/70 text-down hover:text-ink`}
            >
              Delete
            </button>
          ) : null}
          {footnotePopoverOpen ? (
            <button
              type="button"
              onClick={() => setFootnotePopoverOpen(false)}
              className={`${toolbarBtn} bg-raised/70 text-muted hover:text-ink`}
            >
              Cancel
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Contextual: Table Controls */}
      {inTable ? (
        <div className={subBarClass}>
          <span className="font-medium text-muted">Table:</span>
          <button
            type="button"
            onClick={() => editor.chain().focus().addRowBefore().run()}
            className={btnStyle(false)}
          >
            +Row ↑
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().addRowAfter().run()}
            className={btnStyle(false)}
          >
            +Row ↓
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteRow().run()}
            className={btnStyle(false)}
          >
            −Row
          </button>
          <span aria-hidden="true" className={toolbarDivider} />
          <button
            type="button"
            onClick={() => editor.chain().focus().addColumnBefore().run()}
            className={btnStyle(false)}
          >
            +Col ←
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            className={btnStyle(false)}
          >
            +Col →
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteColumn().run()}
            className={btnStyle(false)}
          >
            −Col
          </button>
          <span aria-hidden="true" className={toolbarDivider} />
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeaderRow().run()}
            className={btnStyle(false)}
          >
            Header
          </button>
          <button
            type="button"
            disabled={!editor.can().mergeCells()}
            onClick={() => editor.chain().focus().mergeCells().run()}
            className={btnStyle(false)}
          >
            Merge
          </button>
          <button
            type="button"
            disabled={!editor.can().splitCell()}
            onClick={() => editor.chain().focus().splitCell().run()}
            className={btnStyle(false)}
          >
            Split
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteTable().run()}
            className={`${toolbarBtn} bg-raised/70 text-down hover:text-ink`}
          >
            Delete Table
          </button>
        </div>
      ) : null}

      {/* Contextual: Callout Variant */}
      {inCallout ? (
        <div className={subBarClass}>
          <span className="font-medium text-muted">Callout:</span>
          {(['note', 'tip', 'warning'] as const).map((variant) => (
            <button
              key={variant}
              type="button"
              onClick={() =>
                editor.chain().focus().setCalloutVariant(variant).run()
              }
              className={btnStyle(activeCalloutVariant === variant)}
            >
              {variant.charAt(0).toUpperCase() + variant.slice(1)}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().toggleCallout(activeCalloutVariant).run()
            }
            className={`${toolbarBtn} bg-raised/70 text-down hover:text-ink`}
          >
            Remove
          </button>
        </div>
      ) : null}

      {/* Contextual: Code Block Language */}
      {inCodeBlock ? (
        <div className={subBarClass}>
          <label htmlFor="code-block-lang" className="font-medium text-muted">
            Language:
          </label>
          <select
            id="code-block-lang"
            value={activeCodeLang}
            onChange={(e) =>
              editor
                .chain()
                .focus()
                .updateAttributes('codeBlock', {
                  language: e.target.value || null,
                })
                .run()
            }
            className="rounded-md border border-raised bg-surface px-2 py-1 text-xs text-ink focus:border-accent focus:outline-none"
          >
            {CODE_LANGUAGES.map((langOption) => (
              <option
                key={langOption.value || 'plain'}
                value={langOption.value}
              >
                {langOption.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Contextual: Image Size & Caption */}
      {inImage ? (
        <div className={subBarClass}>
          <span className="font-medium text-muted">Image:</span>
          {(
            [
              { id: 'sm', label: 'Small' },
              { id: 'md', label: 'Medium' },
              { id: 'full', label: 'Full' },
            ] as const
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setImageSize(preset.id)}
              className={btnStyle(activeImageSize === preset.id)}
            >
              {preset.label}
            </button>
          ))}
          <span aria-hidden="true" className={toolbarDivider} />
          <input
            type="text"
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyImageCaption()
              }
            }}
            placeholder="Optional image caption..."
            className="min-w-[160px] flex-1 rounded-md border border-raised bg-surface px-2.5 py-1 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={applyImageCaption}
            className={`${toolbarBtn} bg-accent text-white`}
          >
            Set Caption
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteSelection().run()}
            className={`${toolbarBtn} bg-raised/70 text-down hover:text-ink`}
          >
            Delete
          </button>
        </div>
      ) : null}

      {/* Floating Selection Bubble Menu */}
      <BubbleMenu
        editor={editor}
        shouldShow={({ editor: current, state }) => {
          if (state.selection.empty) return false
          if (current.isActive('codeBlock') || current.isActive('image')) {
            return false
          }
          return true
        }}
        className="flex items-center gap-1 rounded-lg border border-raised bg-surface/95 p-1 shadow-xl backdrop-blur"
      >
        <button
          type="button"
          title="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnStyle(editor.isActive('bold'))}
        >
          B
        </button>
        <button
          type="button"
          title="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnStyle(editor.isActive('italic'))}
        >
          <span className="italic">I</span>
        </button>
        <button
          type="button"
          title="Underline"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={btnStyle(editor.isActive('underline'))}
        >
          <span className="underline">U</span>
        </button>
        <button
          type="button"
          title="Inline code"
          onClick={() => editor.chain().focus().toggleCode().run()}
          className={btnStyle(editor.isActive('code'))}
        >
          {'</>'}
        </button>
        <button
          type="button"
          title="Highlight"
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          className={btnStyle(editor.isActive('highlight'))}
        >
          Mark
        </button>
        <button
          type="button"
          title="Link"
          onClick={openLinkPopover}
          className={btnStyle(editor.isActive('link'))}
        >
          Link
        </button>
      </BubbleMenu>

      <EditorContent editor={editor} />

      {/* Live Stats Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-raised bg-surface/40 px-3 py-1.5 text-[11px] text-muted">
        <span>
          {stats.words.toLocaleString()} words · {stats.chars.toLocaleString()}{' '}
          chars · ~{stats.minutes} min read
        </span>
        <span className="hidden sm:inline">
          Type / for commands · Paste Markdown/ASCII tables or images
        </span>
      </div>
    </div>
  )
}

export default RichTextEditor
