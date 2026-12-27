'use client'

import React, { useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { useRouter } from '@/src/i18n/navigation'
import { createSupabaseBrowserClient } from '@/src/lib/supabase/client'
import type { BlogPost, BlogStatus } from '@/src/lib/blog/types'
import { sanitizeBlogHtml } from '@/src/lib/blog/sanitize'
import { estimateReadingTime, slugify } from '@/src/lib/blog/utils'
import {
  blueButton,
  focusRing,
  surfaceCard,
} from '../../components/common/classes'

const RichTextEditor = dynamic(() => import('./RichTextEditor'), {
  ssr: false,
  loading: () => (
    <div className="min-h-[320px] animate-pulse rounded-xl border border-raised bg-canvas/60 motion-reduce:animate-none" />
  ),
})

interface BlogEditorClientProps {
  userId: string
  userEmail: string
  initialPosts: BlogPost[]
}

const MAX_IMAGE_WIDTH = 1600
const IMAGE_WEBP_QUALITY = 0.82

/**
 * Resize oversized raster images to MAX_IMAGE_WIDTH and re-encode as WebP
 * client-side before uploading to Supabase Storage.
 */
async function compressImageForUpload(file: File): Promise<File> {
  if (
    !file.type.startsWith('image/') ||
    file.type === 'image/svg+xml' ||
    file.type === 'image/gif'
  ) {
    return file
  }

  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file)
    const scale =
      bitmap.width > MAX_IMAGE_WIDTH ? MAX_IMAGE_WIDTH / bitmap.width : 1
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file

    ctx.drawImage(bitmap, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', IMAGE_WEBP_QUALITY)
    })
    if (!blob || (scale === 1 && blob.size >= file.size)) {
      return file
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image'
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' })
  } catch {
    return file
  } finally {
    bitmap?.close()
  }
}

const inputStyle = `min-h-11 w-full rounded-lg border border-raised bg-canvas px-3 py-2 text-base text-ink sm:min-h-0 sm:text-sm ${focusRing}`

