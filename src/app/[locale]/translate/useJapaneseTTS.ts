'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_TTS_VOICE } from '@/src/lib/textbook/types'
import {
  buildTtsCacheKey,
  getCachedTtsBlob,
  normalizeJapaneseForTts,
  saveCachedTtsBlob,
} from '@/src/lib/textbook/ttsCache'

export type TtsPlaybackSpeed = 0.75 | 1
export type TtsStatus = 'idle' | 'loading' | 'playing'

export const TTS_VOICES = [
  { id: 'Kore', label: 'Kore (Clear)' },
  { id: 'Aoede', label: 'Aoede (Warm)' },
  { id: 'Puck', label: 'Puck (Bright)' },
  { id: 'Zephyr', label: 'Zephyr (Calm)' },
  { id: 'Leda', label: 'Leda (Gentle)' },
  { id: 'Charon', label: 'Charon (Deep)' },
  { id: 'Fenrir', label: 'Fenrir (Firm)' },
] as const

export interface PlayableLineItem {
  lineKey: string
  jp: string
}

export interface UseJapaneseTtsResult {
  activeLineKey: string | null
  activePageId: string | null
  status: TtsStatus
  error: { lineKey: string; message: string } | null
  speed: TtsPlaybackSpeed
  setSpeed: (speed: TtsPlaybackSpeed) => void
  toggleLine: (lineKey: string, jpText: string) => Promise<void>
  playPage: (pageId: string, lines: PlayableLineItem[]) => Promise<void>
  stop: () => void
}

