'use client'

import React, { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import { focusRing } from '../../components/common/classes'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  onUploadImage: (file: File) => Promise<string | null>
  insertImageLabel: string
  uploadingLabel: string
  placeholder?: string
}

const toolbarBtn = `rounded-md px-2.5 py-1 text-xs font-medium transition disabled:opacity-40 ${focusRing}`
const toolbarDivider = 'mx-0.5 h-4 w-px bg-raised'

const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  onUploadImage,
  insertImageLabel,
  uploadingLabel,
  placeholder = 'Write your post...',
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const lastEmittedHtmlRef = useRef<string>(value)
  const uploadHandlerRef = useRef(onUploadImage)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    uploadHandlerRef.current = onUploadImage
  }, [onUploadImage])

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Highlight,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Image.configure({ inline: false }),
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          'min-h-[320px] p-4 text-sm leading-relaxed text-ink focus:outline-none [&_a]:text-accent-text [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_blockquote]:text-muted [&_code]:rounded [&_code]:bg-canvas [&_code]:px-1 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold [&_hr]:my-4 [&_hr]:border-raised [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-lg [&_mark]:rounded [&_mark]:bg-accent/25 [&_mark]:px-1 [&_mark]:text-ink [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_p]:text-justify [&_pre]:my-3 [&_pre]:rounded-lg [&_pre]:bg-canvas [&_pre]:p-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5',
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
          f.type.startsWith('image/')
        )
        if (files.length === 0) return false
        event.preventDefault()
        void insertImageFiles(files)
        return true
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
    },
  })

  const insertImageFiles = async (files: File[]) => {
    if (!editor || files.length === 0) return
    setUploading(true)
    try {
      for (const file of files) {
        const url = await uploadHandlerRef.current(file)
        if (url) {
          editor.chain().focus().setImage({ src: url, alt: file.name }).run()
        }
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

  if (!editor) {
    return (
      <div className="min-h-[360px] rounded-xl border border-raised bg-canvas p-4 text-xs text-muted">
        ...
      </div>
    )
  }

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    await insertImageFiles([file])
  }

  const handleSetLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('URL', prev ?? 'https://')
    if (url === null) return
    if (url === '') {
      editor.chain().focus().unsetLink().run()
      return
    }
    editor.chain().focus().setLink({ href: url }).run()
  }

  const btnStyle = (active: boolean) =>
    `${toolbarBtn} ${
      active ? 'bg-accent text-white' : 'bg-raised/70 text-muted hover:text-ink'
    }`

  return (
    <div className="overflow-hidden rounded-xl border border-raised bg-canvas">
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
          title="Blockquote"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btnStyle(editor.isActive('blockquote'))}
        >
          Quote
        </button>
        <button
          type="button"
          title="Code block"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={btnStyle(editor.isActive('codeBlock'))}
        >
          Code Block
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
          title="Link"
          onClick={handleSetLink}
          className={btnStyle(editor.isActive('link'))}
        >
          Link
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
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

      <EditorContent editor={editor} />
    </div>
  )
}

export default RichTextEditor
