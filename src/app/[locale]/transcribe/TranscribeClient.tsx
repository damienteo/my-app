'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { toAnkiCsv } from '@/src/lib/transcribe/ankiCsv'
import {
  clearAudioClips,
  deleteAudioClip,
  getAudioClip,
  saveAudioClip,
} from '@/src/lib/transcribe/audioStore'
import { chunkAudioFile } from '@/src/lib/transcribe/chunkAudioFile'
import { formatLinesForNotes } from '@/src/lib/transcribe/formatNotes'
import type {
  ExportGdocResponse,
  ExtractVocabResponse,
  MeetingSummary,
  MeetingSummaryResponse,
  PersistedTranscriptEntry,
  TranscribeResponse,
  TranscribeSessionRecord,
  TranscriptLine,
  VocabItem,
} from '@/src/lib/transcribe/types'
import {
  audioExtensionForMime,
  encodeSpeechAudioBlob,
} from '@/src/lib/transcribe/encodeAudio'
import {
  VAD_SAMPLE_RATE,
  splitAudioForMaxDuration,
} from '@/src/lib/transcribe/wav'
import {
  blueButton,
  chip,
  focusRing,
  periodPillOff,
  periodPillOn,
  surfaceCard,
} from '../components/common/classes'
import InfoPopup from '../components/common/InfoPopup'
import { type AudioInputSource, useJapaneseVad } from './useJapaneseVad'

const STORAGE_KEY = 'transcribe_session_v1'

interface FeedEntry {
  id: string
  status: 'pending' | 'done' | 'error'
  durationSec: number
  timestamp: string
  lines: TranscriptLine[]
  usedFreeTier?: boolean
  hasAudio?: boolean
  error?: string
  audioBlob?: Blob
  recentContext?: string[]
}

interface PersistedSession {
  savedSessionId?: string | null
  sessionTitle: string
  createdAt: string
  docId: string | null
  docUrl: string | null
  lastExportedCount: number
  vocabItems?: VocabItem[]
  meetingMode?: boolean
  meetingSummary?: MeetingSummary | null
  summarizedLineCount?: number
  entries: PersistedTranscriptEntry[]
}

