'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  clearAudioClips,
  deleteAudioClip,
  getAudioClip,
  saveAudioClip,
} from '@/src/lib/transcribe/audioStore'
import { formatLinesForNotes } from '@/src/lib/transcribe/formatNotes'
import type {
  ExportGdocResponse,
  TranscribeResponse,
  TranscriptLine,
} from '@/src/lib/transcribe/types'
import {
  VAD_SAMPLE_RATE,
  encodeWavBlob,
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
  sessionTitle: string
  createdAt: string
  docId: string | null
  docUrl: string | null
  lastExportedCount: number
  entries: Array<{
    id: string
    timestamp: string
    durationSec: number
    lines: TranscriptLine[]
    usedFreeTier?: boolean
    hasAudio?: boolean
  }>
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
  const [toast, setToast] = useState<{
    message: string
    tone: 'ok' | 'err'
  } | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [audioSource, setAudioSource] = useState<AudioInputSource>('mic')
  const [tabAudioSupported, setTabAudioSupported] = useState(false)
  const [playingEntryId, setPlayingEntryId] = useState<string | null>(null)

  const feedEndRef = useRef<HTMLDivElement | null>(null)
  const entriesRef = useRef<FeedEntry[]>(entries)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const activeObjectUrlRef = useRef<string | null>(null)
  const autoPausedVadRef = useRef(false)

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
            setSessionTitle(parsed.sessionTitle || makeDefaultSessionTitle())
            setCreatedAt(parsed.createdAt || new Date().toISOString())
            setDocId(parsed.docId ?? null)
            setDocUrl(parsed.docUrl ?? null)
            setLastExportedCount(parsed.lastExportedCount ?? 0)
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
      sessionTitle,
      createdAt,
      docId,
      docUrl,
      lastExportedCount,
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
    sessionTitle,
  ])

  const showToast = useCallback((message: string, tone: 'ok' | 'err') => {
    setToast({ message, tone })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const uploadSegment = useCallback(
    async (entryId: string, audioBlob: Blob, recentContext: string[]) => {
      const formData = new FormData()
      formData.append('audio', audioBlob, 'speech.wav')
      if (recentContext.length > 0) {
        formData.append('recentContext', JSON.stringify(recentContext))
      }

      try {
        const res = await fetch('/api/transcribe', {
          method: 'POST',
          body: formData,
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
          return
        }

        const savedAudio = await saveAudioClip(entryId, audioBlob)

        setEntries((prev) =>
          prev.map((item) =>
            item.id === entryId
              ? {
                  ...item,
                  status: 'done',
                  lines: data.lines,
                  usedFreeTier: data.usedFreeTier,
                  hasAudio: savedAudio,
                  error: undefined,
                  audioBlob: undefined,
                  recentContext: undefined,
                }
              : item
          )
        )
      } catch (err) {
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

      const newEntries: FeedEntry[] = chunks.map((chunk) => ({
        id: createId(),
        status: 'pending',
        durationSec: Math.max(0.1, chunk.length / VAD_SAMPLE_RATE),
        timestamp: new Date().toISOString(),
        lines: [],
        audioBlob: encodeWavBlob(chunk, VAD_SAMPLE_RATE),
        recentContext,
      }))

      setEntries((prev) => [...prev, ...newEntries])

      for (const entry of newEntries) {
        if (entry.audioBlob) {
          void uploadSegment(entry.id, entry.audioBlob, recentContext)
        }
      }
    },
    [uploadSegment]
  )

  const {
    status,
    speechLevel,
    errorMessage,
    wakeLockSupported,
    start,
    pause,
    stop,
  } = useJapaneseVad({
    source: audioSource,
    onSpeechSegment: handleSpeechSegment,
  })

  // Auto-scroll to the latest translation as new entries arrive
  useEffect(() => {
    if (typeof window === 'undefined' || entries.length === 0) return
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

  const handleNewSession = () => {
    if (entries.length > 0 && !window.confirm(t('controls.confirmClear'))) {
      return
    }
    stopPlayback(true)
    void clearAudioClips()
    setEntries([])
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

    if (docId && linesToSend.length === 0) {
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
    if (finalizedLines.length === 0) return
    const text = formatLinesForNotes(sessionTitle, finalizedLines)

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

  const statusLabel = anyPending
    ? t('status.translating')
    : t(`status.${status}`)

  const isListeningOrSpeaking = status === 'listening' || status === 'speaking'

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))]">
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
              onClick={handleNewSession}
              className={`${chip} text-xs`}
            >
              {t('controls.newSession')}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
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
            disabled={entries.length === 0}
            onClick={handleNewSession}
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

        {tabAudioSupported ? (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs text-muted">{t('source.label')}:</span>
            <div
              role="group"
              aria-label={t('source.label')}
              className="inline-flex rounded-full bg-canvas p-0.5 ring-1 ring-raised"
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
                    className={`rounded-full px-3 py-1 text-xs font-medium transition disabled:opacity-50 ${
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

      <section aria-live="polite" className="flex flex-col gap-3">
        {entries.length === 0 ? (
          <div className={`${surfaceCard} p-6 text-center`}>
            <p className="text-base font-medium text-ink">{t('emptyTitle')}</p>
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
                  const hasPrimaryScript = Boolean(line.japanese)
                  return (
                    <div
                      key={`${entry.id}-${idx}`}
                      className={
                        idx > 0 ? 'border-t border-raised pt-3' : undefined
                      }
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-lg leading-snug font-medium text-ink">
                          {hasPrimaryScript ? line.japanese : line.english}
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
                      {line.romaji ? (
                        <p className="mt-1 text-sm text-accent-text">
                          {line.romaji}
                        </p>
                      ) : null}
                      {hasPrimaryScript && line.english ? (
                        <p className="mt-1 text-sm text-muted">
                          {line.english}
                        </p>
                      ) : null}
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

      {/* Sticky thumb-friendly iPhone control bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-raised bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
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
              style={
                isListeningOrSpeaking
                  ? {
                      transform: `scale(${1 + Math.min(0.6, speechLevel * 0.6)})`,
                    }
                  : undefined
              }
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