export function useJapaneseTTS(
  voiceName = DEFAULT_TTS_VOICE
): UseJapaneseTtsResult {
  const [activeLineKey, setActiveLineKey] = useState<string | null>(null)
  const [activePageId, setActivePageId] = useState<string | null>(null)
  const [status, setStatus] = useState<TtsStatus>('idle')
  const [error, setError] = useState<{
    lineKey: string
    message: string
  } | null>(null)
  const [speed, setSpeedState] = useState<TtsPlaybackSpeed>(1)

  const speedRef = useRef<TtsPlaybackSpeed>(1)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const prefetchAbortRef = useRef<AbortController | null>(null)
  const requestSeqRef = useRef(0)

  const cleanupAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.onended = null
      audioRef.current.onerror = null
      audioRef.current.removeAttribute('src')
      audioRef.current = null
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    requestSeqRef.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    prefetchAbortRef.current?.abort()
    prefetchAbortRef.current = null
    cleanupAudio()
    setActiveLineKey(null)
    setActivePageId(null)
    setStatus('idle')
  }, [cleanupAudio])

  const setSpeed = useCallback((next: TtsPlaybackSpeed) => {
    speedRef.current = next
    setSpeedState(next)
    if (audioRef.current) {
      audioRef.current.playbackRate = next
    }
  }, [])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      prefetchAbortRef.current?.abort()
      cleanupAudio()
    }
  }, [cleanupAudio])

  const prefetchNextLine = useCallback(
    async (seq: number, jpText: string) => {
      const cleaned = normalizeJapaneseForTts(jpText)
      if (!cleaned) return
      prefetchAbortRef.current?.abort()
      const controller = new AbortController()
      prefetchAbortRef.current = controller
      try {
        const cacheKey = await buildTtsCacheKey(cleaned, voiceName)
        if (requestSeqRef.current !== seq || controller.signal.aborted) return
        const existing = await getCachedTtsBlob(cacheKey)
        if (
          existing ||
          requestSeqRef.current !== seq ||
          controller.signal.aborted
        ) {
          return
        }
        const res = await fetch('/api/tts-line', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: cleaned, voiceName }),
          signal: controller.signal,
        })
        if (!res.ok) return
        const blob = await res.blob()
        if (blob.size > 0 && requestSeqRef.current === seq) {
          await saveCachedTtsBlob(cacheKey, blob)
        }
      } catch {
        // Ignore aborted or failed background prefetch; main playback handles retry.
      } finally {
        if (prefetchAbortRef.current === controller) {
          prefetchAbortRef.current = null
        }
      }
    },
    [voiceName]
  )

  /**
   * Fetches (or reads from IndexedDB) and plays a single line, resolving `true`
   * when playback finishes naturally or `false` if aborted/errored.
   */
  const playSingleInSequence = useCallback(
    async (
      seq: number,
      lineKey: string,
      jpText: string,
      nextJpText?: string
    ): Promise<boolean> => {
      const cleaned = normalizeJapaneseForTts(jpText)
      if (!cleaned) return true

      cleanupAudio()
      const controller = new AbortController()
      abortRef.current = controller

      setActiveLineKey(lineKey)
      setStatus('loading')
      setError(null)

      try {
        const cacheKey = await buildTtsCacheKey(cleaned, voiceName)
        let blob = await getCachedTtsBlob(cacheKey)

        if (requestSeqRef.current !== seq || controller.signal.aborted) {
          return false
        }

        if (!blob) {
          const res = await fetch('/api/tts-line', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: cleaned, voiceName }),
            signal: controller.signal,
          })

          if (!res.ok) {
            const errBody = (await res.json().catch(() => null)) as {
              error?: string
            } | null
            throw new Error(
              errBody?.error ||
                (res.status === 429
                  ? 'Rate limit reached — please wait a moment and retry.'
                  : 'Failed to generate Japanese audio.')
            )
          }

          blob = await res.blob()
          if (blob.size === 0) {
            throw new Error('Received empty audio clip.')
          }
          void saveCachedTtsBlob(cacheKey, blob)
        }

        if (requestSeqRef.current !== seq || controller.signal.aborted) {
          return false
        }

        const url = URL.createObjectURL(blob)
        objectUrlRef.current = url

        const audio = new Audio(url)
        audio.playbackRate = speedRef.current
        audioRef.current = audio

        setStatus('playing')

        // Prefetch strictly the single next line (N+1) into IndexedDB while line N plays.
        if (nextJpText) {
          void prefetchNextLine(seq, nextJpText)
        }

        const completed = await new Promise<boolean>((resolve) => {
          audio.onended = () => resolve(true)
          audio.onerror = () => {
            if (requestSeqRef.current === seq) {
              setError({
                lineKey,
                message:
                  'Browser could not play this audio clip. Tap to retry.',
              })
            }
            resolve(false)
          }
          controller.signal.addEventListener('abort', () => resolve(false), {
            once: true,
          })
          void audio.play().catch((playErr) => {
            if (
              requestSeqRef.current === seq &&
              !(playErr instanceof Error && playErr.name === 'AbortError')
            ) {
              setError({
                lineKey,
                message:
                  playErr instanceof Error
                    ? playErr.message
                    : 'Failed to play Japanese audio.',
              })
            }
            resolve(false)
          })
        })

        return completed && requestSeqRef.current === seq
      } catch (err) {
        if (
          requestSeqRef.current !== seq ||
          (err instanceof Error && err.name === 'AbortError')
        ) {
          return false
        }
        setError({
          lineKey,
          message:
            err instanceof Error
              ? err.message
              : 'Failed to play Japanese audio.',
        })
        return false
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
      }
    },
    [cleanupAudio, voiceName]
  )

  const toggleLine = useCallback(
    async (lineKey: string, jpText: string) => {
      if (activeLineKey === lineKey && !activePageId && status !== 'idle') {
        stop()
        return
      }

      const seq = requestSeqRef.current + 1
      requestSeqRef.current = seq
      abortRef.current?.abort()
      cleanupAudio()
      setActivePageId(null)

      await playSingleInSequence(seq, lineKey, jpText)

      if (requestSeqRef.current === seq) {
        cleanupAudio()
        setActiveLineKey(null)
        setStatus('idle')
      }
    },
    [
      activeLineKey,
      activePageId,
      cleanupAudio,
      playSingleInSequence,
      status,
      stop,
    ]
  )

  const playPage = useCallback(
    async (pageId: string, lines: PlayableLineItem[]) => {
      if (activePageId === pageId && status !== 'idle') {
        stop()
        return
      }

      const playable = lines.filter(
        (item) => normalizeJapaneseForTts(item.jp).length > 0
      )
      if (playable.length === 0) return

      const seq = requestSeqRef.current + 1
      requestSeqRef.current = seq
      abortRef.current?.abort()
      cleanupAudio()
      setActivePageId(pageId)

      for (let i = 0; i < playable.length; i += 1) {
        if (requestSeqRef.current !== seq) break
        const item = playable[i]
        const nextItem = playable[i + 1]
        const ok = await playSingleInSequence(
          seq,
          item.lineKey,
          item.jp,
          nextItem?.jp
        )
        if (!ok || requestSeqRef.current !== seq) break
      }

      if (requestSeqRef.current === seq) {
        cleanupAudio()
        setActiveLineKey(null)
        setActivePageId(null)
        setStatus('idle')
      }
    },
    [activePageId, cleanupAudio, playSingleInSequence, status, stop]
  )

  return {
    activeLineKey,
    activePageId,
    status,
    error,
    speed,
    setSpeed,
    toggleLine,
    playPage,
    stop,
  }
}
