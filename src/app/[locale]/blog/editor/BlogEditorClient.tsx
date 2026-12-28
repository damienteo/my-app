'use client'

import React, { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { useRouter } from '@/src/i18n/navigation'
import { createSupabaseBrowserClient } from '@/src/lib/supabase/client'
import type { BlogPost, BlogStatus } from '@/src/lib/blog/types'
import type { ProofreadResponse } from '@/src/app/api/blog/proofread/route'
import { enhancePublishedBlogHtml } from '@/src/lib/blog/render'
import { sanitizeBlogHtml } from '@/src/lib/blog/sanitize'
import {
  estimateReadingTime,
  getPublishWarnings,
  slugify,
  type PublishWarning,
} from '@/src/lib/blog/utils'
import {
  blueButton,
  focusRing,
  surfaceCard,
} from '../../components/common/classes'
import CommentModerationPanel from './CommentModerationPanel'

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
const AUTOSAVE_INTERVAL_MS = 5_000
const BLOG_TAG_OPTIONS = ['tech', 'life', 'travel', 'mountains'] as const

interface LocalDraftSnapshot {
  titleEn: string
  slug: string
  excerptEn: string
  contentEn: string
  titleJp: string
  excerptJp: string
  contentJp: string
  tagsText: string
  coverImageUrl: string
}

interface StoredLocalDraft extends LocalDraftSnapshot {
  savedAt: string
}

function getDraftStorageKey(userId: string, postId: string | null): string {
  return `blog-editor-autosave-v1:${userId}:${postId ?? 'new'}`
}

function serializeSnapshot(s: LocalDraftSnapshot): string {
  return JSON.stringify(s)
}

function hasDraftContent(s: LocalDraftSnapshot): boolean {
  const emptyHtml = (html: string) => !html.trim() || html.trim() === '<p></p>'
  return Boolean(
    s.titleEn.trim() ||
    s.excerptEn.trim() ||
    !emptyHtml(s.contentEn) ||
    s.titleJp.trim() ||
    s.excerptJp.trim() ||
    !emptyHtml(s.contentJp) ||
    s.tagsText.trim() ||
    s.coverImageUrl.trim()
  )
}

function readLocalDraft(key: string): StoredLocalDraft | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredLocalDraft>
    if (
      !parsed ||
      typeof parsed.savedAt !== 'string' ||
      typeof parsed.titleEn !== 'string' ||
      typeof parsed.contentEn !== 'string'
    ) {
      return null
    }
    return {
      titleEn: parsed.titleEn,
      slug: parsed.slug ?? '',
      excerptEn: parsed.excerptEn ?? '',
      contentEn: parsed.contentEn,
      titleJp: parsed.titleJp ?? '',
      excerptJp: parsed.excerptJp ?? '',
      contentJp: parsed.contentJp ?? '<p></p>',
      tagsText: parsed.tagsText ?? '',
      coverImageUrl: parsed.coverImageUrl ?? '',
      savedAt: parsed.savedAt,
    }
  } catch {
    return null
  }
}

function writeLocalDraft(
  key: string,
  snapshot: LocalDraftSnapshot
): string | null {
  if (typeof window === 'undefined') return null
  try {
    const savedAt = new Date().toISOString()
    const payload: StoredLocalDraft = { ...snapshot, savedAt }
    window.localStorage.setItem(key, JSON.stringify(payload))
    return savedAt
  } catch {
    return null
  }
}

