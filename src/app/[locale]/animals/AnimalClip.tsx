'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import {
  accentCircleButton,
  focusRing,
  focusRingInset,
} from '../components/common/classes'
import { animalPoster, animalSrc } from './clips'
import { clipControlLabel, fillClipName } from './clipLogic'
import { PauseIcon, PlayIcon } from './icons'

// Module-level shared IntersectionObserver + concurrency cap so we don't spawn
// 24 separate observers or decode 8-12 simultaneous MP4s on initial page load.
const MAX_CONCURRENT_AUTOPLAY = 3
type VisibilityHandler = (isIntersecting: boolean) => void
const observerHandlers = new WeakMap<Element, VisibilityHandler>()
let sharedObserver: IntersectionObserver | null = null

function getSharedObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          observerHandlers.get(entry.target)?.(entry.isIntersecting)
        }
      },
      {
        rootMargin: '80px 0px',
        threshold: 0.01,
      }
    )
  }
  return sharedObserver
}

const activeAutoplayIds = new Set<string>()

const playButtonClass = `absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 ${accentCircleButton} ${focusRing}`

type AnimalClipProps = {
  index: number
  name: string
  label: string
  width: number
  height: number
  eager?: boolean
  suspended: boolean
  reduceMotion: boolean | null
  onOpen: (index: number) => void
  onRegisterButton: (index: number, node: HTMLButtonElement | null) => void
}

const AnimalClip: React.FunctionComponent<AnimalClipProps> = ({
  index,
  name,
  label,
  width,
  height,
  eager = false,
  suspended,
  reduceMotion,
  onOpen,
  onRegisterButton,
}) => {
  const t = useTranslations('AnimalsPage')
  const videoRef = useRef<HTMLVideoElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const visibleRef = useRef(false)
  const hoveredRef = useRef(false)
  const readyForAutoplayRef = useRef(false)
  const suspendedRef = useRef(suspended)
  const reduceMotionRef = useRef(reduceMotion)
  // Set when the visitor presses play under reduced motion. Scrolling away
  // pauses the file, but this stays true so it can continue when it returns.
  const userWantsPlayRef = useRef(false)
  // The MP4 URL is assigned only when the clip is actually going to play.
  const attachedRef = useRef(false)
  const syncRef = useRef<() => void>(() => {})
  const [playing, setPlaying] = useState(false)

  const src = animalSrc(name)
  const poster = animalPoster(name)

  useEffect(() => {
    // Defer initial MP4 autoplay until after LCP / first paint so video bytes
    // never compete with poster images during page load.
    let cancelled = false
    const timer = window.setTimeout(() => {
      if (cancelled) return
      readyForAutoplayRef.current = true
      syncRef.current()
    }, 800)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    syncRef.current = () => {
      const el = videoRef.current
      if (!el) return
      if (reduceMotionRef.current === null) return

      if (suspendedRef.current) {
        activeAutoplayIds.delete(name)
        if (!el.paused) el.pause()
        return
      }

      const visible = visibleRef.current
      const autoplay = reduceMotionRef.current === false
      const explicitIntent = userWantsPlayRef.current || hoveredRef.current
      const wantsAutoplay = visible && autoplay && readyForAutoplayRef.current

      let allowed = false
      if (visible && explicitIntent) {
        allowed = true
      } else if (wantsAutoplay) {
        if (
          activeAutoplayIds.has(name) ||
          activeAutoplayIds.size < MAX_CONCURRENT_AUTOPLAY
        ) {
          activeAutoplayIds.add(name)
          allowed = true
        }
      }

      if (!allowed) {
        activeAutoplayIds.delete(name)
        if (!el.paused) el.pause()
        // Release offscreen video buffers to keep memory/decoder usage low on mobile
        if (!visible && attachedRef.current) {
          attachedRef.current = false
          el.removeAttribute('src')
          el.load()
        }
        return
      }

      if (!attachedRef.current) {
        attachedRef.current = true
        el.poster = poster
        el.preload = 'metadata'
        el.muted = true
        el.src = src
      }

      if (el.paused) void el.play().catch(() => {})
    }
  }, [name, poster, src])

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    return () => {
      activeAutoplayIds.delete(name)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
    }
  }, [name])

  useEffect(() => {
    reduceMotionRef.current = reduceMotion
    syncRef.current()
  }, [reduceMotion])

  useEffect(() => {
    suspendedRef.current = suspended
    syncRef.current()
  }, [suspended])

  useEffect(() => {
    const box = boxRef.current
    const observer = getSharedObserver()
    if (!box || !observer) return

    observerHandlers.set(box, (isIntersecting) => {
      visibleRef.current = isIntersecting
      syncRef.current()
    })
    observer.observe(box)
    return () => {
      observer.unobserve(box)
      observerHandlers.delete(box)
      activeAutoplayIds.delete(name)
    }
  }, [name])

  const togglePlayback = () => {
    const el = videoRef.current
    if (!el) return
    if (el.paused) {
      userWantsPlayRef.current = true
      syncRef.current()
      return
    }
    userWantsPlayRef.current = false
    el.pause()
  }

  const playMessages = {
    play: String(t.raw('play')),
    pause: String(t.raw('pause')),
  }

  return (
    <div
      ref={boxRef}
      className="animal-tile relative w-full overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900"
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {/* Plain <img>, not next/image: the still's URL has to match the
          video poster exactly so the browser can reuse one JPEG. Native
          lazy loading is what keeps the off-screen stills out of the
          first paint. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={poster}
        alt=""
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <video
        ref={videoRef}
        width={width}
        height={height}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
          playing ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ aspectRatio: `${width} / ${height}` }}
      />
      <button
        type="button"
        ref={(node) => onRegisterButton(index, node)}
        onClick={() => onOpen(index)}
        onPointerEnter={() => {
          hoveredRef.current = true
          syncRef.current()
        }}
        onPointerLeave={() => {
          hoveredRef.current = false
          syncRef.current()
        }}
        aria-haspopup="dialog"
        aria-label={fillClipName(String(t.raw('openClip')), label)}
        className={`absolute inset-0 z-10 rounded-lg ${focusRingInset}`}
      />
      <span
        aria-hidden="true"
        className="animal-caption pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-zinc-950/95 via-zinc-950/65 to-transparent px-2.5 pt-10 pb-2 font-mono text-xs text-zinc-100 [text-shadow:0_1px_2px_rgb(0_0_0/0.85)]"
      >
        <span className="block truncate">{label}</span>
      </span>
      {reduceMotion ? (
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={clipControlLabel(label, playing, playMessages)}
          className={playButtonClass}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
      ) : null}
    </div>
  )
}

export default React.memo(AnimalClip)
