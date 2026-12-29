'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toAnkiCsv } from '@/src/lib/transcribe/ankiCsv'
import type {
  ExtractVocabResponse,
  VocabItem,
} from '@/src/lib/transcribe/types'
import {
  MAX_UPLOAD_FILES,
  PAGE_UPLOAD_CONCURRENCY,
  compressPageImage,
  runConcurrentQueue,
  sortFilesByName,
} from '@/src/lib/textbook/imageQueue'
import {
  DEFAULT_TTS_VOICE,
  type JpChapter,
  type JpPage,
  type JpProject,
  type JpTranslatedLine,
  type TranslatePageResponse,
} from '@/src/lib/textbook/types'
import {
  blueButton,
  chip,
  focusRing,
  periodPillOff,
  periodPillOn,
  surfaceCard,
} from '../components/common/classes'
import { TTS_VOICES, useJapaneseTTS } from './useJapaneseTTS'

interface QueuedFile {
  localId: string
  file: File
}

function makeLocalId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export default function TextbookClient({
  initialProjects,
}: {
  initialProjects?: JpProject[]
}) {
  const [projects, setProjects] = useState<JpProject[]>(initialProjects ?? [])
  const [loadingProjects, setLoadingProjects] = useState(
    initialProjects === undefined
  )
  const [selectedProject, setSelectedProject] = useState<JpProject | null>(null)

  const [chapters, setChapters] = useState<JpChapter[]>([])
  const [loadingChapters, setLoadingChapters] = useState(false)
  const [selectedChapter, setSelectedChapter] = useState<JpChapter | null>(null)

  const [pages, setPages] = useState<JpPage[]>([])
  const [loadingPages, setLoadingPages] = useState(false)

  // Creation forms
  const [newProjectTitle, setNewProjectTitle] = useState('')
  const [newProjectDesc, setNewProjectDesc] = useState('')
  const [creatingProject, setCreatingProject] = useState(false)

  const [newChapterTitle, setNewChapterTitle] = useState('')
  const [creatingChapter, setCreatingChapter] = useState(false)

  // Bulk upload queue state
  const [stagedFiles, setStagedFiles] = useState<QueuedFile[]>([])
  const [isProcessingBatch, setIsProcessingBatch] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const retryInputRef = useRef<HTMLInputElement | null>(null)
  const retryTargetPageRef = useRef<JpPage | null>(null)
  // Holds compressed JPEG blobs in memory ONLY while pending/failed for instant retry;
  // deleted immediately once a page completes.
  const retryBlobsRef = useRef<Map<string, Blob>>(new Map())

  // Reading view toggles & voice selector
  const [showRomaji, setShowRomaji] = useState(true)
  const [showEnglish, setShowEnglish] = useState(true)
  const [voiceName, setVoiceName] = useState<string>(DEFAULT_TTS_VOICE)
  const [collapsedPageIds, setCollapsedPageIds] = useState<Set<string>>(
    () => new Set()
  )

  // Inline line editing state
  const [editingLine, setEditingLine] = useState<{
    pageId: string
    lineIdx: number
    draft: JpTranslatedLine
  } | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)

  // Chapter vocabulary & Anki CSV export state
  const [vocabItems, setVocabItems] = useState<VocabItem[]>([])
  const [extractingVocab, setExtractingVocab] = useState(false)

  const [toast, setToast] = useState<{
    message: string
    tone: 'ok' | 'err'
  } | null>(null)

  const tts = useJapaneseTTS(voiceName)

  const showToast = useCallback((message: string, tone: 'ok' | 'err') => {
    setToast({ message, tone })
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 4500)
    return () => window.clearTimeout(id)
  }, [toast])

  // Load projects on mount
  const fetchProjects = useCallback(async () => {
    setLoadingProjects(true)
    try {
      const res = await fetch('/api/textbook/projects')
      const data = (await res.json().catch(() => null)) as {
        projects?: JpProject[]
        error?: string
      } | null
      if (!res.ok || !data?.projects) {
        throw new Error(data?.error || 'Failed to load projects')
      }
      setProjects(data.projects)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load projects',
        'err'
      )
    } finally {
      setLoadingProjects(false)
    }
  }, [showToast])

  useEffect(() => {
    if (initialProjects !== undefined) return
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/textbook/projects')
        const data = (await res.json().catch(() => null)) as {
          projects?: JpProject[]
          error?: string
        } | null
        if (cancelled) return
        if (!res.ok || !data?.projects) {
          throw new Error(data?.error || 'Failed to load projects')
        }
        setProjects(data.projects)
      } catch (err) {
        if (!cancelled) {
          showToast(
            err instanceof Error ? err.message : 'Failed to load projects',
            'err'
          )
        }
      } finally {
        if (!cancelled) setLoadingProjects(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [initialProjects, showToast])

  const fetchChapters = useCallback(
    async (projectId: string) => {
      setLoadingChapters(true)
      try {
        const res = await fetch(
          `/api/textbook/chapters?projectId=${encodeURIComponent(projectId)}`
        )
        const data = (await res.json().catch(() => null)) as {
          chapters?: JpChapter[]
          error?: string
        } | null
        if (!res.ok || !data?.chapters) {
          throw new Error(data?.error || 'Failed to load chapters')
        }
        setChapters(data.chapters)
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to load chapters',
          'err'
        )
      } finally {
        setLoadingChapters(false)
      }
    },
    [showToast]
  )

  const fetchPages = useCallback(
    async (chapterId: string) => {
      setLoadingPages(true)
      try {
        const res = await fetch(
          `/api/textbook/pages?chapterId=${encodeURIComponent(chapterId)}`
        )
        const data = (await res.json().catch(() => null)) as {
          pages?: JpPage[]
          error?: string
        } | null
        if (!res.ok || !data?.pages) {
          throw new Error(data?.error || 'Failed to load pages')
        }
        setPages(data.pages)
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to load pages',
          'err'
        )
      } finally {
        setLoadingPages(false)
      }
    },
    [showToast]
  )

  const handleOpenProject = (project: JpProject) => {
    tts.stop()
    setSelectedProject(project)
    setSelectedChapter(null)
    setPages([])
    setStagedFiles([])
    retryBlobsRef.current.clear()
    void fetchChapters(project.id)
  }

  const handleOpenChapter = (chapter: JpChapter) => {
    tts.stop()
    setSelectedChapter(chapter)
    setStagedFiles([])
    setEditingLine(null)
    setVocabItems([])
    setCollapsedPageIds(new Set())
    retryBlobsRef.current.clear()
    void fetchPages(chapter.id)
  }

  const handleBackToProjects = () => {
    tts.stop()
    setSelectedProject(null)
    setSelectedChapter(null)
    setChapters([])
    setPages([])
    setStagedFiles([])
    setCollapsedPageIds(new Set())
    retryBlobsRef.current.clear()
    void fetchProjects()
  }

  const handleBackToChapters = () => {
    tts.stop()
    setSelectedChapter(null)
    setPages([])
    setStagedFiles([])
    setCollapsedPageIds(new Set())
    retryBlobsRef.current.clear()
    if (selectedProject) {
      void fetchChapters(selectedProject.id)
    }
  }

  const togglePageCollapsed = useCallback((pageId: string) => {
    setCollapsedPageIds((prev) => {
      const next = new Set(prev)
      if (next.has(pageId)) {
        next.delete(pageId)
      } else {
        next.add(pageId)
      }
      return next
    })
  }, [])

  const expandPage = useCallback((pageId: string) => {
    setCollapsedPageIds((prev) => {
      if (!prev.has(pageId)) return prev
      const next = new Set(prev)
      next.delete(pageId)
      return next
    })
  }, [])

  const allPagesCollapsed = useMemo(
    () => pages.length > 0 && pages.every((p) => collapsedPageIds.has(p.id)),
    [pages, collapsedPageIds]
  )

  const handleToggleAllPages = useCallback(() => {
    if (allPagesCollapsed) {
      setCollapsedPageIds(new Set())
    } else {
      setCollapsedPageIds(new Set(pages.map((p) => p.id)))
    }
  }, [allPagesCollapsed, pages])

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    const title = newProjectTitle.trim()
    if (!title || creatingProject) return
    setCreatingProject(true)
    try {
      const res = await fetch('/api/textbook/projects', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title,
          description: newProjectDesc.trim() || undefined,
        }),
      })
      const data = (await res.json().catch(() => null)) as {
        project?: JpProject
        error?: string
      } | null
      if (!res.ok || !data?.project) {
        throw new Error(data?.error || 'Failed to create project')
      }
      setProjects((prev) => [data.project!, ...prev])
      setNewProjectTitle('')
      setNewProjectDesc('')
      showToast('Project created.', 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to create project',
        'err'
      )
    } finally {
      setCreatingProject(false)
    }
  }

  const handleDeleteProject = async (project: JpProject) => {
    if (
      !window.confirm(
        `Delete "${project.title}" and all its chapters and pages?`
      )
    ) {
      return
    }
    try {
      const res = await fetch(
        `/api/textbook/projects?id=${encodeURIComponent(project.id)}`,
        { method: 'DELETE' }
      )
      if (!res.ok) throw new Error('Failed to delete project')
      setProjects((prev) => prev.filter((p) => p.id !== project.id))
      showToast('Project deleted.', 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete project',
        'err'
      )
    }
  }

  const handleCreateChapter = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProject) return
    const title = newChapterTitle.trim()
    if (!title || creatingChapter) return
    setCreatingChapter(true)
    try {
      const res = await fetch('/api/textbook/chapters', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProject.id,
          title,
          orderIndex: chapters.length,
        }),
      })
      const data = (await res.json().catch(() => null)) as {
        chapter?: JpChapter
        error?: string
      } | null
      if (!res.ok || !data?.chapter) {
        throw new Error(data?.error || 'Failed to create chapter')
      }
      setChapters((prev) => [...prev, data.chapter!])
      setNewChapterTitle('')
      showToast('Chapter created.', 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to create chapter',
        'err'
      )
    } finally {
      setCreatingChapter(false)
    }
  }

  const handleDeleteChapter = async (chapter: JpChapter) => {
    if (
      !window.confirm(`Delete chapter "${chapter.title}" and all its pages?`)
    ) {
      return
    }
    try {
      const res = await fetch(
        `/api/textbook/chapters?id=${encodeURIComponent(chapter.id)}`,
        { method: 'DELETE' }
      )
      if (!res.ok) throw new Error('Failed to delete chapter')
      setChapters((prev) => prev.filter((c) => c.id !== chapter.id))
      showToast('Chapter deleted.', 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete chapter',
        'err'
      )
    }
  }

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawList = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (rawList.length === 0) return

    const sorted = sortFilesByName(rawList)
    setStagedFiles((prev) => {
      const combined = [
        ...prev,
        ...sorted.map((file) => ({ localId: makeLocalId(), file })),
      ]
      if (combined.length > MAX_UPLOAD_FILES) {
        showToast(
          `Maximum ${MAX_UPLOAD_FILES} images per batch — extra files were trimmed.`,
          'err'
        )
        return combined.slice(0, MAX_UPLOAD_FILES)
      }
      return combined
    })
  }

  const moveStagedFile = (index: number, delta: -1 | 1) => {
    setStagedFiles((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  const removeStagedFile = (localId: string) => {
    setStagedFiles((prev) => prev.filter((item) => item.localId !== localId))
  }

  const translateSinglePage = useCallback(
    async (page: JpPage, imageBlob: Blob) => {
      setPages((prev) =>
        prev.map((p) =>
          p.id === page.id
            ? { ...p, status: 'processing', errorMessage: null }
            : p
        )
      )

      const formData = new FormData()
      formData.append('image', imageBlob, `page-${page.pageNumber}.jpg`)
      formData.append('pageId', page.id)
      formData.append('chapterId', page.chapterId)
      formData.append('pageNumber', String(page.pageNumber))

      try {
        const res = await fetch('/api/translate-page', {
          method: 'POST',
          body: formData,
        })
        const data = (await res.json().catch(() => null)) as
          TranslatePageResponse | { error?: string } | null

        if (!res.ok || !data || !('lines' in data)) {
          const errMsg = data && 'error' in data ? data.error : undefined
          if (!errMsg && res.status === 504) {
            throw new Error(
              'Server timed out (HTTP 504) — click Retry Page to try again'
            )
          }
          throw new Error(
            errMsg || `Failed to translate page (HTTP ${res.status})`
          )
        }

        // Discard image immediately upon completion — never stored.
        retryBlobsRef.current.delete(page.id)

        setPages((prev) =>
          prev.map((p) =>
            p.id === page.id
              ? {
                  ...(data.page ?? p),
                  status: 'completed',
                  errorMessage: null,
                  lines: data.lines,
                }
              : p
          )
        )
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to translate page'
        retryBlobsRef.current.set(page.id, imageBlob)
        setPages((prev) =>
          prev.map((p) =>
            p.id === page.id
              ? { ...p, status: 'error', errorMessage: message }
              : p
          )
        )
      }
    },
    []
  )

  const handleStartBatch = async () => {
    if (!selectedChapter || stagedFiles.length === 0 || isProcessingBatch) {
      return
    }
    setIsProcessingBatch(true)

    try {
      const maxExistingPage = pages.reduce(
        (max, p) => Math.max(max, p.pageNumber),
        0
      )
      const pageNumbers = stagedFiles.map((_, i) => maxExistingPage + i + 1)

      // 1. Create pending placeholder rows in Supabase first.
      const res = await fetch('/api/textbook/pages', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          chapterId: selectedChapter.id,
          pageNumbers,
        }),
      })
      const data = (await res.json().catch(() => null)) as {
        pages?: JpPage[]
        error?: string
      } | null
      if (!res.ok || !data?.pages || data.pages.length !== stagedFiles.length) {
        throw new Error(data?.error || 'Failed to create page placeholders')
      }

      const createdPages = data.pages
      const filesSnapshot = [...stagedFiles]
      setPages((prev) =>
        [...prev, ...createdPages].sort((a, b) => a.pageNumber - b.pageNumber)
      )
      setStagedFiles([])

      // 2. Process 3 pages concurrently: compress on <canvas> -> POST /api/translate-page.
      const workItems = createdPages.map((page, idx) => ({
        page,
        file: filesSnapshot[idx].file,
      }))

      await runConcurrentQueue(
        workItems,
        PAGE_UPLOAD_CONCURRENCY,
        async ({ page, file }) => {
          try {
            const compressed = await compressPageImage(file)
            await translateSinglePage(page, compressed)
          } catch (err) {
            const message =
              err instanceof Error ? err.message : 'Failed to compress image'
            setPages((prev) =>
              prev.map((p) =>
                p.id === page.id
                  ? { ...p, status: 'error', errorMessage: message }
                  : p
              )
            )
          }
        }
      )

      showToast('Batch processing finished.', 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to start batch',
        'err'
      )
    } finally {
      setIsProcessingBatch(false)
    }
  }

  const handleRetryPage = async (page: JpPage) => {
    const cachedBlob = retryBlobsRef.current.get(page.id)
    if (cachedBlob) {
      await translateSinglePage(page, cachedBlob)
      return
    }
    // If the user refreshed the browser after a failed page, let them re-pick just that page's image.
    retryTargetPageRef.current = page
    retryInputRef.current?.click()
  }

  const handleRetryFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    const targetPage = retryTargetPageRef.current
    retryTargetPageRef.current = null
    if (!file || !targetPage) return
    try {
      const compressed = await compressPageImage(file)
      await translateSinglePage(targetPage, compressed)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to compress retry image',
        'err'
      )
    }
  }

  const handleDeletePage = async (page: JpPage) => {
    if (!window.confirm(`Delete Page ${page.pageNumber}?`)) return
    try {
      const res = await fetch(
        `/api/textbook/pages?id=${encodeURIComponent(page.id)}`,
        { method: 'DELETE' }
      )
      if (!res.ok) throw new Error('Failed to delete page')
      retryBlobsRef.current.delete(page.id)
      setPages((prev) => prev.filter((p) => p.id !== page.id))
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete page',
        'err'
      )
    }
  }

  const handleSaveEditedLine = async () => {
    if (!editingLine || savingEdit) return
    const targetPage = pages.find((p) => p.id === editingLine.pageId)
    if (!targetPage) return
    const trimmedJp = editingLine.draft.jp.trim()
    if (!trimmedJp) {
      showToast('Japanese text cannot be empty.', 'err')
      return
    }

    const updatedLines = targetPage.lines.map((line, idx) =>
      idx === editingLine.lineIdx
        ? {
            jp: trimmedJp,
            romaji: editingLine.draft.romaji.trim(),
            en: editingLine.draft.en.trim(),
            notes: editingLine.draft.notes.trim(),
          }
        : line
    )

    setSavingEdit(true)
    try {
      const res = await fetch('/api/textbook/pages', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: targetPage.id, lines: updatedLines }),
      })
      const data = (await res.json().catch(() => null)) as {
        page?: JpPage
        error?: string
      } | null
      if (!res.ok || !data?.page) {
        throw new Error(data?.error || 'Failed to save line edit')
      }
      setPages((prev) =>
        prev.map((p) => (p.id === targetPage.id ? data.page! : p))
      )
      setEditingLine(null)
      showToast('Line updated.', 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save line edit',
        'err'
      )
    } finally {
      setSavingEdit(false)
    }
  }

  const allCompletedLines = useMemo(
    () => pages.filter((p) => p.status === 'completed').flatMap((p) => p.lines),
    [pages]
  )

  const handleExtractVocab = async () => {
    if (allCompletedLines.length === 0 || extractingVocab) return
    setExtractingVocab(true)
    try {
      const res = await fetch('/api/transcribe/vocab', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          lines: allCompletedLines.map((line) => ({
            japanese: line.jp,
            romaji: line.romaji,
            english: line.en,
          })),
        }),
      })
      const data = (await res.json().catch(() => null)) as
        ExtractVocabResponse | { error?: string } | null
      if (!res.ok || !data || !('items' in data)) {
        const errMsg = data && 'error' in data ? data.error : undefined
        throw new Error(errMsg || 'Failed to extract chapter vocabulary')
      }
      setVocabItems(data.items)
      showToast(
        `Extracted ${data.items.length} vocabulary & grammar items.`,
        'ok'
      )
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Failed to extract chapter vocabulary',
        'err'
      )
    } finally {
      setExtractingVocab(false)
    }
  }

  const handleDownloadAnkiCsv = () => {
    if (vocabItems.length === 0) return
    const csv = toAnkiCsv(vocabItems)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const slug = (selectedChapter?.title || 'textbook-vocab')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    link.href = url
    link.download = `${slug || 'textbook-vocab'}-anki.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const pageStats = useMemo(() => {
    const total = pages.length
    const completed = pages.filter((p) => p.status === 'completed').length
    const processing = pages.filter(
      (p) => p.status === 'processing' || p.status === 'pending'
    ).length
    const errors = pages.filter((p) => p.status === 'error').length
    return { total, completed, processing, errors }
  }, [pages])

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-5 overflow-x-clip pb-16">
      {/* Header & Breadcrumbs */}
      <header className={`${surfaceCard} min-w-0 p-4 sm:p-5`}>
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 md:flex-1">
            <p className="text-xs font-semibold tracking-wider text-accent-text uppercase">
              JP–EN Translator
            </p>
            <h1 className="mt-1 text-xl font-bold break-words text-ink sm:text-2xl">
              Japanese Image &amp; Chapter Translator
            </h1>
            <p className="mt-1 text-xs break-words text-muted sm:text-sm">
              Upload photos of Japanese books, articles, or documents, organize
              them into projects and chapters, and review line-by-line Japanese,
              Romaji, English, and notes—with optional natural Japanese audio
              read-outs.
            </p>
          </div>
          {selectedProject ? (
            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 text-xs text-muted md:shrink-0 md:justify-end"
            >
              <button
                type="button"
                onClick={handleBackToProjects}
                className={`rounded-md px-2 py-1 hover:bg-raised hover:text-ink ${focusRing}`}
              >
                Projects
              </button>
              <span>/</span>
              {selectedChapter ? (
                <>
                  <button
                    type="button"
                    onClick={handleBackToChapters}
                    className={`max-w-full rounded-md px-2 py-1 break-words hover:bg-raised hover:text-ink ${focusRing}`}
                  >
                    {selectedProject.title}
                  </button>
                  <span>/</span>
                  <span className="max-w-full font-medium break-words text-ink">
                    {selectedChapter.title}
                  </span>
                </>
              ) : (
                <span className="max-w-full font-medium break-words text-ink">
                  {selectedProject.title}
                </span>
              )}
            </nav>
          ) : null}
        </div>
      </header>

      {toast ? (
        <div
          role="status"
          className={`rounded-xl px-4 py-2.5 text-xs font-medium ring-1 ${
            toast.tone === 'ok'
              ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30'
              : 'bg-red-500/10 text-down ring-red-500/30'
          }`}
        >
          {toast.message}
        </div>
      ) : null}

      {/* LEVEL 1: PROJECTS LIST */}
      {!selectedProject ? (
        <div className="flex flex-col gap-4">
          <form
            onSubmit={(e) => {
              void handleCreateProject(e)
            }}
            className={`${surfaceCard} flex flex-col gap-3 p-4 sm:p-5`}
          >
            <h2 className="text-sm font-semibold text-ink">New Project</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                maxLength={160}
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="e.g., Novels, Articles, Study Material"
                className={`rounded-xl bg-raised px-3.5 py-2 text-sm text-ink ring-1 ring-raised placeholder:text-muted ${focusRing}`}
              />
              <input
                type="text"
                maxLength={500}
                value={newProjectDesc}
                onChange={(e) => setNewProjectDesc(e.target.value)}
                placeholder="Optional description or notes"
                className={`rounded-xl bg-raised px-3.5 py-2 text-sm text-ink ring-1 ring-raised placeholder:text-muted ${focusRing}`}
              />
            </div>
            <div>
              <button
                type="submit"
                disabled={creatingProject || !newProjectTitle.trim()}
                className={`rounded-full px-4 py-2 text-xs font-medium disabled:opacity-45 sm:text-sm ${blueButton} ${focusRing}`}
              >
                {creatingProject ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>

          {loadingProjects ? (
            <div
              className={`${surfaceCard} p-6 text-center text-sm text-muted`}
            >
              Loading projects...
            </div>
          ) : projects.length === 0 ? (
            <div
              className={`${surfaceCard} p-6 text-center text-sm text-muted`}
            >
              No projects yet. Create one above to start grouping chapters and
              translated pages.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className={`${surfaceCard} flex min-w-0 flex-col justify-between gap-3 p-4`}
                >
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold break-words text-ink">
                      {project.title}
                    </h3>
                    {project.description ? (
                      <p className="mt-1 text-xs break-words text-muted">
                        {project.description}
                      </p>
                    ) : null}
                    <p className="mt-2 text-xs text-muted">
                      {project.chapterCount ?? 0} chapter
                      {(project.chapterCount ?? 0) === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenProject(project)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${blueButton} ${focusRing}`}
                    >
                      Open Chapters →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleDeleteProject(project)
                      }}
                      className={`rounded-full bg-raised px-3 py-1.5 text-xs text-down ring-1 ring-raised hover:ring-down ${focusRing}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* LEVEL 2: CHAPTERS LIST */}
      {selectedProject && !selectedChapter ? (
        <div className="flex min-w-0 flex-col gap-4">
          <form
            onSubmit={(e) => {
              void handleCreateChapter(e)
            }}
            className={`${surfaceCard} flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center`}
          >
            <input
              type="text"
              required
              maxLength={160}
              value={newChapterTitle}
              onChange={(e) => setNewChapterTitle(e.target.value)}
              placeholder="New chapter title (e.g., Chapter 3 — Japanese Technology)"
              className={`w-full min-w-0 rounded-xl bg-raised px-3.5 py-2 text-sm text-ink ring-1 ring-raised placeholder:text-muted sm:flex-1 ${focusRing}`}
            />
            <button
              type="submit"
              disabled={creatingChapter || !newChapterTitle.trim()}
              className={`self-start rounded-full px-4 py-2 text-xs font-medium disabled:opacity-45 sm:self-auto sm:text-sm ${blueButton} ${focusRing}`}
            >
              {creatingChapter ? 'Adding...' : 'Add Chapter'}
            </button>
          </form>

          {loadingChapters ? (
            <div
              className={`${surfaceCard} p-6 text-center text-sm text-muted`}
            >
              Loading chapters...
            </div>
          ) : chapters.length === 0 ? (
            <div
              className={`${surfaceCard} p-6 text-center text-sm text-muted`}
            >
              No chapters in this project yet. Add your first chapter above.
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-2.5">
              {chapters.map((chapter, idx) => (
                <div
                  key={chapter.id}
                  className={`${surfaceCard} flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold break-words text-ink">
                      <span className="mr-2 font-mono text-xs text-muted">
                        #{idx + 1}
                      </span>
                      {chapter.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {chapter.pageCount ?? 0} page
                      {(chapter.pageCount ?? 0) === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenChapter(chapter)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${blueButton} ${focusRing}`}
                    >
                      Open Reader →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleDeleteChapter(chapter)
                      }}
                      className={`rounded-full bg-raised px-3 py-1.5 text-xs text-down ring-1 ring-raised hover:ring-down ${focusRing}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* LEVEL 3: CHAPTER UPLOADER & READER */}
      {selectedProject && selectedChapter ? (
        <div className="flex min-w-0 flex-col gap-5">
          {/* Hidden inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFilesSelected}
          />
          <input
            ref={retryInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleRetryFileSelected(e)
            }}
          />

          {/* Bulk Upload Panel */}
          <section
            className={`${surfaceCard} flex min-w-0 flex-col gap-3 p-4 sm:p-5`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 sm:flex-1">
                <h2 className="text-sm font-semibold text-ink">
                  Upload Pages (Up to {MAX_UPLOAD_FILES} images)
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Resized client-side to 1600px JPEG, translated{' '}
                  {PAGE_UPLOAD_CONCURRENCY} pages concurrently, and discarded
                  after translation.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isProcessingBatch}
                  onClick={() => fileInputRef.current?.click()}
                  className={`rounded-full bg-raised px-3.5 py-2 text-xs font-medium text-ink ring-1 ring-raised hover:ring-accent disabled:opacity-45 ${focusRing}`}
                >
                  Select Images
                </button>
                {stagedFiles.length > 0 ? (
                  <button
                    type="button"
                    disabled={isProcessingBatch}
                    onClick={() => {
                      void handleStartBatch()
                    }}
                    className={`rounded-full px-4 py-2 text-xs font-medium disabled:opacity-45 ${blueButton} ${focusRing}`}
                  >
                    {isProcessingBatch
                      ? 'Translating...'
                      : `Translate ${stagedFiles.length} Page${stagedFiles.length === 1 ? '' : 's'}`}
                  </button>
                ) : null}
              </div>
            </div>

            {stagedFiles.length > 0 ? (
              <div className="min-w-0 overflow-hidden rounded-xl bg-raised/60 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span className="min-w-0">
                    Queued order ({stagedFiles.length} file
                    {stagedFiles.length === 1 ? '' : 's'} — sorted by filename;
                    reorder before starting)
                  </span>
                  <button
                    type="button"
                    disabled={isProcessingBatch}
                    onClick={() => setStagedFiles([])}
                    className="shrink-0 text-down hover:underline"
                  >
                    Clear queue
                  </button>
                </div>
                <ul className="max-h-52 min-w-0 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {stagedFiles.map((item, idx) => (
                    <li
                      key={item.localId}
                      className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5 ring-1 ring-raised"
                    >
                      <span className="min-w-0 flex-1 truncate text-ink">
                        <span className="mr-2 font-mono text-muted">
                          {idx + 1}.
                        </span>
                        {item.file.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || isProcessingBatch}
                          aria-label="Move up"
                          onClick={() => moveStagedFile(idx, -1)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded px-1.5 py-0.5 text-muted hover:bg-raised hover:text-ink disabled:opacity-30 sm:h-auto sm:w-auto"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={
                            idx === stagedFiles.length - 1 || isProcessingBatch
                          }
                          aria-label="Move down"
                          onClick={() => moveStagedFile(idx, 1)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded px-1.5 py-0.5 text-muted hover:bg-raised hover:text-ink disabled:opacity-30 sm:h-auto sm:w-auto"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          disabled={isProcessingBatch}
                          aria-label="Remove"
                          onClick={() => removeStagedFile(item.localId)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded px-1.5 py-0.5 text-down hover:bg-raised disabled:opacity-30 sm:h-auto sm:w-auto"
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {pageStats.total > 0 ? (
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                <span>
                  Progress:{' '}
                  <strong className="text-ink">
                    {pageStats.completed}/{pageStats.total}
                  </strong>{' '}
                  completed
                </span>
                {pageStats.processing > 0 ? (
                  <span className="text-accent-text">
                    · {pageStats.processing} in queue
                  </span>
                ) : null}
                {pageStats.errors > 0 ? (
                  <span className="text-down">
                    · {pageStats.errors} failed (use Retry below)
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Sticky Reader Toolbar */}
          {pages.length > 0 ? (
            <div
              className={`${surfaceCard} sticky top-3 z-10 flex min-w-0 max-w-full flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4`}
            >
              <div className="flex w-full min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0">
                <span className="mr-1 shrink-0 text-xs text-muted">Pages:</span>
                {pages.map((p) => (
                  <a
                    key={p.id}
                    href={`#textbook-page-${p.pageNumber}`}
                    onClick={() => expandPage(p.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition ${
                      p.status === 'completed'
                        ? 'bg-raised text-ink ring-raised hover:ring-accent'
                        : p.status === 'error'
                          ? 'bg-red-500/15 text-down ring-red-500/30'
                          : 'bg-accent/15 text-accent-text ring-accent/30'
                    }`}
                  >
                    P{p.pageNumber}
                  </a>
                ))}
              </div>

              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={showRomaji}
                  onClick={() => setShowRomaji((v) => !v)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${focusRing} ${
                    showRomaji ? periodPillOn : periodPillOff
                  }`}
                >
                  Romaji
                </button>
                <button
                  type="button"
                  aria-pressed={showEnglish}
                  onClick={() => setShowEnglish((v) => !v)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${focusRing} ${
                    showEnglish ? periodPillOn : periodPillOff
                  }`}
                >
                  English
                </button>
                <div
                  role="group"
                  aria-label="Audio playback speed"
                  className="inline-flex rounded-full bg-raised p-0.5 ring-1 ring-raised"
                >
                  {([0.75, 1] as const).map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      aria-pressed={tts.speed === rate}
                      onClick={() => tts.setSpeed(rate)}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${focusRing} ${
                        tts.speed === rate
                          ? 'bg-accent text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {rate === 1 ? '1.0x' : '0.75x'}
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Japanese TTS voice"
                  value={voiceName}
                  onChange={(e) => {
                    tts.stop()
                    setVoiceName(e.target.value)
                  }}
                  className={`max-w-full rounded-full bg-raised px-2.5 py-1 text-xs font-medium text-ink ring-1 ring-raised ${focusRing}`}
                >
                  {TTS_VOICES.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleToggleAllPages}
                  className={`rounded-full bg-raised px-3 py-1 text-xs font-medium text-ink ring-1 ring-raised hover:ring-accent ${focusRing}`}
                >
                  {allPagesCollapsed ? 'Expand All' : 'Collapse All'}
                </button>
                {allCompletedLines.length > 0 ? (
                  <button
                    type="button"
                    disabled={extractingVocab}
                    onClick={() => {
                      void handleExtractVocab()
                    }}
                    className={`rounded-full bg-raised px-3 py-1 text-xs font-medium text-ink ring-1 ring-raised hover:ring-accent disabled:opacity-45 ${focusRing}`}
                  >
                    {extractingVocab ? 'Extracting...' : 'Extract Vocab'}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Pages Sequential Reading View */}
          {loadingPages ? (
            <div
              className={`${surfaceCard} p-6 text-center text-sm text-muted`}
            >
              Loading chapter pages...
            </div>
          ) : pages.length === 0 ? (
            <div
              className={`${surfaceCard} p-6 text-center text-sm text-muted`}
            >
              No pages translated in this chapter yet. Select images above to
              begin.
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-5">
              {pages.map((page) => {
                const isStaleInProgress =
                  (page.status === 'pending' || page.status === 'processing') &&
                  !isProcessingBatch
                const isCollapsed = collapsedPageIds.has(page.id)
                return (
                  <article
                    key={page.id}
                    id={`textbook-page-${page.pageNumber}`}
                    className={`${surfaceCard} min-w-0 scroll-mt-24 overflow-hidden`}
                  >
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 bg-raised/40 px-3.5 py-2.5 sm:px-4 ${
                        isCollapsed ? '' : 'border-b border-raised'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={!isCollapsed}
                        onClick={() => togglePageCollapsed(page.id)}
                        className={`flex min-h-10 items-center gap-2 rounded-lg pr-2 text-left transition hover:text-accent-text sm:min-h-0 ${focusRing}`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3 text-xs text-muted"
                        >
                          {isCollapsed ? '▸' : '▾'}
                        </span>
                        <h3 className="text-sm font-bold text-ink">
                          Page {page.pageNumber}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            page.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : page.status === 'error' || isStaleInProgress
                                ? 'bg-red-500/15 text-down'
                                : 'bg-accent/15 text-accent-text'
                          }`}
                        >
                          {isStaleInProgress ? 'interrupted' : page.status}
                        </span>
                        {isCollapsed && page.status === 'completed' ? (
                          <span className="text-xs text-muted">
                            · {page.lines.length} line
                            {page.lines.length === 1 ? '' : 's'}
                          </span>
                        ) : null}
                      </button>
                      <div className="flex flex-wrap items-center gap-2">
                        {page.status === 'completed' &&
                        page.lines.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              void tts.playPage(
                                page.id,
                                page.lines.map((l, i) => ({
                                  lineKey: `${page.id}:${i}`,
                                  jp: l.jp,
                                }))
                              )
                            }}
                            className={`rounded-full px-3 py-1 text-xs font-medium transition ${focusRing} ${
                              tts.activePageId === page.id
                                ? 'bg-accent text-white'
                                : 'bg-raised text-ink ring-1 ring-raised hover:ring-accent'
                            }`}
                          >
                            {tts.activePageId === page.id
                              ? '■ Stop Page'
                              : '▶ Play Page'}
                          </button>
                        ) : null}
                        {page.status === 'error' || isStaleInProgress ? (
                          <button
                            type="button"
                            onClick={() => {
                              void handleRetryPage(page)
                            }}
                            className={`rounded-full px-3 py-1 text-xs font-medium ${blueButton} ${focusRing}`}
                          >
                            Retry Page
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            void handleDeletePage(page)
                          }}
                          className={`${chip} text-xs text-muted hover:text-down`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {isCollapsed ? null : isStaleInProgress ? (
                      <div className="p-4 sm:p-5">
                        <p className="text-sm text-down">
                          Translation was interrupted or timed out before
                          finishing.
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Click Retry Page above to re-select and translate only
                          Page {page.pageNumber}.
                        </p>
                      </div>
                    ) : page.status === 'pending' ||
                      page.status === 'processing' ? (
                      <div className="flex items-center gap-2.5 p-5 text-sm text-muted">
                        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
                        <span>
                          {page.status === 'pending'
                            ? 'Queued for translation...'
                            : 'Extracting Japanese text and translating...'}
                        </span>
                      </div>
                    ) : page.status === 'error' ? (
                      <div className="p-5">
                        <p className="text-sm text-down">
                          {page.errorMessage ||
                            'Translation failed for this page.'}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Click Retry Page above to re-run only Page{' '}
                          {page.pageNumber}.
                        </p>
                      </div>
                    ) : page.lines.length === 0 ? (
                      <div className="p-5 text-sm text-muted">
                        No readable Japanese text was detected on this page.
                      </div>
                    ) : (
                      <div className="divide-y divide-raised">
                        {page.lines.map((line, lineIdx) => {
                          const lineKey = `${page.id}:${lineIdx}`
                          const isActive = tts.activeLineKey === lineKey
                          const isLoadingAudio =
                            isActive && tts.status === 'loading'
                          const isPlayingAudio =
                            isActive && tts.status === 'playing'
                          const lineAudioError =
                            tts.error?.lineKey === lineKey
                              ? tts.error.message
                              : null

                          const isEditing =
                            editingLine?.pageId === page.id &&
                            editingLine.lineIdx === lineIdx

                          return (
                            <div key={lineKey} className="p-3.5 sm:p-4 sm:px-5">
                              {isEditing ? (
                                <div className="flex flex-col gap-2.5">
                                  <input
                                    type="text"
                                    value={editingLine.draft.jp}
                                    onChange={(e) =>
                                      setEditingLine((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              draft: {
                                                ...prev.draft,
                                                jp: e.target.value,
                                              },
                                            }
                                          : null
                                      )
                                    }
                                    placeholder="Japanese"
                                    className={`rounded-lg bg-raised px-3 py-1.5 text-sm text-ink ring-1 ring-raised ${focusRing}`}
                                  />
                                  <input
                                    type="text"
                                    value={editingLine.draft.romaji}
                                    onChange={(e) =>
                                      setEditingLine((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              draft: {
                                                ...prev.draft,
                                                romaji: e.target.value,
                                              },
                                            }
                                          : null
                                      )
                                    }
                                    placeholder="Romaji"
                                    className={`rounded-lg bg-raised px-3 py-1.5 text-xs text-accent-text ring-1 ring-raised ${focusRing}`}
                                  />
                                  <input
                                    type="text"
                                    value={editingLine.draft.en}
                                    onChange={(e) =>
                                      setEditingLine((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              draft: {
                                                ...prev.draft,
                                                en: e.target.value,
                                              },
                                            }
                                          : null
                                      )
                                    }
                                    placeholder="English"
                                    className={`rounded-lg bg-raised px-3 py-1.5 text-xs text-ink ring-1 ring-raised ${focusRing}`}
                                  />
                                  <input
                                    type="text"
                                    value={editingLine.draft.notes}
                                    onChange={(e) =>
                                      setEditingLine((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              draft: {
                                                ...prev.draft,
                                                notes: e.target.value,
                                              },
                                            }
                                          : null
                                      )
                                    }
                                    placeholder="Optional grammar / nuance note"
                                    className={`rounded-lg bg-raised px-3 py-1.5 text-xs text-muted ring-1 ring-raised ${focusRing}`}
                                  />
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={savingEdit}
                                      onClick={() => {
                                        void handleSaveEditedLine()
                                      }}
                                      className={`rounded-full px-3.5 py-1 text-xs font-medium disabled:opacity-45 ${blueButton} ${focusRing}`}
                                    >
                                      {savingEdit ? 'Saving...' : 'Save'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingEdit}
                                      onClick={() => setEditingLine(null)}
                                      className={`${chip} text-xs`}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
                                  <button
                                    type="button"
                                    aria-label={
                                      isPlayingAudio
                                        ? 'Stop Japanese audio'
                                        : isLoadingAudio
                                          ? 'Loading Japanese audio'
                                          : 'Play Japanese audio'
                                    }
                                    onClick={() => {
                                      void tts.toggleLine(lineKey, line.jp)
                                    }}
                                    className={`mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition sm:h-9 sm:w-9 ${focusRing} ${
                                      isPlayingAudio
                                        ? 'bg-accent text-white'
                                        : isLoadingAudio
                                          ? 'animate-pulse bg-accent/25 text-accent-text'
                                          : 'bg-raised text-ink ring-1 ring-raised hover:ring-accent'
                                    }`}
                                  >
                                    {isLoadingAudio
                                      ? '…'
                                      : isPlayingAudio
                                        ? '■'
                                        : '▶'}
                                  </button>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex min-w-0 items-start justify-between gap-2">
                                      <p className="min-w-0 flex-1 text-base leading-relaxed font-medium break-words [overflow-wrap:anywhere] text-ink sm:text-lg">
                                        {line.jp}
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setEditingLine({
                                            pageId: page.id,
                                            lineIdx,
                                            draft: { ...line },
                                          })
                                        }
                                        className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md px-2 py-0.5 text-xs text-muted hover:bg-raised hover:text-ink sm:min-h-0 sm:min-w-0 sm:text-[11px] ${focusRing}`}
                                      >
                                        Edit
                                      </button>
                                    </div>
                                    {showRomaji && line.romaji ? (
                                      <p className="mt-1 text-sm break-words [overflow-wrap:anywhere] text-accent-text">
                                        {line.romaji}
                                      </p>
                                    ) : null}
                                    {showEnglish && line.en ? (
                                      <p className="mt-1 text-sm break-words [overflow-wrap:anywhere] text-muted">
                                        {line.en}
                                      </p>
                                    ) : null}
                                    {line.notes ? (
                                      <p className="mt-1.5 rounded-lg bg-raised/60 px-2.5 py-1.5 text-xs leading-relaxed break-words [overflow-wrap:anywhere] text-muted">
                                        <span className="font-semibold text-ink">
                                          Note:{' '}
                                        </span>
                                        {line.notes}
                                      </p>
                                    ) : null}
                                    {lineAudioError ? (
                                      <p className="mt-1.5 text-xs break-words text-down">
                                        {lineAudioError}
                                      </p>
                                    ) : null}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}

          {/* Extracted Chapter Vocabulary & Anki CSV Export */}
          {vocabItems.length > 0 ? (
            <section
              aria-label="Chapter Vocabulary and Grammar"
              className={`${surfaceCard} min-w-0 p-4 sm:p-5`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-ink">
                  Chapter Vocab &amp; Grammar ({vocabItems.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadAnkiCsv}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${blueButton} ${focusRing}`}
                  >
                    Download Anki .csv
                  </button>
                  <button
                    type="button"
                    onClick={() => setVocabItems([])}
                    className={`${chip} text-xs`}
                  >
                    Clear
                  </button>
                </div>
              </div>
              <ul className="mt-3 divide-y divide-raised">
                {vocabItems.map((item, idx) => (
                  <li
                    key={`${item.term}-${idx}`}
                    className="py-2.5 text-sm break-words [overflow-wrap:anywhere]"
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-semibold text-ink">
                        {item.term}
                      </span>
                      {item.reading ? (
                        <span className="text-xs text-accent-text">
                          ({item.reading})
                        </span>
                      ) : null}
                      {item.level ? (
                        <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] text-muted">
                          {item.level}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{item.meaning}</p>
                    {item.exampleSentence ? (
                      <p className="mt-1 text-xs text-ink">
                        {item.exampleSentence}
                      </p>
                    ) : null}
                    {item.note ? (
                      <p className="mt-0.5 text-xs text-muted">{item.note}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