function removeLocalDraft(key: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore storage errors
  }
}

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
  const [section, setSection] = useState<'posts' | 'comments'>('posts')
  const [pendingCommentsCount, setPendingCommentsCount] = useState<
    number | null
  >(null)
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
  const selectedTags = tagsText
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter((tag): tag is (typeof BLOG_TAG_OPTIONS)[number] =>
      (BLOG_TAG_OPTIONS as readonly string[]).includes(tag)
    )
  const toggleTag = (tag: (typeof BLOG_TAG_OPTIONS)[number]) => {
    const next = selectedTags.includes(tag)
      ? selectedTags.filter((item) => item !== tag)
      : [...selectedTags, tag]
    setTagsText(next.join(', '))
  }
  const [coverImageUrl, setCoverImageUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [translating, setTranslating] = useState(false)
  const [generatingMeta, setGeneratingMeta] = useState(false)
  const [proofreading, setProofreading] = useState(false)
  const [proofreadResult, setProofreadResult] = useState<{
    lang: 'en' | 'jp'
    data: ProofreadResponse
  } | null>(null)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [publishWarnings, setPublishWarnings] = useState<PublishWarning[]>([])
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<string | null>(null)
  const [pendingRestore, setPendingRestore] = useState<StoredLocalDraft | null>(
    null
  )

  const currentSnapshot: LocalDraftSnapshot = {
    titleEn,
    slug,
    excerptEn,
    contentEn,
    titleJp,
    excerptJp,
    contentJp,
    tagsText,
    coverImageUrl,
  }
  const currentSnapshotRef = useRef<LocalDraftSnapshot>(currentSnapshot)
  useEffect(() => {
    currentSnapshotRef.current = currentSnapshot
  })

  const emptyBaseline: LocalDraftSnapshot = {
    titleEn: '',
    slug: '',
    excerptEn: '',
    contentEn: '<p></p>',
    titleJp: '',
    excerptJp: '',
    contentJp: '<p></p>',
    tagsText: '',
    coverImageUrl: '',
  }
  const baselineSerializedRef = useRef<string>(serializeSnapshot(emptyBaseline))
  const lastAutoSavedSerializedRef = useRef<string | null>(null)

  const findPendingDraft = (
    postId: string | null,
    baselineSerialized: string
  ): StoredLocalDraft | null => {
    const stored = readLocalDraft(getDraftStorageKey(userId, postId))
    if (!stored) return null
    const { savedAt: _savedAt, ...storedSnapshot } = stored
    void _savedAt
    if (
      hasDraftContent(storedSnapshot) &&
      serializeSnapshot(storedSnapshot) !== baselineSerialized
    ) {
      return stored
    }
    return null
  }

  // Check pending comments count once on mount for the badge
  useEffect(() => {
    let cancelled = false
    fetch('/api/blog/comments/moderate')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { comments?: Array<{ status: string }> } | null) => {
        if (!cancelled && Array.isArray(data?.comments)) {
          setPendingCommentsCount(
            data.comments.filter((c) => c.status === 'pending').length
          )
        }
      })
      .catch(() => null)
    return () => {
      cancelled = true
    }
  }, [])

  // Check for an unsaved 'new' draft once after client hydration
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPendingRestore(findPendingDraft(null, baselineSerializedRef.current))
    }, 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  // Auto-save to localStorage every 5 seconds only when dirty (changed)
  useEffect(() => {
    const key = getDraftStorageKey(userId, editingId)
    const id = window.setInterval(() => {
      const snap = currentSnapshotRef.current
      if (!hasDraftContent(snap)) return
      const serialized = serializeSnapshot(snap)
      if (serialized === baselineSerializedRef.current) return
      if (serialized === lastAutoSavedSerializedRef.current) return

      const savedAt = writeLocalDraft(key, snap)
      if (savedAt) {
        lastAutoSavedSerializedRef.current = serialized
        setLastAutoSavedAt(savedAt)
      }
    }, AUTOSAVE_INTERVAL_MS)

    return () => window.clearInterval(id)
  }, [userId, editingId])

  const applyRestoredDraft = () => {
    if (!pendingRestore) return
    setTitleEn(pendingRestore.titleEn)
    setSlug(pendingRestore.slug)
    setExcerptEn(pendingRestore.excerptEn)
    setContentEn(pendingRestore.contentEn)
    setTitleJp(pendingRestore.titleJp)
    setExcerptJp(pendingRestore.excerptJp)
    setContentJp(pendingRestore.contentJp)
    setTagsText(pendingRestore.tagsText)
    setCoverImageUrl(pendingRestore.coverImageUrl)
    const { savedAt, ...restoredSnapshot } = pendingRestore
    lastAutoSavedSerializedRef.current = serializeSnapshot(restoredSnapshot)
    setLastAutoSavedAt(savedAt)
    setPendingRestore(null)
  }

  const discardRestoredDraft = () => {
    removeLocalDraft(getDraftStorageKey(userId, editingId))
    lastAutoSavedSerializedRef.current = null
    setLastAutoSavedAt(null)
    setPendingRestore(null)
  }

  const resetForm = () => {
    const nextBaseline = serializeSnapshot(emptyBaseline)
    baselineSerializedRef.current = nextBaseline
    lastAutoSavedSerializedRef.current = null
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
    setPublishWarnings([])
    setProofreadResult(null)
    setLastAutoSavedAt(null)
    setPendingRestore(findPendingDraft(null, nextBaseline))
  }

  const loadPost = (post: BlogPost) => {
    const loadedSnapshot: LocalDraftSnapshot = {
      titleEn: post.title_en,
      slug: post.slug,
      excerptEn: post.excerpt_en ?? '',
      contentEn: post.content_en,
      titleJp: post.title_jp ?? '',
      excerptJp: post.excerpt_jp ?? '',
      contentJp: post.content_jp ?? '<p></p>',
      tagsText: (post.tags ?? []).join(', '),
      coverImageUrl: post.cover_image_url ?? '',
    }
    const nextBaseline = serializeSnapshot(loadedSnapshot)
    baselineSerializedRef.current = nextBaseline
    lastAutoSavedSerializedRef.current = null
    setEditingId(post.id)
    setTitleEn(loadedSnapshot.titleEn)
    setSlug(loadedSnapshot.slug)
    setExcerptEn(loadedSnapshot.excerptEn)
    setContentEn(loadedSnapshot.contentEn)
    setTitleJp(loadedSnapshot.titleJp)
    setExcerptJp(loadedSnapshot.excerptJp)
    setContentJp(loadedSnapshot.contentJp)
    setTagsText(loadedSnapshot.tagsText)
    setCoverImageUrl(loadedSnapshot.coverImageUrl)
    setStatusMessage(null)
    setErrorMessage(null)
    setPublishWarnings([])
    setProofreadResult(null)
    setLastAutoSavedAt(null)
    setPendingRestore(findPendingDraft(post.id, nextBaseline))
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
      setPublishWarnings([])
      setStatusMessage(t('translated'))
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Translation failed')
    } finally {
      setTranslating(false)
    }
  }

  const handleProofread = async () => {
    setErrorMessage(null)
    setStatusMessage(null)
    setProofreading(true)
    const targetLang = activeLang
    try {
      const res = await fetch('/api/blog/proofread', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale: targetLang,
          title: targetLang === 'jp' ? titleJp : titleEn,
          excerpt: targetLang === 'jp' ? excerptJp : excerptEn,
          content: targetLang === 'jp' ? contentJp : contentEn,
        }),
      })
      const body = (await res.json()) as Partial<ProofreadResponse> & {
        error?: string
      }
      if (!res.ok) {
        setErrorMessage(body.error ?? 'Grammar check failed')
        return
      }
      setProofreadResult({
        lang: targetLang,
        data: {
          summary: body.summary ?? '',
          issues: body.issues ?? [],
          corrected_title: body.corrected_title ?? '',
          corrected_excerpt: body.corrected_excerpt ?? '',
          corrected_content: body.corrected_content ?? '',
        },
      })
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Grammar check failed'
      )
    } finally {
      setProofreading(false)
    }
  }

  const applyProofreadFixes = () => {
    if (!proofreadResult) return
    const { lang, data } = proofreadResult
    if (lang === 'jp') {
      if (data.corrected_title) setTitleJp(data.corrected_title)
      setExcerptJp(data.corrected_excerpt)
      if (data.corrected_content) setContentJp(data.corrected_content)
    } else {
      if (data.corrected_title) setTitleEn(data.corrected_title)
      setExcerptEn(data.corrected_excerpt)
      if (data.corrected_content) setContentEn(data.corrected_content)
    }
    setActiveLang(lang)
    setProofreadResult(null)
    setStatusMessage('Applied spelling & grammar fixes.')
  }

  const handleGenerateMetadata = async () => {
    setErrorMessage(null)
    setStatusMessage(null)
    setGeneratingMeta(true)
    const targetLang = activeLang
    try {
      const res = await fetch('/api/blog/metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale: targetLang,
          title: targetLang === 'jp' ? titleJp || titleEn : titleEn,
          content: targetLang === 'jp' ? contentJp || contentEn : contentEn,
        }),
      })
      const body = (await res.json()) as {
        excerpt?: string
        error?: string
      }
      if (!res.ok) {
        setErrorMessage(body.error ?? 'Failed to generate excerpt')
        return
      }
      if (targetLang === 'jp') {
        if (body.excerpt) setExcerptJp(body.excerpt)
      } else {
        if (body.excerpt) setExcerptEn(body.excerpt)
      }
      setPublishWarnings([])
      setStatusMessage('Generated excerpt.')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to generate excerpt'
      )
    } finally {
      setGeneratingMeta(false)
    }
  }

  const handlePublishClick = () => {
    const warnings = getPublishWarnings({
      contentEn,
      excerptEn,
      tags: selectedTags,
      titleJp,
      excerptJp,
      contentJp,
    })
    if (warnings.length > 0) {
      setPublishWarnings(warnings)
      return
    }
    setPublishWarnings([])
    void handleSave('published')
  }

  const handleSave = async (nextStatus: BlogStatus) => {
    setErrorMessage(null)
    setStatusMessage(null)
    setPublishWarnings([])
    setSaving(true)

    try {
      const supabase = createSupabaseBrowserClient()
      const finalSlug = slug.trim() || slugify(titleEn)
      const tags = selectedTags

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

      removeLocalDraft(getDraftStorageKey(userId, editingId))
      if (!editingId) {
        removeLocalDraft(getDraftStorageKey(userId, null))
      }
      baselineSerializedRef.current = serializeSnapshot({
        ...currentSnapshotRef.current,
        slug: savedSlug,
      })
      lastAutoSavedSerializedRef.current = null
      setLastAutoSavedAt(null)
      setPendingRestore(null)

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
    removeLocalDraft(getDraftStorageKey(userId, post.id))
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
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-canvas p-1 text-xs ring-1 ring-raised">
            <button
              type="button"
              onClick={() => setSection('posts')}
              className={`rounded-md px-3 py-1 font-medium transition ${focusRing} ${
                section === 'posts'
                  ? 'bg-accent text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Posts ({posts.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('comments')}
              className={`rounded-md px-3 py-1 font-medium transition ${focusRing} ${
                section === 'comments'
                  ? 'bg-accent text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Comments
              {pendingCommentsCount !== null && pendingCommentsCount > 0 ? (
                <span className="ml-1.5 rounded-full bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  {pendingCommentsCount}
                </span>
              ) : null}
            </button>
          </div>
          {section === 'posts' ? (
            <button
              type="button"
              onClick={resetForm}
              className={`rounded-lg bg-surface px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-raised hover:ring-accent ${focusRing}`}
            >
              + {t('newPost')}
            </button>
          ) : null}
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

      {section === 'comments' ? (
        <CommentModerationPanel
          onPendingCountChange={setPendingCommentsCount}
        />
      ) : (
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

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={
                    generatingMeta ||
                    !(activeLang === 'jp'
                      ? titleJp.trim() || contentJp.trim()
                      : titleEn.trim() || contentEn.trim())
                  }
                  onClick={() => {
                    void handleGenerateMetadata()
                  }}
                  className={`rounded-lg bg-raised px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-gray-600 transition hover:ring-accent disabled:opacity-50 ${focusRing}`}
                >
                  {generatingMeta ? 'Generating...' : 'Generate Excerpt'}
                </button>
                <button
                  type="button"
                  disabled={
                    proofreading ||
                    !(activeLang === 'jp'
                      ? titleJp.trim() || contentJp.trim()
                      : titleEn.trim() || contentEn.trim())
                  }
                  onClick={() => {
                    void handleProofread()
                  }}
                  className={`rounded-lg bg-raised px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-gray-600 transition hover:ring-accent disabled:opacity-50 ${focusRing}`}
                >
                  {proofreading ? 'Checking...' : 'Check Grammar'}
                </button>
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
            </div>

            {proofreadResult ? (
              <div className="space-y-3 rounded-xl border border-raised bg-canvas/80 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-ink">
                      Grammar & Spelling ({proofreadResult.lang.toUpperCase()})
                    </span>
                    <p className="mt-0.5 text-muted">
                      {proofreadResult.data.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {proofreadResult.data.issues.length > 0 ? (
                      <button
                        type="button"
                        onClick={applyProofreadFixes}
                        className={`rounded-md bg-accent px-3 py-1 font-medium text-white ${focusRing}`}
                      >
                        Apply All Fixes
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setProofreadResult(null)}
                      className={`rounded-md bg-raised px-2.5 py-1 text-muted hover:text-ink ${focusRing}`}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>

                {proofreadResult.data.issues.length > 0 ? (
                  <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
                    {proofreadResult.data.issues.map((issue, idx) => (
                      <li
                        key={`${issue.original}-${idx}`}
                        className="rounded-lg border border-raised bg-surface/60 p-2.5"
                      >
                        <div className="mb-1 flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                              issue.type === 'spelling'
                                ? 'bg-down/20 text-down'
                                : issue.type === 'grammar'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-accent/20 text-accent-text'
                            }`}
                          >
                            {issue.type}
                          </span>
                          {issue.reason ? (
                            <span className="text-muted">{issue.reason}</span>
                          ) : null}
                        </div>
                        <p className="leading-relaxed">
                          <span className="text-down line-through">
                            {issue.original}
                          </span>{' '}
                          <span className="text-muted">→</span>{' '}
                          <span className="font-medium text-up">
                            {issue.suggestion}
                          </span>
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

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
                  {(
                    activeLang === 'jp' ? excerptJp || excerptEn : excerptEn
                  ) ? (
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
                  className="blog-prose mt-5 text-base leading-relaxed text-ink"
                  dangerouslySetInnerHTML={{
                    __html: enhancePublishedBlogHtml(
                      sanitizeBlogHtml(
                        activeLang === 'jp' ? contentJp || contentEn : contentEn
                      )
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
                    <div
                      role="group"
                      aria-label={t('tagsLabel')}
                      className="flex flex-wrap gap-2"
                    >
                      {BLOG_TAG_OPTIONS.map((tag) => {
                        const active = selectedTags.includes(tag)
                        return (
                          <button
                            key={tag}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleTag(tag)}
                            className={`min-h-11 rounded-lg px-3.5 py-2 text-sm font-medium transition sm:min-h-0 sm:py-1.5 ${focusRing} ${
                              active
                                ? 'bg-accent text-white'
                                : 'bg-canvas text-muted ring-1 ring-raised hover:text-ink'
                            }`}
                          >
                            #{tag}
                          </button>
                        )
                      })}
                    </div>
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
                  lang="en"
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
                  lang="ja"
                />
              </div>
            )}

            {pendingRestore ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-ink">
                <span>
                  Unsaved local draft found (
                  {new Date(pendingRestore.savedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                  ).
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={applyRestoredDraft}
                    className={`rounded-md bg-accent px-2.5 py-1 font-medium text-white ${focusRing}`}
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={discardRestoredDraft}
                    className={`rounded-md bg-raised px-2.5 py-1 text-muted hover:text-ink ${focusRing}`}
                  >
                    Discard
                  </button>
                </div>
              </div>
            ) : null}

            {publishWarnings.length > 0 ? (
              <div className="space-y-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-ink">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-amber-300">
                    Before publishing — a few items are missing:
                  </span>
                  <button
                    type="button"
                    onClick={() => setPublishWarnings([])}
                    className="text-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
                <ul className="list-disc space-y-1 pl-4 text-ink/90">
                  {publishWarnings.map((w) => (
                    <li key={w.key}>{w.message}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {publishWarnings.some((w) => w.key === 'excerptEn') ? (
                    <button
                      type="button"
                      disabled={generatingMeta}
                      onClick={() => {
                        setActiveLang('en')
                        void handleGenerateMetadata()
                      }}
                      className={`rounded-md bg-raised px-2.5 py-1 font-medium text-ink ring-1 ring-gray-600 hover:ring-accent disabled:opacity-50 ${focusRing}`}
                    >
                      {generatingMeta ? 'Generating...' : 'Generate Excerpt'}
                    </button>
                  ) : null}
                  {publishWarnings.some((w) => w.key === 'jpTranslation') ? (
                    <button
                      type="button"
                      disabled={translating || !titleEn.trim()}
                      onClick={() => {
                        void handleTranslate()
                      }}
                      className={`rounded-md bg-raised px-2.5 py-1 font-medium text-ink ring-1 ring-gray-600 hover:ring-accent disabled:opacity-50 ${focusRing}`}
                    >
                      {translating ? t('translating') : t('translateBtn')}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      void handleSave('published')
                    }}
                    className={`rounded-md bg-accent px-3 py-1 font-medium text-white disabled:opacity-50 ${focusRing}`}
                  >
                    {saving ? t('saving') : 'Publish anyway'}
                  </button>
                </div>
              </div>
            ) : null}

            {errorMessage ? (
              <p className="text-xs text-down">{errorMessage}</p>
            ) : null}
            {statusMessage ? (
              <p className="text-xs text-up">{statusMessage}</p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-muted">
                {lastAutoSavedAt
                  ? `Draft auto-saved locally at ${new Date(
                      lastAutoSavedAt
                    ).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}`
                  : ''}
              </span>
              <div className="flex flex-wrap items-center gap-3">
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
                  onClick={handlePublishClick}
                  className={`rounded-full px-6 py-2 text-sm font-medium transition disabled:opacity-50 ${blueButton} ${focusRing}`}
                >
                  {saving ? t('saving') : t('publish')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default BlogEditorClient
