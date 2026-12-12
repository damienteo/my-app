'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MicVAD } from '@ricky0123/vad-web'

export type AudioInputSource = 'mic' | 'tab'

export type VadStatus =
  | 'idle'
  | 'loading'
  | 'listening'
  | 'speaking'
  | 'paused'
  | 'interrupted'
  | 'error'

/**
 * Tuned Silero VAD v5 defaults for conversational Japanese practice.
 */
export const JAPANESE_VAD_CONFIG = {
  minSpeechMs: 350,
  redemptionMs: 750,
  preSpeechPadMs: 300,
  positiveSpeechThreshold: 0.6,
  negativeSpeechThreshold: 0.4,
} as const

interface UseJapaneseVadOptions {
  source: AudioInputSource
  onSpeechSegment: (audio: Float32Array) => void
  onSpeechLevel?: (level: number) => void
}

export function useJapaneseVad({
  source,
  onSpeechSegment,
  onSpeechLevel,
}: UseJapaneseVadOptions) {
  const [status, setStatus] = useState<VadStatus>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [wakeLockSupported, setWakeLockSupported] = useState(true)

  const vadRef = useRef<MicVAD | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)
  const statusRef = useRef<VadStatus>('idle')
  const sourceRef = useRef<AudioInputSource>(source)
  const onSpeechSegmentRef = useRef(onSpeechSegment)
  const onSpeechLevelRef = useRef(onSpeechLevel)

  useEffect(() => {
    onSpeechSegmentRef.current = onSpeechSegment
  }, [onSpeechSegment])

  useEffect(() => {
    onSpeechLevelRef.current = onSpeechLevel
  }, [onSpeechLevel])

  useEffect(() => {
    sourceRef.current = source
  }, [source])

  const updateStatus = useCallback((next: VadStatus) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current
    wakeLockRef.current = null
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release()
      } catch {
        // Ignore release errors when document is already hidden
      }
    }
  }, [])

  const requestWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      setWakeLockSupported(false)
      return
    }
    try {
      const sentinel = await navigator.wakeLock.request('screen')
      wakeLockRef.current = sentinel
      setWakeLockSupported(true)
    } catch {
      // Safari can reject wake lock when battery is low or tab is backgrounded
    }
  }, [])

  const destroyVad = useCallback(async () => {
    await releaseWakeLock()
    const vad = vadRef.current
    vadRef.current = null
    if (vad) {
      try {
        await vad.destroy()
      } catch {
        // Ignore teardown errors
      }
    }
    const stream = streamRef.current
    streamRef.current = null
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop()
      }
    }
    const ctx = audioContextRef.current
    audioContextRef.current = null
    if (ctx && ctx.state !== 'closed') {
      try {
        await ctx.close()
      } catch {
        // Ignore close errors
      }
    }
    onSpeechLevelRef.current?.(0)
  }, [releaseWakeLock])

  const start = useCallback(async () => {
    if (statusRef.current === 'loading') return
    setErrorMessage(null)

    if (vadRef.current) {
      try {
        const ctx = audioContextRef.current
        if (ctx && ctx.state !== 'running') {
          await ctx.resume()
        }
        await vadRef.current.start()
        updateStatus('listening')
        await requestWakeLock()
        return
      } catch {
        await destroyVad()
      }
    }

    updateStatus('loading')

    try {
      const AudioCtx =
        window.AudioContext ||
        (
          window as Window & {
            webkitAudioContext?: typeof AudioContext
          }
        ).webkitAudioContext
      const audioContext = new AudioCtx()
      if (audioContext.state !== 'running') {
        await audioContext.resume()
      }
      audioContextRef.current = audioContext

      audioContext.onstatechange = () => {
        const active =
          statusRef.current === 'listening' || statusRef.current === 'speaking'
        if (!active) return
        const state = audioContext.state as string
        if (state === 'interrupted' || state === 'suspended') {
          updateStatus('interrupted')
          onSpeechLevelRef.current?.(0)
          void releaseWakeLock()
        }
      }

      const { MicVAD } = await import('@ricky0123/vad-web')
      const vad = await MicVAD.new({
        model: 'v5',
        baseAssetPath: '/vad/',
        onnxWASMBasePath: '/vad/',
        audioContext,
        startOnLoad: false,
        ...JAPANESE_VAD_CONFIG,
        ortConfig: (ort) => {
          ort.env.wasm.numThreads = 1
        },
        getStream: async () => {
          if (sourceRef.current === 'tab') {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({
              video: true,
              audio: true,
            })
            const audioTracks = displayStream.getAudioTracks()
            if (audioTracks.length === 0) {
              for (const track of displayStream.getTracks()) {
                track.stop()
              }
              throw new Error(
                'No audio track was shared. Check "Share tab audio" or "Share system audio" and try again.'
              )
            }
            audioTracks[0].addEventListener('ended', () => {
              void destroyVad().then(() => {
                updateStatus('idle')
              })
            })
            streamRef.current = displayStream
            return displayStream
          }

          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          })
          streamRef.current = micStream
          return micStream
        },
        pauseStream: async (stream) => {
          for (const track of stream.getAudioTracks()) {
            track.enabled = false
          }
        },
        resumeStream: async (stream) => {
          for (const track of stream.getAudioTracks()) {
            track.enabled = true
          }
          return stream
        },
        onFrameProcessed: (probabilities) => {
          onSpeechLevelRef.current?.(probabilities.isSpeech)
        },
        onSpeechStart: () => {
          if (
            statusRef.current === 'listening' ||
            statusRef.current === 'speaking'
          ) {
            updateStatus('speaking')
          }
        },
        onVADMisfire: () => {
          if (statusRef.current === 'speaking') {
            updateStatus('listening')
          }
        },
        onSpeechEnd: (audio) => {
          if (
            statusRef.current === 'speaking' ||
            statusRef.current === 'listening'
          ) {
            updateStatus('listening')
          }
          onSpeechSegmentRef.current(audio)
        },
      })

      vadRef.current = vad
      await vad.start()
      updateStatus('listening')
      await requestWakeLock()
    } catch (err) {
      await destroyVad()
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to access microphone'
      )
      updateStatus('error')
    }
  }, [destroyVad, releaseWakeLock, requestWakeLock, updateStatus])

  const pause = useCallback(async () => {
    const vad = vadRef.current
    if (!vad) return
    try {
      await vad.pause()
    } catch {
      // Ignore pause errors
    }
    onSpeechLevelRef.current?.(0)
    updateStatus('paused')
    await releaseWakeLock()
  }, [releaseWakeLock, updateStatus])

  const stop = useCallback(async () => {
    await destroyVad()
    updateStatus('idle')
  }, [destroyVad, updateStatus])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (
          statusRef.current === 'listening' ||
          statusRef.current === 'speaking'
        ) {
          const ctx = audioContextRef.current
          if (ctx && (ctx.state as string) !== 'running') {
            updateStatus('interrupted')
            return
          }
          void requestWakeLock()
        }
      } else {
        void releaseWakeLock()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      void destroyVad()
    }
  }, [destroyVad, releaseWakeLock, requestWakeLock, updateStatus])

  return {
    status,
    errorMessage,
    wakeLockSupported,
    start,
    pause,
    stop,
  }
}