const BlogEditorClient: React.FC<BlogEditorClientProps> = ({
  userId,
  userEmail,
  initialPosts,
}) => {
  const t = useTranslations('BlogPage.editor')
  const router = useRouter()

  const [posts, setPosts] = useState<BlogPost[]>(initialPosts)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [activeLang, setActiveLang] = useState<'en' | 'jp'>('en')
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write')

  const [titleEn, setTitleEn] = useState('')
  const [slug, setSlug] = useState('')
  const [excerptEn, setExcerptEn] = useState('')
  const [contentEn, setContentEn] = useState('<p></p>')

  const [titleJp, setTitleJp] = useState('')
  const [excerptJp, setExcerptJp] = useState('')
  const [contentJp, setContentJp] = useState('<p></p>')

  const [tagsText, setTagsText] = useState('')
  const [coverImageUrl, setCoverImageUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [translating, setTranslating] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const resetForm = () => {
    setEditingId(null)
    setActiveLang('en')
    setTitleEn('')
    setSlug('')
    setExcerptEn('')
    setContentEn('<p></p>')
    setTitleJp('')
    setExcerptJp('')
    setContentJp('<p></p>')
    setTagsText('')
    setCoverImageUrl('')
    setStatusMessage(null)
    setErrorMessage(null)
  }

  const loadPost = (post: BlogPost) => {
    setEditingId(post.id)
    setTitleEn(post.title_en)
    setSlug(post.slug)
    setExcerptEn(post.excerpt_en ?? '')
    setContentEn(post.content_en)
    setTitleJp(post.title_jp ?? '')
    setExcerptJp(post.excerpt_jp ?? '')
    setContentJp(post.content_jp ?? '<p></p>')
    setTagsText((post.tags ?? []).join(', '))
    setCoverImageUrl(post.cover_image_url ?? '')
    setStatusMessage(null)
    setErrorMessage(null)
  }

  const uploadImage = async (file: File): Promise<string | null> => {
    setErrorMessage(null)
    try {
      const processedFile = await compressImageForUpload(file)
      const formData = new FormData()
      formData.append('file', processedFile)

      const res = await fetch('/api/blog/upload', {
        method: 'POST',
        body: formData,
      })
      const data = (await res.json().catch(() => null)) as {
        url?: string
        error?: string
      } | null

      if (!res.ok || !data?.url) {
        setErrorMessage(data?.error ?? 'Upload failed')
        return null
      }

      return data.url
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Upload failed')
      return null
    }
  }

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setUploadingCover(true)
    try {
      const url = await uploadImage(file)
      if (url) setCoverImageUrl(url)
    } finally {
      setUploadingCover(false)
    }
  }

  const handleTranslate = async () => {
    setErrorMessage(null)
    setStatusMessage(null)
    setTranslating(true)
    try {
      const res = await fetch('/api/blog/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: titleEn,
          excerpt: excerptEn,
          content: contentEn,
        }),
      })
      const body = (await res.json()) as {
        title_jp?: string
        excerpt_jp?: string
        content_jp?: string
        error?: string
      }
      if (!res.ok) {
        setErrorMessage(body.error ?? 'Translation failed')
        return
      }
      setTitleJp(body.title_jp ?? '')
      setExcerptJp(body.excerpt_jp ?? '')
      setContentJp(body.content_jp || '<p></p>')
      setActiveLang('jp')
      setStatusMessage(t('translated'))
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Translation failed')
    } finally {
      setTranslating(false)
    }
  }

  const handleSave = async (nextStatus: BlogStatus) => {
    setErrorMessage(null)
    setStatusMessage(null)
    setSaving(true)

    try {
      const supabase = createSupabaseBrowserClient()
      const finalSlug = slug.trim() || slugify(titleEn)
      const tags = tagsText
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)

      const existingPost = editingId
        ? posts.find((p) => p.id === editingId)
        : undefined

      const payload = {
        author_id: userId,
        slug: finalSlug,
        status: nextStatus,
        cover_image_url: coverImageUrl.trim() || null,
        tags,
        reading_time_minutes: estimateReadingTime(contentEn),
        title_en: titleEn.trim(),
        excerpt_en: excerptEn.trim() || null,
        content_en: contentEn,
        title_jp: titleJp.trim() || null,
        excerpt_jp: excerptJp.trim() || null,
        content_jp: contentJp.trim() === '<p></p>' ? null : contentJp,
        published_at:
          nextStatus === 'published'
            ? (existingPost?.published_at ?? new Date().toISOString())
            : (existingPost?.published_at ?? null),
      }

      let savedSlug = finalSlug
      const previousSlug = existingPost?.slug

      if (editingId) {
        const { data, error } = await supabase
          .from('blog_posts')
          .update(payload)
          .eq('id', editingId)
          .select('*')
          .single()

        if (error) {
          setErrorMessage(error.message)
          return
        }

        const updated = data as BlogPost
        savedSlug = updated.slug
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      } else {
        const { data, error } = await supabase
          .from('blog_posts')
          .insert(payload)
          .select('*')
          .single()

        if (error) {
          setErrorMessage(error.message)
          return
        }

        const created = data as BlogPost
        savedSlug = created.slug
        setEditingId(created.id)
        setSlug(created.slug)
        setPosts((prev) => [created, ...prev])
      }

      const slugsToRevalidate = [savedSlug, previousSlug].filter(
        (s): s is string => Boolean(s)
      )
      await fetch('/api/blog/revalidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slugs: slugsToRevalidate }),
      }).catch(() => null)

      setStatusMessage(t('saved'))
      router.refresh()
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (post: BlogPost) => {
    setErrorMessage(null)
    const supabase = createSupabaseBrowserClient()
    const { error } = await supabase
      .from('blog_posts')
      .delete()
      .eq('id', post.id)
    if (error) {
      setErrorMessage(error.message)
      return
    }
    const sources = [
      post.cover_image_url,
      post.content_en,
      post.content_jp,
    ].filter(Boolean)
    if (sources.length > 0) {
      await fetch('/api/blog/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sources }),
      }).catch(() => null)
    }
    await fetch('/api/blog/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slugs: [post.slug] }),
    }).catch(() => null)
    setPosts((prev) => prev.filter((p) => p.id !== post.id))
    if (editingId === post.id) {
      resetForm()
    }
    router.refresh()
  }

  const handleSignOut = async () => {
    const supabase = createSupabaseBrowserClient()
    await supabase.auth.signOut()
    router.push('/blog')
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 border-b border-raised pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t('title')}</h1>
          <p className="text-xs text-muted">{userEmail}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetForm}
            className={`rounded-lg bg-surface px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-raised hover:ring-accent ${focusRing}`}
          >
            + {t('newPost')}
          </button>
          <button
            type="button"
            onClick={() => {
              void handleSignOut()
            }}
            className={`rounded-lg bg-surface px-3 py-1.5 text-xs font-medium text-muted ring-1 ring-raised hover:text-ink ${focusRing}`}
          >
            {t('signOut')}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Posts Sidebar */}
        <aside className={`${surfaceCard} h-fit space-y-3 p-4 lg:col-span-4`}>
          <h2 className="text-sm font-semibold text-ink">{t('yourPosts')}</h2>
          {posts.length === 0 ? (
            <p className="text-xs text-muted">{t('noPosts')}</p>
          ) : (
            <ul className="space-y-2">
              {posts.map((post) => (
                <li
                  key={post.id}
                  className={`flex items-center justify-between gap-2 rounded-lg p-2.5 ring-1 transition ${
                    editingId === post.id
                      ? 'bg-raised ring-accent'
                      : 'bg-canvas/50 ring-raised hover:bg-raised/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => loadPost(post)}
                    className={`min-w-0 flex-1 text-left ${focusRing}`}
                  >
                    <p className="truncate text-sm font-medium text-ink">
                      {post.title_en}
                    </p>
                    <span
                      className={`text-[11px] font-medium ${
                        post.status === 'published' ? 'text-up' : 'text-muted'
                      }`}
                    >
                      {post.status === 'published'
                        ? t('published')
                        : t('draft')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void handleDelete(post)
                    }}
                    className={`shrink-0 rounded px-2 py-1 text-xs text-down hover:bg-raised ${focusRing}`}
                  >
                    {t('delete')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Editor Form */}
        <div className={`${surfaceCard} space-y-4 p-5 lg:col-span-8`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg bg-canvas p-1 text-xs ring-1 ring-raised">
                {(['en', 'jp'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setActiveLang(lang)}
                    className={`rounded-md px-3 py-1 font-medium transition ${focusRing} ${
                      activeLang === lang
                        ? 'bg-accent text-white'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {lang === 'en' ? t('tabEn') : t('tabJp')}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg bg-canvas p-1 text-xs ring-1 ring-raised">
                {(['write', 'preview'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setEditorMode(mode)}
                    className={`rounded-md px-3 py-1 font-medium transition ${focusRing} ${
                      editorMode === mode
                        ? 'bg-raised text-ink'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {mode === 'write' ? t('writeTab') : t('previewTab')}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={translating || !titleEn.trim()}
              onClick={() => {
                void handleTranslate()
              }}
              className={`rounded-lg bg-raised px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-gray-600 transition hover:ring-accent disabled:opacity-50 ${focusRing}`}
            >
              {translating ? t('translating') : t('translateBtn')}
            </button>
          </div>

          {editorMode === 'preview' ? (
            <article className="rounded-xl border border-raised bg-canvas/50 p-5 sm:p-6">
              {/^(https?:\/\/|\/)/.test(coverImageUrl.trim()) ? (
                <div className="mb-5 overflow-hidden rounded-xl bg-canvas">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverImageUrl.trim()}
                    alt={activeLang === 'jp' ? titleJp || titleEn : titleEn}
                    className="aspect-[16/9] w-full object-cover"
                  />
                </div>
              ) : null}

              <header className="border-b border-raised pb-4">
                <p className="mb-2 text-xs text-muted">
                  {estimateReadingTime(
                    activeLang === 'jp' ? contentJp || contentEn : contentEn
                  )}{' '}
                  min read
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {(activeLang === 'jp' ? titleJp || titleEn : titleEn) ||
                    t('previewEmptyTitle')}
                </h2>
                {(activeLang === 'jp' ? excerptJp || excerptEn : excerptEn) ? (
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {activeLang === 'jp' ? excerptJp || excerptEn : excerptEn}
                  </p>
                ) : null}
                {tagsText.trim() ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tagsText
                      .split(',')
                      .map((tag) => tag.trim())
                      .filter(Boolean)
                      .map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-raised px-2 py-0.5 text-xs text-muted"
                        >
                          #{tag}
                        </span>
                      ))}
                  </div>
                ) : null}
              </header>

              <div
                className="mt-5 text-base leading-relaxed text-ink [&_a]:text-accent-text [&_a]:underline [&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-4 [&_blockquote]:text-muted [&_blockquote]:italic [&_code]:rounded [&_code]:bg-canvas [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm [&_h1]:mt-8 [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mt-7 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold [&_hr]:my-6 [&_hr]:border-raised [&_img]:my-6 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl [&_li]:my-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4 [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-canvas [&_pre]:p-4 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6"
                dangerouslySetInnerHTML={{
                  __html: sanitizeBlogHtml(
                    activeLang === 'jp' ? contentJp || contentEn : contentEn
                  ),
                }}
              />
            </article>
          ) : activeLang === 'en' ? (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-muted">
                  {t('titleLabel')}
                </label>
                <input
                  type="text"
                  value={titleEn}
                  onChange={(e) => {
                    const nextTitle = e.target.value
                    setTitleEn(nextTitle)
                    if (!editingId) setSlug(slugify(nextTitle))
                  }}
                  className={inputStyle}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-muted">
                    {t('slugLabel')}
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(slugify(e.target.value))}
                    className={`${inputStyle} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">
                    {t('tagsLabel')}
                  </label>
                  <input
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="nextjs, supabase, ai"
                    className={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-muted">
                  {t('excerptLabel')}
                </label>
                <textarea
                  rows={2}
                  value={excerptEn}
                  onChange={(e) => setExcerptEn(e.target.value)}
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-muted">
                  {t('coverLabel')}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={coverImageUrl}
                    onChange={(e) => setCoverImageUrl(e.target.value)}
                    placeholder="https://..."
                    className={`${inputStyle} flex-1`}
                  />
                  <label
                    className={`cursor-pointer rounded-lg bg-raised px-3 py-2 text-xs font-medium text-ink ring-1 ring-gray-600 hover:ring-accent ${focusRing}`}
                  >
                    {uploadingCover ? t('uploading') : t('uploadCover')}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        void handleCoverUpload(e)
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <RichTextEditor
                value={contentEn}
                onChange={setContentEn}
                onUploadImage={uploadImage}
                insertImageLabel={t('uploadInline')}
                uploadingLabel={t('uploading')}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-muted">
                  {t('titleLabel')} (JP)
                </label>
                <input
                  type="text"
                  value={titleJp}
                  onChange={(e) => setTitleJp(e.target.value)}
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-muted">
                  {t('excerptLabel')} (JP)
                </label>
                <textarea
                  rows={2}
                  value={excerptJp}
                  onChange={(e) => setExcerptJp(e.target.value)}
                  className={inputStyle}
                />
              </div>

              <RichTextEditor
                value={contentJp}
                onChange={setContentJp}
                onUploadImage={uploadImage}
                insertImageLabel={t('uploadInline')}
                uploadingLabel={t('uploading')}
              />
            </div>
          )}

          {errorMessage ? (
            <p className="text-xs text-down">{errorMessage}</p>
          ) : null}
          {statusMessage ? (
            <p className="text-xs text-up">{statusMessage}</p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={saving || !titleEn.trim()}
              onClick={() => {
                void handleSave('draft')
              }}
              className={`rounded-full bg-raised px-5 py-2 text-sm font-medium text-ink ring-1 ring-gray-600 transition hover:ring-accent disabled:opacity-50 ${focusRing}`}
            >
              {saving ? t('saving') : t('saveDraft')}
            </button>
            <button
              type="button"
              disabled={saving || !titleEn.trim()}
              onClick={() => {
                void handleSave('published')
              }}
              className={`rounded-full px-6 py-2 text-sm font-medium transition disabled:opacity-50 ${blueButton} ${focusRing}`}
            >
              {saving ? t('saving') : t('publish')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default BlogEditorClient
