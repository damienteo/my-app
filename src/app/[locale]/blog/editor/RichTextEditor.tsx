'use client'

import React, { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import { focusRing } from '../../components/common/classes'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  onUploadImage: (file: File) => Promise<string | null>
  insertImageLabel: string
  uploadingLabel: string
  placeholder?: string
}

const toolbarBtn = `rounded-md px-2.5 py-1 text-xs font-medium transition ${focusRing}`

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
  const [uploading, setUploading] = useState(false)

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Image.configure({ inline: false }),
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          'min-h-[320px] p-4 text-sm leading-relaxed text-ink focus:outline-none [&_a]:text-accent-text [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_blockquote]:text-muted [&_code]:rounded [&_code]:bg-canvas [&_code]:px-1 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_pre]:my-3 [&_pre]:rounded-lg [&_pre]:bg-canvas [&_pre]:p-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5',
      },
    },
    onUpdate: ({ editor: current }) => {
      const html = current.getHTML()
      lastEmittedHtmlRef.current = html
      onChange(html)
    },
  })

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

    setUploading(true)
    try {
      const url = await onUploadImage(file)
      if (url) {
        editor.chain().focus().setImage({ src: url, alt: file.name }).run()
      }
    } finally {
      setUploading(false)
    }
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
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnStyle(editor.isActive('bold'))}
        >
          B
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnStyle(editor.isActive('italic'))}
        >
          I
        </button>
        <button
          type="button"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          className={btnStyle(editor.isActive('heading', { level: 2 }))}
        >
          H2
        </button>
        <button
          type="button"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
          className={btnStyle(editor.isActive('heading', { level: 3 }))}
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btnStyle(editor.isActive('bulletList'))}
        >
          • List
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btnStyle(editor.isActive('orderedList'))}
        >
          1. List
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btnStyle(editor.isActive('blockquote'))}
        >
          Quote
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={btnStyle(editor.isActive('codeBlock'))}
        >
          Code
        </button>
        <button
          type="button"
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
          className={`${toolbarBtn} bg-raised text-ink hover:ring-1 hover:ring-accent disabled:opacity-50`}
        >
          {uploading ? uploadingLabel : insertImageLabel}
        </button>
      </div>

      <EditorContent editor={editor} />
    </div>
  )
}

export default RichTextEditor