function makeDefaultSessionTitle() {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const hh = String(now.getHours()).padStart(2, '0')
  const min = String(now.getMinutes()).padStart(2, '0')
  return `Japanese Practice ${yyyy}-${mm}-${dd} ${hh}:${min}`
}

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export default function TranscribeClient() {
  const t = useTranslations('TranscribePage')

  const [savedSessionId, setSavedSessionId] = useState<string | null>(null)
  const [sessionTitle, setSessionTitle] = useState<string>(
    makeDefaultSessionTitle
  )
  const [createdAt, setCreatedAt] = useState<string>(() =>
    new Date().toISOString()
  )
  const [entries, setEntries] = useState<FeedEntry[]>([])
  const [docId, setDocId] = useState<string | null>(null)
  const [docUrl, setDocUrl] = useState<string | null>(null)
  const [lastExportedCount, setLastExportedCount] = useState(0)
  const [savingGdoc, setSavingGdoc] = useState(false)
  const [vocabItems, setVocabItems] = useState<VocabItem[]>([])
  const [includeVocabInGdoc, setIncludeVocabInGdoc] = useState(true)
  const [vocabExported, setVocabExported] = useState(false)
  const [extractingVocab, setExtractingVocab] = useState(false)
  const [meetingMode, setMeetingMode] = useState(false)
  const [meetingSummary, setMeetingSummary] = useState<MeetingSummary | null>(
    null
  )
  const [summarizedLineCount, setSummarizedLineCount] = useState(0)
  const [summarizingMeeting, setSummarizingMeeting] = useState(false)
  const [meetingError, setMeetingError] = useState<string | null>(null)
  const [meetingSummaryExported, setMeetingSummaryExported] = useState(false)
  const [mobileMeetingTab, setMobileMeetingTab] = useState<
    'transcript' | 'summary'
  >('transcript')
  const [decodingUpload, setDecodingUpload] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{
    current: number
    total: number
  } | null>(null)
  const [savingSession, setSavingSession] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [savedSessions, setSavedSessions] = useState<TranscribeSessionRecord[]>(
    []
  )
  const [historySearch, setHistorySearch] = useState('')
  const [toast, setToast] = useState<{
    message: string
    tone: 'ok' | 'err'
  } | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [audioSource, setAudioSource] = useState<AudioInputSource>('mic')
  const [tabAudioSupported, setTabAudioSupported] = useState(false)
  const [playingEntryId, setPlayingEntryId] = useState<string | null>(null)

  const feedEndRef = useRef<HTMLDivElement | null>(null)
  const isNearBottomRef = useRef(true)
  const entriesRef = useRef<FeedEntry[]>(entries)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const uploadAbortRef = useRef<AbortController | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const activeObjectUrlRef = useRef<string | null>(null)
  const autoPausedVadRef = useRef(false)
  const meetingAbortRef = useRef<AbortController | null>(null)
  const failedSummaryCountRef = useRef<number | null>(null)

  useEffect(() => {
    entriesRef.current = entries
  }, [entries])

  // Restore finalized session from localStorage after mount
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as PersistedSession
          if (Array.isArray(parsed.entries)) {
            setSavedSessionId(parsed.savedSessionId ?? null)
            setSessionTitle(parsed.sessionTitle || makeDefaultSessionTitle())
            setCreatedAt(parsed.createdAt || new Date().toISOString())
            setDocId(parsed.docId ?? null)
            setDocUrl(parsed.docUrl ?? null)
            setLastExportedCount(parsed.lastExportedCount ?? 0)
            setVocabItems(
              Array.isArray(parsed.vocabItems) ? parsed.vocabItems : []
            )
            setMeetingMode(Boolean(parsed.meetingMode))
            setMeetingSummary(parsed.meetingSummary ?? null)
            setSummarizedLineCount(
              typeof parsed.summarizedLineCount === 'number'
                ? parsed.summarizedLineCount
                : 0
            )
            setEntries(
              parsed.entries.map((item) => ({
                id: item.id,
                status: 'done',
                durationSec: item.durationSec,
                timestamp: item.timestamp,
                lines: item.lines,
                usedFreeTier: item.usedFreeTier,
                hasAudio: item.hasAudio,
              }))
            )
          }
        }
      } catch {
        // Ignore corrupt localStorage data
      } finally {
        setHydrated(true)
      }
      setTabAudioSupported(
        typeof navigator !== 'undefined' &&
          Boolean(navigator.mediaDevices) &&
          'getDisplayMedia' in navigator.mediaDevices
      )
    })
    return () => cancelAnimationFrame(frameId)
  }, [])

  // Persist finalized lines to localStorage
  useEffect(() => {
    if (!hydrated) return
    const finalized: PersistedSession = {
      savedSessionId,
      sessionTitle,
      createdAt,
      docId,
      docUrl,
      lastExportedCount,
      ...(vocabItems.length > 0 ? { vocabItems } : {}),
      ...(meetingMode ? { meetingMode: true } : {}),
      ...(meetingSummary ? { meetingSummary } : {}),
      ...(summarizedLineCount > 0 ? { summarizedLineCount } : {}),
      entries: entries
        .filter((e) => e.status === 'done' && e.lines.length > 0)
        .map((e) => ({
          id: e.id,
          timestamp: e.timestamp,
          durationSec: e.durationSec,
          lines: e.lines,
          usedFreeTier: e.usedFreeTier,
          ...(e.hasAudio ? { hasAudio: true } : {}),
        })),
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(finalized))
    } catch {
      // Ignore storage quota errors
    }
  }, [
    createdAt,
    docId,
    docUrl,
    entries,
    hydrated,
    lastExportedCount,
    meetingMode,
    meetingSummary,
    savedSessionId,
    sessionTitle,
    summarizedLineCount,
    vocabItems,
  ])

  const showToast = useCallback((message: string, tone: 'ok' | 'err') => {
    setToast({ message, tone })
  }, [])

  useEffect(() => {
    if (!historyOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setHistoryOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [historyOpen])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const uploadSegment = useCallback(
    async (
      entryId: string,
      audioBlob: Blob,
      recentContext: string[],
      signal?: AbortSignal
    ): Promise<boolean> => {
      const formData = new FormData()
      const ext = audioExtensionForMime(audioBlob.type || 'audio/wav')
      formData.append('audio', audioBlob, `speech.${ext}`)
      if (recentContext.length > 0) {
        formData.append('recentContext', JSON.stringify(recentContext))
      }

      try {
        const res = await fetch('/api/transcribe', {
          method: 'POST',
          body: formData,
          signal,
        })

        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as {
            error?: string
          } | null
          throw new Error(errBody?.error || t('errors.transcribeFailed'))
        }

        const data = (await res.json()) as TranscribeResponse
        if (!data.lines || data.lines.length === 0) {
          setEntries((prev) => prev.filter((item) => item.id !== entryId))
          return true
        }

        setEntries((prev) =>
          prev.map((item) =>
            item.id === entryId
              ? {
                  ...item,
                  status: 'done',
                  lines: data.lines,
                  usedFreeTier: data.usedFreeTier,
                  hasAudio: false,
                  error: undefined,
                  audioBlob: undefined,
                  recentContext: undefined,
                }
              : item
          )
        )

        // Persist audio clip to IndexedDB asynchronously so transcript lines render immediately.
        void saveAudioClip(entryId, audioBlob).then((savedAudio) => {
          if (!savedAudio) return
          setEntries((prev) =>
            prev.map((item) =>
              item.id === entryId ? { ...item, hasAudio: true } : item
            )
          )
        })
        return true
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setEntries((prev) => prev.filter((item) => item.id !== entryId))
          return false
        }
        const message =
          err instanceof Error ? err.message : t('errors.transcribeFailed')
        setEntries((prev) =>
          prev.map((item) =>
            item.id === entryId
              ? {
                  ...item,
                  status: 'error',
                  error: message,
                }
              : item
          )
        )
        return false
      }
    },
    [t]
  )

  const handleSpeechSegment = useCallback(
    (audio: Float32Array) => {
      const chunks = splitAudioForMaxDuration(audio, VAD_SAMPLE_RATE)
      if (chunks.length === 0) return

      const recentContext = entriesRef.current
        .filter((e) => e.status === 'done')
        .flatMap((e) => e.lines.map((l) => l.japanese))
        .filter(Boolean)
        .slice(-3)

      void (async () => {
        const encodedBlobs = await Promise.all(
          chunks.map((chunk) => encodeSpeechAudioBlob(chunk, VAD_SAMPLE_RATE))
        )

        const newEntries: FeedEntry[] = chunks.map((chunk, idx) => ({
          id: createId(),
          status: 'pending',
          durationSec: Math.max(0.1, chunk.length / VAD_SAMPLE_RATE),
          timestamp: new Date().toISOString(),
          lines: [],
          audioBlob: encodedBlobs[idx],
          recentContext,
        }))

        setEntries((prev) => [...prev, ...newEntries])

        for (const entry of newEntries) {
          if (entry.audioBlob) {
            void uploadSegment(entry.id, entry.audioBlob, recentContext)
          }
        }
      })()
    },
    [uploadSegment]
  )

  const speechDotRef = useRef<HTMLSpanElement | null>(null)
  const handleSpeechLevel = useCallback((level: number) => {
    const dot = speechDotRef.current
    if (!dot) return
    dot.style.transform =
      level > 0 ? `scale(${1 + Math.min(0.6, level * 0.6)})` : ''
  }, [])

  const { status, errorMessage, wakeLockSupported, start, pause, stop } =
    useJapaneseVad({
      source: audioSource,
      onSpeechSegment: handleSpeechSegment,
      onSpeechLevel: handleSpeechLevel,
    })

  // Track whether the user is currently near the bottom of the page so
  // incoming translations don't hijack scroll when reading earlier lines.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const NEAR_BOTTOM_PX = 160
    const onScroll = () => {
      const distanceFromBottom =
        document.documentElement.scrollHeight -
        (window.scrollY + window.innerHeight)
      isNearBottomRef.current = distanceFromBottom <= NEAR_BOTTOM_PX
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Auto-scroll to the latest translation only when the user is already at the bottom
  useEffect(() => {
    if (typeof window === 'undefined' || entries.length === 0) return
    if (!isNearBottomRef.current) return
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [entries])

  const finalizedLines = useMemo(
    () =>
      entries
        .filter((e) => e.status === 'done')
        .flatMap((e) =>
          e.lines.map((line) => ({
            ...line,
            timestamp: e.timestamp,
          }))
        ),
    [entries]
  )

  const englishLines = useMemo(
    () =>
      finalizedLines
        .map((line) => line.english.trim())
        .filter((text) => text.length > 0),
    [finalizedLines]
  )

  const effectiveSummarizedCount = Math.min(
    summarizedLineCount,
    englishLines.length
  )

  // Rolling auto-update for Meeting Mode: sends only new English lines since
  // the last update plus the previous rolling summary so long discussions stay
  // coherent without re-sending the entire transcript.
  useEffect(() => {
    if (!meetingMode) return
    if (summarizingMeeting) return

    const pendingCount = englishLines.length - effectiveSummarizedCount
    if (pendingCount <= 0) return
    if (failedSummaryCountRef.current === englishLines.length) return

    // Fast 2.5s debounce once 4+ new lines arrive; 25s quiet timer for 1–3 lines
    // so slow discussions still auto-refresh without waiting forever.
    const delayMs = pendingCount >= 4 ? 2_500 : 25_000
    const targetCount = englishLines.length
    const newLines = englishLines.slice(effectiveSummarizedCount, targetCount)

    const timerId = window.setTimeout(() => {
      const controller = new AbortController()
      meetingAbortRef.current?.abort()
      meetingAbortRef.current = controller
      setSummarizingMeeting(true)
      setMeetingError(null)

      void (async () => {
        try {
          const res = await fetch('/api/transcribe/meeting-summary', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              newLines,
              previousSummary: meetingSummary,
            }),
            signal: controller.signal,
          })

          const data = (await res.json().catch(() => null)) as
            MeetingSummaryResponse | { error?: string } | null

          if (!res.ok || !data || !('summary' in data)) {
            throw new Error(
              (data && 'error' in data && data.error) ||
                t('meeting.errorFallback')
            )
          }

          failedSummaryCountRef.current = null
          setMeetingSummary(data.summary)
          setSummarizedLineCount(targetCount)
          setMeetingSummaryExported(false)
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return
          failedSummaryCountRef.current = targetCount
          setMeetingError(
            err instanceof Error ? err.message : t('meeting.errorFallback')
          )
        } finally {
          setSummarizingMeeting(false)
          if (meetingAbortRef.current === controller) {
            meetingAbortRef.current = null
          }
        }
      })()
    }, delayMs)

    return () => window.clearTimeout(timerId)
  }, [
    effectiveSummarizedCount,
    englishLines,
    meetingMode,
    meetingSummary,
    summarizingMeeting,
    t,
  ])

  useEffect(() => {
    return () => {
      meetingAbortRef.current?.abort()
    }
  }, [])

  const anyPending = entries.some((e) => e.status === 'pending')
  const usedFreeTierAny = entries.some((e) => e.usedFreeTier)

  const stopPlayback = useCallback(
    (resumeVad = true) => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.currentTime = 0
        audioRef.current.onended = null
        audioRef.current.onerror = null
        audioRef.current.removeAttribute('src')
      }
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current)
        activeObjectUrlRef.current = null
      }
      setPlayingEntryId(null)
      if (resumeVad && autoPausedVadRef.current) {
        autoPausedVadRef.current = false
        void start()
      }
    },
    [start]
  )

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.onended = null
        audioRef.current.onerror = null
      }
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current)
        activeObjectUrlRef.current = null
      }
    }
  }, [])

  const handleTogglePlay = async (entryId: string) => {
    if (playingEntryId === entryId) {
      stopPlayback(true)
      return
    }

    stopPlayback(false)

    if (
      audioSource === 'mic' &&
      (status === 'listening' || status === 'speaking')
    ) {
      autoPausedVadRef.current = true
      await pause()
    }

    const blob = await getAudioClip(entryId)
    if (!blob) {
      setEntries((prev) =>
        prev.map((item) =>
          item.id === entryId ? { ...item, hasAudio: false } : item
        )
      )
      showToast(t('errors.audioUnavailable'), 'err')
      if (autoPausedVadRef.current) {
        autoPausedVadRef.current = false
        void start()
      }
      return
    }

    const url = URL.createObjectURL(blob)
    activeObjectUrlRef.current = url

    const audio = new Audio(url)
    audio.onended = () => stopPlayback(true)
    audio.onerror = () => stopPlayback(true)
    audioRef.current = audio
    setPlayingEntryId(entryId)

    try {
      await audio.play()
    } catch {
      stopPlayback(true)
    }
  }

  const handleRetry = (entry: FeedEntry) => {
    if (!entry.audioBlob) return
    setEntries((prev) =>
      prev.map((item) =>
        item.id === entry.id
          ? { ...item, status: 'pending', error: undefined }
          : item
      )
    )
    void uploadSegment(entry.id, entry.audioBlob, entry.recentContext ?? [])
  }

  const handleDismiss = (id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id))
  }

  const handleDeleteLine = (entryId: string, lineIndex: number) => {
    const target = entries.find((item) => item.id === entryId)
    const willRemoveEntry = Boolean(target && target.lines.length <= 1)

    if (willRemoveEntry) {
      if (playingEntryId === entryId) {
        stopPlayback(true)
      }
      void deleteAudioClip(entryId)
    }

    setEntries((prev) =>
      prev
        .map((item) => {
          if (item.id !== entryId) return item
          const nextLines = item.lines.filter((_, idx) => idx !== lineIndex)
          return { ...item, lines: nextLines }
        })
        .filter((item) => item.status !== 'done' || item.lines.length > 0)
    )
  }

  const handleCancelUpload = () => {
    uploadAbortRef.current?.abort()
    uploadAbortRef.current = null
    setDecodingUpload(false)
    setUploadProgress(null)
  }

  const handleAudioFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const controller = new AbortController()
    uploadAbortRef.current = controller
    setDecodingUpload(true)
    setUploadProgress(null)

    try {
      const segments = await chunkAudioFile(file, controller.signal)
      setDecodingUpload(false)

      if (controller.signal.aborted) return
      if (segments.length === 0) {
        showToast(t('errors.noSpeechInFile'), 'err')
        return
      }

      setUploadProgress({ current: 0, total: segments.length })

      for (let i = 0; i < segments.length; i += 1) {
        if (controller.signal.aborted) break
        setUploadProgress({ current: i + 1, total: segments.length })

        const recentContext = entriesRef.current
          .filter((e) => e.status === 'done')
          .flatMap((e) => e.lines.map((l) => l.japanese))
          .filter(Boolean)
          .slice(-3)

        const segment = segments[i]
        const entryId = createId()
        const audioBlob = await encodeSpeechAudioBlob(
          segment.samples,
          VAD_SAMPLE_RATE
        )

        const newEntry: FeedEntry = {
          id: entryId,
          status: 'pending',
          durationSec: segment.durationSec,
          timestamp: new Date().toISOString(),
          lines: [],
          audioBlob,
          recentContext,
        }

        setEntries((prev) => [...prev, newEntry])
        await uploadSegment(
          entryId,
          audioBlob,
          recentContext,
          controller.signal
        )
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        showToast(
          err instanceof Error ? err.message : t('errors.uploadFailed'),
          'err'
        )
      }
    } finally {
      setDecodingUpload(false)
      setUploadProgress(null)
      if (uploadAbortRef.current === controller) {
        uploadAbortRef.current = null
      }
    }
  }

  const handleExtractVocab = async () => {
    if (finalizedLines.length === 0 || extractingVocab) return
    setExtractingVocab(true)
    try {
      const res = await fetch('/api/transcribe/vocab', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lines: finalizedLines }),
      })

      const data = (await res.json().catch(() => null)) as
        ExtractVocabResponse | { error?: string } | null

      if (!res.ok || !data || !('items' in data)) {
        throw new Error(
          (data && 'error' in data && data.error) || t('errors.vocabFailed')
        )
      }

      setVocabItems(data.items)
      setVocabExported(false)
      if (data.items.length === 0) {
        showToast(t('vocab.empty'), 'err')
      } else {
        showToast(t('vocab.extractedToast', { count: data.items.length }), 'ok')
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('errors.vocabFailed'),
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
    const slug = (sessionTitle || 'vocab')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    link.href = url
    link.download = `${slug || 'transcribe'}-anki.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleSaveSession = async () => {
    const finalizedEntries: PersistedTranscriptEntry[] = entries
      .filter((e) => e.status === 'done' && e.lines.length > 0)
      .map((e) => ({
        id: e.id,
        timestamp: e.timestamp,
        durationSec: e.durationSec,
        lines: e.lines,
        usedFreeTier: e.usedFreeTier,
      }))

    if (finalizedEntries.length === 0 || savingSession) return
    setSavingSession(true)
    try {
      const res = await fetch('/api/transcribe/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: savedSessionId,
          title: sessionTitle,
          entries: finalizedEntries,
          docId,
          docUrl,
          vocabItems: vocabItems.length > 0 ? vocabItems : null,
          createdAt,
        }),
      })

      const data = (await res.json().catch(() => null)) as {
        session?: TranscribeSessionRecord
        error?: string
      } | null

      if (!res.ok || !data?.session) {
        throw new Error(data?.error || t('errors.sessionSaveFailed'))
      }

      setSavedSessionId(data.session.id)
      showToast(t('history.savedToast'), 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('errors.sessionSaveFailed'),
        'err'
      )
    } finally {
      setSavingSession(false)
    }
  }

  const handleOpenHistory = async () => {
    setHistoryOpen(true)
    setHistoryLoading(true)
    try {
      const res = await fetch('/api/transcribe/sessions')
      const data = (await res.json().catch(() => null)) as {
        sessions?: TranscribeSessionRecord[]
        error?: string
      } | null

      if (!res.ok || !data?.sessions) {
        throw new Error(data?.error || t('errors.historyLoadFailed'))
      }
      setSavedSessions(data.sessions)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('errors.historyLoadFailed'),
        'err'
      )
    } finally {
      setHistoryLoading(false)
    }
  }

  const handleLoadSession = (session: TranscribeSessionRecord) => {
    if (entries.length > 0 && !window.confirm(t('history.confirmLoad'))) {
      return
    }
    stopPlayback(true)
    void clearAudioClips()
    setSavedSessionId(session.id)
    setSessionTitle(session.title)
    setCreatedAt(session.createdAt)
    setDocId(session.docId)
    setDocUrl(session.docUrl)
    setLastExportedCount(0)
    setVocabItems(session.vocabItems ?? [])
    meetingAbortRef.current?.abort()
    failedSummaryCountRef.current = null
    setMeetingSummary(null)
    setSummarizedLineCount(0)
    setMeetingError(null)
    setMeetingSummaryExported(false)
    setEntries(
      session.entries.map((item) => ({
        id: item.id,
        status: 'done',
        durationSec: item.durationSec,
        timestamp: item.timestamp,
        lines: item.lines,
        usedFreeTier: item.usedFreeTier,
        hasAudio: false,
      }))
    )
    setHistoryOpen(false)
    showToast(t('history.loadedToast'), 'ok')
  }

  const handleDeleteSession = async (id: string) => {
    if (!window.confirm(t('history.confirmDelete'))) return
    try {
      const res = await fetch(`/api/transcribe/sessions/${id}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string
        } | null
        throw new Error(data?.error || t('errors.sessionDeleteFailed'))
      }
      setSavedSessions((prev) => prev.filter((item) => item.id !== id))
      if (savedSessionId === id) {
        setSavedSessionId(null)
      }
      showToast(t('history.deletedToast'), 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('errors.sessionDeleteFailed'),
        'err'
      )
    }
  }

  const handleNewSession = (skipConfirm = false) => {
    if (
      !skipConfirm &&
      entries.length > 0 &&
      !window.confirm(t('controls.confirmClear'))
    ) {
      return
    }
    handleCancelUpload()
    stopPlayback(true)
    void clearAudioClips()
    setSavedSessionId(null)
    setEntries([])
    setVocabItems([])
    setVocabExported(false)
    meetingAbortRef.current?.abort()
    failedSummaryCountRef.current = null
    setMeetingSummary(null)
    setSummarizedLineCount(0)
    setMeetingError(null)
    setMeetingSummaryExported(false)
    setSessionTitle(makeDefaultSessionTitle())
    setCreatedAt(new Date().toISOString())
    setDocId(null)
    setDocUrl(null)
    setLastExportedCount(0)
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore
    }
  }

  const handleSaveGdoc = async () => {
    if (finalizedLines.length === 0 || savingGdoc) return
    const linesToSend = docId
      ? finalizedLines.slice(lastExportedCount)
      : finalizedLines

    const vocabToSend =
      includeVocabInGdoc && vocabItems.length > 0 && !vocabExported
        ? vocabItems
        : undefined

    const summaryToSend =
      meetingSummary && !meetingSummaryExported ? meetingSummary : undefined

    if (docId && linesToSend.length === 0 && !vocabToSend && !summaryToSend) {
      showToast(t('gdocNothingNew'), 'ok')
      return
    }

    setSavingGdoc(true)
    try {
      const res = await fetch('/api/export/gdoc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sessionTitle,
          createdAt,
          lines: linesToSend,
          vocabItems: vocabToSend,
          meetingSummary: summaryToSend,
          docId,
        }),
      })

      const data = (await res.json().catch(() => null)) as
        ExportGdocResponse | { error?: string } | null

      if (!res.ok || !data || !('ok' in data)) {
        throw new Error(
          (data && 'error' in data && data.error) || t('errors.gdocFailed')
        )
      }

      setDocId(data.docId)
      setDocUrl(data.docUrl)
      if (data.docTitle) {
        setSessionTitle(data.docTitle)
      }
      setLastExportedCount(finalizedLines.length)
      if (vocabToSend) {
        setVocabExported(true)
      }
      if (summaryToSend) {
        setMeetingSummaryExported(true)
      }
      showToast(data.appended ? t('appendedGdoc') : t('savedGdoc'), 'ok')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('errors.gdocFailed'),
        'err'
      )
    } finally {
      setSavingGdoc(false)
    }
  }

  const handleShareNotes = async () => {
    if (finalizedLines.length === 0 && !meetingSummary) return
    const text = formatLinesForNotes(
      sessionTitle,
      finalizedLines,
      includeVocabInGdoc ? vocabItems : undefined,
      meetingSummary
    )

    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: sessionTitle,
          text,
        })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return
        }
      }
    }

    try {
      await navigator.clipboard.writeText(text)
      showToast(t('copiedNotes'), 'ok')
    } catch {
      showToast(t('errors.gdocFailed'), 'err')
    }
  }

  const filteredSavedSessions = useMemo(() => {
    const q = historySearch.trim().toLowerCase()
    if (!q) return savedSessions
    return savedSessions.filter((session) => {
      if (session.title.toLowerCase().includes(q)) return true
      return session.entries.some((entry) =>
        entry.lines.some(
          (line) =>
            line.japanese.toLowerCase().includes(q) ||
            line.romaji.toLowerCase().includes(q) ||
            line.english.toLowerCase().includes(q)
        )
      )
    })
  }, [historySearch, savedSessions])

  const statusLabel = decodingUpload
    ? t('controls.decodingAudio')
    : uploadProgress
      ? t('controls.uploadingAudio', uploadProgress)
      : anyPending
        ? t('status.translating')
        : t(`status.${status}`)

  const isListeningOrSpeaking = status === 'listening' || status === 'speaking'
  const isUploadingFile = decodingUpload || uploadProgress !== null

  const handleCopyMeetingSummary = async () => {
    if (!meetingSummary) return
    const text = formatLinesForNotes(
      sessionTitle,
      [],
      undefined,
      meetingSummary
    )
    try {
      await navigator.clipboard.writeText(text)
      showToast(t('meeting.copiedToast'), 'ok')
    } catch {
      showToast(t('errors.gdocFailed'), 'err')
    }
  }

  return (
    <div
      className={`mx-auto flex w-full flex-col gap-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] transition-[max-width] duration-200 ${
        meetingMode ? 'max-w-6xl' : 'max-w-2xl'
      }`}
    >
      <header className={`${surfaceCard} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink sm:text-2xl">
              {t('title')}
            </h1>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              {t('subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {usedFreeTierAny ? (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-500/30">
                {t('freeTierBadge')}
              </span>
            ) : null}
            <button
              type="button"
              aria-pressed={meetingMode}
              onClick={() => {
                failedSummaryCountRef.current = null
                setMeetingMode((prev) => !prev)
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${focusRing} ${
                meetingMode ? periodPillOn : periodPillOff
              }`}
            >
              {t('meeting.toggle')}
            </button>
            <button
              type="button"
              onClick={() => {
                void handleOpenHistory()
              }}
              className={`${chip} text-xs`}
            >
              {t('controls.history')}
            </button>
            <button
              type="button"
              disabled={finalizedLines.length === 0 || savingSession}
              onClick={() => {
                void handleSaveSession()
              }}
              className={`${chip} text-xs disabled:opacity-45`}
            >
              {savingSession
                ? t('controls.savingSession')
                : t('controls.saveSession')}
            </button>
            <button
              type="button"
              onClick={() => handleNewSession(false)}
              className={`${chip} text-xs`}
            >
              {t('controls.newSession')}
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.m4a,.mp3,.wav,.ogg,.webm"
          className="hidden"
          onChange={(e) => {
            void handleAudioFileChange(e)
          }}
        />

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={finalizedLines.length === 0 || savingGdoc}
            onClick={() => {
              void handleSaveGdoc()
            }}
            className={`rounded-full px-4 py-2 text-xs font-medium transition disabled:opacity-45 sm:text-sm ${blueButton} ${focusRing}`}
          >
            {savingGdoc ? t('controls.savingGdoc') : t('controls.saveGdoc')}
          </button>

          <button
            type="button"
            disabled={finalizedLines.length === 0}
            onClick={() => {
              void handleShareNotes()
            }}
            className={`rounded-full bg-raised px-4 py-2 text-xs font-medium text-ink ring-1 ring-raised transition hover:ring-accent disabled:opacity-45 sm:text-sm ${focusRing}`}
          >
            {t('controls.shareNotes')}
          </button>

          <button
            type="button"
            disabled={finalizedLines.length === 0 || extractingVocab}
            onClick={() => {
              void handleExtractVocab()
            }}
            className={`rounded-full bg-raised px-4 py-2 text-xs font-medium text-ink ring-1 ring-raised transition hover:ring-accent disabled:opacity-45 sm:text-sm ${focusRing}`}
          >
            {extractingVocab
              ? t('controls.extractingVocab')
              : t('controls.extractVocab')}
          </button>

          <button
            type="button"
            disabled={
              isListeningOrSpeaking || status === 'loading' || isUploadingFile
            }
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-full bg-raised px-4 py-2 text-xs font-medium text-ink ring-1 ring-raised transition hover:ring-accent disabled:opacity-45 sm:text-sm ${focusRing}`}
          >
            {t('controls.uploadAudio')}
          </button>

          <button
            type="button"
            disabled={entries.length === 0 && !isUploadingFile}
            onClick={() => handleNewSession(true)}
            className={`rounded-full bg-raised px-4 py-2 text-xs font-medium text-down ring-1 ring-raised transition hover:ring-down disabled:opacity-45 sm:text-sm ${focusRing}`}
          >
            {t('controls.resetAll')}
          </button>

          {docUrl ? (
            <a
              href={docUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`ml-auto text-xs font-medium text-accent-text underline underline-offset-4 ${focusRing}`}
            >
              {t('openDoc')} ↗
            </a>
          ) : null}
        </div>

        {isUploadingFile ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2 text-xs ring-1 ring-raised">
            <span className="text-ink">
              {decodingUpload
                ? t('controls.decodingAudio')
                : uploadProgress
                  ? t('controls.uploadingAudio', uploadProgress)
                  : null}
            </span>
            <button
              type="button"
              onClick={handleCancelUpload}
              className={`rounded-full bg-raised px-2.5 py-1 text-xs font-medium text-down hover:ring-1 hover:ring-down ${focusRing}`}
            >
              {t('controls.cancelUpload')}
            </button>
          </div>
        ) : null}

        {tabAudioSupported ? (
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <span className="shrink-0 whitespace-nowrap text-xs text-muted">
              {t('source.label')}:
            </span>
            <div
              role="group"
              aria-label={t('source.label')}
              className="inline-flex items-center gap-1 rounded-full bg-canvas p-1 ring-1 ring-raised"
            >
              {(['mic', 'tab'] as const).map((mode) => {
                const selected = audioSource === mode
                const locked = status !== 'idle' && status !== 'error'
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={locked}
                    aria-pressed={selected}
                    onClick={() => setAudioSource(mode)}
                    className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                      selected ? periodPillOn : periodPillOff
                    } ${focusRing}`}
                  >
                    {t(`source.${mode}`)}
                  </button>
                )
              })}
            </div>
            <InfoPopup title={t('tabAudioGuide.title')}>
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
                <li>{t('tabAudioGuide.step1')}</li>
                <li>{t('tabAudioGuide.step2')}</li>
                <li>{t('tabAudioGuide.step3')}</li>
                <li>{t('tabAudioGuide.step4')}</li>
                <li>{t('tabAudioGuide.step5')}</li>
                <li>{t('tabAudioGuide.step6')}</li>
                <li>{t('tabAudioGuide.step7')}</li>
              </ol>
            </InfoPopup>
          </div>
        ) : null}

        {!wakeLockSupported ? (
          <p className="mt-2.5 text-xs text-muted">
            {t('wakeLockUnavailable')}
          </p>
        ) : null}

        {status === 'error' && errorMessage ? (
          <p className="mt-2.5 text-xs text-down">
            {audioSource === 'tab'
              ? errorMessage
              : `${t('errors.micPermission')} (${errorMessage})`}
          </p>
        ) : null}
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

      {meetingMode ? (
        <div
          role="tablist"
          aria-label={t('meeting.toggle')}
          className="inline-flex w-full rounded-xl bg-raised p-1 ring-1 ring-raised lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileMeetingTab === 'transcript'}
            onClick={() => setMobileMeetingTab('transcript')}
            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition ${focusRing} ${
              mobileMeetingTab === 'transcript'
                ? 'bg-accent text-white'
                : 'text-muted hover:text-ink'
            }`}
          >
            {t('meeting.tabTranscript')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileMeetingTab === 'summary'}
            onClick={() => setMobileMeetingTab('summary')}
            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition ${focusRing} ${
              mobileMeetingTab === 'summary'
                ? 'bg-accent text-white'
                : 'text-muted hover:text-ink'
            }`}
          >
            {t('meeting.tabSummary')}
            {summarizingMeeting ? ' · …' : ''}
          </button>
        </div>
      ) : null}

      <div
        className={
          meetingMode
            ? 'grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-5'
            : undefined
        }
      >
        <section
          aria-live="polite"
          className={`flex flex-col gap-3 ${
            meetingMode && mobileMeetingTab !== 'transcript'
              ? 'hidden lg:flex'
              : ''
          }`}
        >
          {entries.length === 0 ? (
            <div className={`${surfaceCard} p-6 text-center`}>
              <p className="text-base font-medium text-ink">
                {t('emptyTitle')}
              </p>
              <p className="mt-1.5 text-sm text-muted">{t('emptyBody')}</p>
            </div>
          ) : (
            entries.map((entry) => {
              if (entry.status === 'pending') {
                return (
                  <div
                    key={entry.id}
                    className={`${surfaceCard} flex items-center justify-between gap-3 p-4`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
                      <span className="text-sm text-muted">
                        {t('pendingLabel')}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-muted">
                      {entry.durationSec.toFixed(1)}s
                    </span>
                  </div>
                )
              }

              if (entry.status === 'error') {
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-red-500/10 p-4 ring-1 ring-red-500/30"
                  >
                    <p className="text-sm text-down">
                      {entry.error || t('errors.transcribeFailed')}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      {entry.audioBlob ? (
                        <button
                          type="button"
                          onClick={() => handleRetry(entry)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${blueButton} ${focusRing}`}
                        >
                          {t('controls.retry')}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDismiss(entry.id)}
                        className={`rounded-full bg-raised px-3.5 py-1.5 text-xs text-muted hover:text-ink ${focusRing}`}
                      >
                        {t('controls.dismiss')}
                      </button>
                    </div>
                  </div>
                )
              }

              return (
                <div key={entry.id} className={`${surfaceCard} space-y-3 p-4`}>
                  {entry.lines.map((line, idx) => {
                    const isEnglishPrimary =
                      line.language === 'en' && Boolean(line.english)
                    const hasJapanese = Boolean(line.japanese)
                    const primaryText = isEnglishPrimary
                      ? line.english
                      : line.japanese || line.english
                    return (
                      <div
                        key={`${entry.id}-${idx}`}
                        className={
                          idx > 0 ? 'border-t border-raised pt-3' : undefined
                        }
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 text-lg leading-snug font-medium text-ink">
                            {primaryText}
                          </p>
                          <button
                            type="button"
                            aria-label={t('controls.deleteLine')}
                            onClick={() => handleDeleteLine(entry.id, idx)}
                            className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md px-2 py-1 text-xs text-muted hover:bg-raised hover:text-ink sm:min-h-0 sm:min-w-0 ${focusRing}`}
                          >
                            ×
                          </button>
                        </div>
                        {isEnglishPrimary ? (
                          <>
                            {hasJapanese ? (
                              <p className="mt-1 text-sm text-muted">
                                {line.japanese}
                              </p>
                            ) : null}
                            {line.romaji ? (
                              <p className="mt-1 text-xs text-accent-text">
                                {line.romaji}
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {line.romaji ? (
                              <p className="mt-1 text-sm text-accent-text">
                                {line.romaji}
                              </p>
                            ) : null}
                            {hasJapanese && line.english ? (
                              <p className="mt-1 text-sm text-muted">
                                {line.english}
                              </p>
                            ) : null}
                          </>
                        )}
                      </div>
                    )
                  })}
                  {entry.hasAudio ? (
                    <div className="flex items-center pt-1">
                      <button
                        type="button"
                        aria-pressed={playingEntryId === entry.id}
                        aria-label={
                          playingEntryId === entry.id
                            ? t('controls.stopAudio')
                            : t('controls.playAudio')
                        }
                        onClick={() => {
                          void handleTogglePlay(entry.id)
                        }}
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:min-h-0 sm:px-3 sm:py-1 ${
                          playingEntryId === entry.id
                            ? 'bg-accent text-white'
                            : 'bg-raised text-muted ring-1 ring-raised hover:text-ink'
                        } ${focusRing}`}
                      >
                        <span aria-hidden="true">
                          {playingEntryId === entry.id ? '■' : '▶'}
                        </span>
                        <span>
                          {playingEntryId === entry.id
                            ? t('controls.stopAudio')
                            : `${t('controls.playAudio')} (${entry.durationSec.toFixed(1)}s)`}
                        </span>
                      </button>
                    </div>
                  ) : null}
                </div>
              )
            })
          )}
          <div
            ref={feedEndRef}
            className="scroll-mb-[calc(6.5rem+env(safe-area-inset-bottom))]"
          />
        </section>

        {meetingMode ? (
          <aside
            aria-label={t('meeting.title')}
            className={`${surfaceCard} flex flex-col gap-4 p-4 sm:p-5 lg:sticky lg:top-4 ${
              mobileMeetingTab !== 'summary' ? 'hidden lg:flex' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-ink">
                  {t('meeting.title')}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {summarizingMeeting
                    ? t('meeting.updating')
                    : effectiveSummarizedCount > 0
                      ? t('meeting.synced', { count: effectiveSummarizedCount })
                      : t('meeting.subtitle')}
                </p>
              </div>
              {meetingSummary ? (
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyMeetingSummary()
                  }}
                  className={`${chip} shrink-0 text-xs`}
                >
                  {t('meeting.copy')}
                </button>
              ) : null}
            </div>

            {meetingError ? (
              <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-down ring-1 ring-red-500/30">
                {meetingError}
              </p>
            ) : null}

            {!meetingSummary ? (
              <div className="rounded-xl bg-raised/60 p-4 text-xs leading-relaxed text-muted">
                {summarizingMeeting ? (
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
                    <span>{t('meeting.updating')}</span>
                  </div>
                ) : (
                  t('meeting.empty')
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div>
                  <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                    {t('meeting.currentIssue')}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink">
                    {meetingSummary.currentIssue}
                  </p>
                </div>

                {meetingSummary.keyPoints.length > 0 ? (
                  <div className="border-t border-raised pt-3">
                    <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                      {t('meeting.keyPoints')}
                    </h3>
                    <ul className="mt-1.5 space-y-1.5 text-sm leading-snug text-ink">
                      {meetingSummary.keyPoints.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="border-t border-raised pt-3">
                  <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                    {t('meeting.nextSteps')}
                  </h3>
                  {meetingSummary.nextSteps.length > 0 ? (
                    <ul className="mt-1.5 space-y-2 text-sm leading-snug text-ink">
                      {meetingSummary.nextSteps.map((step, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg bg-raised/60 px-3 py-2"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            {step.owner ? (
                              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent-text">
                                {step.owner}
                              </span>
                            ) : null}
                            <span>{step.action}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-xs text-muted">
                      {t('meeting.noNextSteps')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </aside>
        ) : null}
      </div>

      {vocabItems.length > 0 ? (
        <section
          aria-label={t('vocab.title')}
          className={`${surfaceCard} p-4 sm:p-5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink sm:text-lg">
              {t('vocab.title')} ({vocabItems.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={includeVocabInGdoc}
                  onChange={(e) => setIncludeVocabInGdoc(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-accent"
                />
                <span>{t('controls.includeVocabInGdoc')}</span>
              </label>
              <button
                type="button"
                onClick={handleDownloadAnkiCsv}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${blueButton} ${focusRing}`}
              >
                {t('controls.downloadAnki')}
              </button>
              <button
                type="button"
                onClick={() => setVocabItems([])}
                className={`${chip} text-xs`}
              >
                {t('controls.clearVocab')}
              </button>
            </div>
          </div>

          <ul className="mt-3 space-y-2.5">
            {vocabItems.map((item, index) => (
              <li
                key={`${item.term}-${index}`}
                className="rounded-xl bg-canvas p-3 ring-1 ring-raised"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-base font-semibold text-ink">
                      {item.term}
                    </span>
                    {item.reading ? (
                      <span className="text-xs text-accent">
                        {item.reading}
                      </span>
                    ) : null}
                  </div>
                  {item.level ? (
                    <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-medium text-muted">
                      {item.level}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-ink">{item.meaning}</p>
                {item.exampleSentence ? (
                  <p className="mt-1 text-xs text-muted">
                    “{item.exampleSentence}”
                  </p>
                ) : null}
                {item.note ? (
                  <p className="mt-1 text-xs text-muted">{item.note}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {historyOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('history.title')}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setHistoryOpen(false)
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div
            className={`${surfaceCard} flex max-h-[82vh] w-full max-w-lg flex-col p-4 sm:p-5`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-ink">
                {t('history.title')}
              </h2>
              <button
                type="button"
                aria-label={t('controls.closeHistory')}
                onClick={() => setHistoryOpen(false)}
                className={`rounded-md px-2 py-1 text-sm text-muted hover:bg-raised hover:text-ink ${focusRing}`}
              >
                ×
              </button>
            </div>

            <input
              type="search"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder={t('history.searchPlaceholder')}
              className={`mt-3 w-full rounded-xl bg-canvas px-3 py-2 text-sm text-ink ring-1 ring-raised placeholder:text-muted ${focusRing}`}
            />

            <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
              {historyLoading ? (
                <p className="py-6 text-center text-sm text-muted">
                  {t('history.loading')}
                </p>
              ) : filteredSavedSessions.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">
                  {t('history.empty')}
                </p>
              ) : (
                filteredSavedSessions.map((session) => {
                  const lineCount = session.entries.reduce(
                    (sum, entry) => sum + entry.lines.length,
                    0
                  )
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-canvas p-3 ring-1 ring-raised"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {session.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {new Date(session.updatedAt).toLocaleString()} ·{' '}
                          {t('history.linesCount', { count: lineCount })}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLoadSession(session)}
                          className={`rounded-full px-3 py-1 text-xs font-medium ${blueButton} ${focusRing}`}
                        >
                          {t('controls.loadSession')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void handleDeleteSession(session.id)
                          }}
                          className={`rounded-full bg-raised px-2.5 py-1 text-xs text-down ring-1 ring-raised hover:ring-down ${focusRing}`}
                        >
                          {t('controls.deleteSession')}
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Sticky thumb-friendly iPhone control bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-raised bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              ref={speechDotRef}
              aria-hidden="true"
              className={`h-3 w-3 shrink-0 rounded-full transition-transform ${
                status === 'speaking'
                  ? 'scale-125 bg-emerald-400'
                  : isListeningOrSpeaking
                    ? 'bg-accent'
                    : status === 'interrupted' || status === 'error'
                      ? 'bg-down'
                      : 'bg-muted/50'
              }`}
            />
            <span className="truncate text-xs font-medium text-ink sm:text-sm">
              {statusLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-label={t('controls.scrollTop')}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className={`rounded-full bg-raised px-3 py-2.5 text-xs font-medium text-muted ring-1 ring-raised transition hover:text-ink ${focusRing}`}
            >
              ↑ {t('controls.scrollTop')}
            </button>

            {status === 'idle' || status === 'error' ? (
              <button
                type="button"
                onClick={() => {
                  void start()
                }}
                className={`rounded-full px-5 py-2.5 text-sm font-medium ${blueButton} ${focusRing}`}
              >
                {t('controls.start')}
              </button>
            ) : status === 'loading' ? (
              <button
                type="button"
                disabled
                className="rounded-full bg-raised px-5 py-2.5 text-sm font-medium text-muted opacity-70"
              >
                {t('status.loading')}
              </button>
            ) : status === 'paused' || status === 'interrupted' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void start()
                  }}
                  className={`rounded-full px-5 py-2.5 text-sm font-medium ${blueButton} ${focusRing}`}
                >
                  {t('controls.resume')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void stop()
                  }}
                  className={`rounded-full bg-raised px-4 py-2.5 text-sm font-medium text-ink ring-1 ring-raised ${focusRing}`}
                >
                  {t('controls.stop')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void pause()
                  }}
                  className={`rounded-full bg-raised px-4 py-2.5 text-sm font-medium text-ink ring-1 ring-raised ${focusRing}`}
                >
                  {t('controls.pause')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void stop()
                  }}
                  className={`rounded-full bg-red-600/90 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-500 ${focusRing}`}
                >
                  {t('controls.stop')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
