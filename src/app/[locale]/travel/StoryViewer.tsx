'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { focusRing } from '../components/common/classes'
import { resolveTravelMediaUrls } from '../../../lib/travel/cloudinary'
import type { TravelMediaItem } from '../../../lib/travel/types'

interface StoryViewerProps {
  items: TravelMediaItem[]
  startIndex: number
  cloudinaryCloudName: string | null
  onClose: () => void
}

const navButton = `flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-sm transition hover:border-blue-400 hover:bg-black/80 ${focusRing}`

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>()

function formatDate(iso: string, locale: string): string {
  const intlLocale = locale === 'jp' ? 'ja-JP' : 'en-US'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  let fmt = dateFormatterCache.get(intlLocale)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(intlLocale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
    dateFormatterCache.set(intlLocale, fmt)
  }
  return fmt.format(d)
}

const StoryViewer: React.FunctionComponent<StoryViewerProps> = ({
  items,
  startIndex,
  cloudinaryCloudName,
  onClose,
}) => {
  const t = useTranslations('TravelPage')
  const locale = useLocale()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const preloadedUrlsRef = useRef<Set<string>>(new Set())
  const [currentIndex, setCurrentIndex] = useState<number>(startIndex)
  const [muted, setMuted] = useState<boolean>(true)
  const [playingItemId, setPlayingItemId] = useState<string | null>(null)
  const [loadedImageKey, setLoadedImageKey] = useState<string | null>(null)
  const [readyVideoId, setReadyVideoId] = useState<string | null>(null)

  const isOpen = items.length > 0

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const html = document.documentElement
    const body = document.body
    const prevHtml = html.style.overflow
    const prevBody = body.style.overflow
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    return () => {
      html.style.overflow = prevHtml
      body.style.overflow = prevBody
    }
  }, [isOpen])

  // Preload the next 3 and previous 1 images / video posters (never .mp4 files)
  // so stepping past the first 24 drawer cards feels instant without wasting data.
  useEffect(() => {
    if (!isOpen || items.length <= 1) return
    const offsets = [1, 2, 3, -1]
    for (const offset of offsets) {
      const idx = (currentIndex + offset + items.length) % items.length
      const neighbor = items[idx]
      if (!neighbor) continue
      const neighborUrls = resolveTravelMediaUrls(
        neighbor,
        cloudinaryCloudName,
        {
          posterWidth: 400,
          posterAutoFormat: true,
        }
      )
      const preloadSrc =
        neighbor.mediaType === 'video'
          ? neighborUrls.posterUrl
          : neighborUrls.mediaUrl
      if (!preloadSrc || preloadedUrlsRef.current.has(preloadSrc)) continue
      preloadedUrlsRef.current.add(preloadSrc)
      const img = new window.Image()
      img.src = preloadSrc
    }
  }, [isOpen, currentIndex, items, cloudinaryCloudName])

  const step = (delta: number) => {
    if (items.length <= 1) return
    setCurrentIndex((prev) => (prev + delta + items.length) % items.length)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      step(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      step(-1)
    }
  }

  const handleTouchStart = (event: React.TouchEvent<HTMLDialogElement>) => {
    const touch = event.changedTouches[0]
    if (!touch) return
    const target = event.target
    if (target instanceof Element && target.closest('button')) return
    swipeStart.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLDialogElement>) => {
    const start = swipeStart.current
    swipeStart.current = null
    const touch = event.changedTouches[0]
    if (!start || !touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy)) return
    step(dx < 0 ? 1 : -1)
  }

  // Release mobile Safari hardware video decoder buffers when stepping away or closing.
  useEffect(() => {
    const videoEl = videoRef.current
    return () => {
      if (videoEl) {
        videoEl.pause()
        videoEl.removeAttribute('src')
        videoEl.load()
      }
    }
  }, [playingItemId, currentIndex])

  const item = isOpen ? (items[currentIndex] ?? items[0]) : null
  const urls = item
    ? resolveTravelMediaUrls(item, cloudinaryCloudName, {
        posterWidth: 400,
        posterAutoFormat: true,
      })
    : null
  const thumbUrls = item
    ? resolveTravelMediaUrls(item, cloudinaryCloudName, {
        imageWidth: 400,
        posterWidth: 400,
        posterAutoFormat: true,
      })
    : null
  const isPlayingVideo = Boolean(
    item &&
    item.mediaType === 'video' &&
    urls?.mediaUrl &&
    playingItemId === item.id
  )
  const activeImageSrc =
    item && urls
      ? item.mediaType === 'video'
        ? urls.posterUrl
        : urls.mediaUrl
      : null
  const activeImageKey =
    item && activeImageSrc ? `${item.id}:${activeImageSrc}` : null
  const showSpinner = isPlayingVideo
    ? readyVideoId !== item?.id
    : Boolean(activeImageKey && loadedImageKey !== activeImageKey)

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          dialogRef.current?.close()
        }
      }}
      aria-label={item ? `${item.city} — ${item.landmark}` : t('storyViewer')}
      className="m-auto max-h-[100dvh] w-full max-w-none bg-transparent p-2 text-white backdrop:bg-black/85 backdrop:backdrop-blur-sm sm:p-4"
    >
      {item && urls && (
        <div
          className="relative mx-auto flex h-[min(88dvh,780px)] aspect-[9/16] max-w-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#070b14] shadow-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          {/* Top story progress bar (segmented for <= 24 items, continuous for large trips) */}
          {items.length <= 24 ? (
            <div className="absolute inset-x-3 top-2.5 z-30 flex gap-1">
              {items.map((story, idx) => (
                <span
                  key={story.id}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
                >
                  <span
                    className={`block h-full transition-all ${
                      idx < currentIndex
                        ? 'w-full bg-white/85'
                        : idx === currentIndex
                          ? 'w-full bg-[#1761FF]'
                          : 'w-0'
                    }`}
                  />
                </span>
              ))}
            </div>
          ) : (
            <div className="absolute inset-x-3 top-2.5 z-30 h-1 overflow-hidden rounded-full bg-white/25">
              <span
                className="block h-full rounded-full bg-[#1761FF] transition-[width] duration-200"
                style={{
                  width: `${Math.min(100, ((currentIndex + 1) / items.length) * 100)}%`,
                }}
              />
            </div>
          )}

          {/* Top overlay header */}
          <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 bg-gradient-to-b from-black/80 via-black/40 to-transparent px-3.5 pb-6 pt-6">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {item.landmark}
              </p>
              <p className="truncate text-xs text-gray-300">
                {`${item.city === item.landmark ? item.country : `${item.city}, ${item.country}`} · ${formatDate(item.capturedAt, locale)}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-black/55 px-2 py-0.5 font-mono text-[11px] text-gray-200">
                {currentIndex + 1}/{items.length}
              </span>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label={t('closeViewer')}
                className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/60 text-sm text-white transition hover:border-blue-400 ${focusRing}`}
              >
                ✕
              </button>
            </div>
          </div>

          {/* 9:16 Media Canvas */}
          <div className="relative flex flex-1 items-center justify-center bg-[#070b14]">
            {showSpinner && (
              <div
                role="status"
                aria-label={t('loadingStories')}
                className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
              >
                <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-[#1761FF]" />
              </div>
            )}

            {item.mediaType === 'video' && urls.mediaUrl ? (
              playingItemId === item.id ? (
                <video
                  ref={videoRef}
                  key={item.id}
                  src={urls.mediaUrl}
                  poster={urls.posterUrl ?? undefined}
                  preload="auto"
                  autoPlay
                  loop
                  playsInline
                  muted={muted}
                  onCanPlay={() => setReadyVideoId(item.id)}
                  onPlaying={() => setReadyVideoId(item.id)}
                  onWaiting={() => setReadyVideoId(null)}
                  onError={() => setReadyVideoId(item.id)}
                  onClick={() => setPlayingItemId(null)}
                  className="h-full w-full cursor-pointer object-cover"
                />
              ) : (
                <div className="relative h-full w-full">
                  {urls.posterUrl && activeImageKey ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={activeImageKey}
                      ref={(el) => {
                        if (
                          el &&
                          el.complete &&
                          el.naturalWidth > 0 &&
                          loadedImageKey !== activeImageKey
                        ) {
                          setLoadedImageKey(activeImageKey)
                        }
                      }}
                      src={urls.posterUrl}
                      alt={item.landmark}
                      onLoad={() => setLoadedImageKey(activeImageKey)}
                      onError={() => setLoadedImageKey(activeImageKey)}
                      className={`h-full w-full object-cover transition-opacity duration-200 ${
                        loadedImageKey === activeImageKey
                          ? 'opacity-100'
                          : 'opacity-0'
                      }`}
                    />
                  ) : (
                    <div className="h-full w-full bg-[#070b14]" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setReadyVideoId(null)
                      setPlayingItemId(item.id)
                    }}
                    aria-label={t('playVideo')}
                    className={`absolute left-1/2 top-1/2 z-20 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/80 bg-[#1761FF]/90 pl-1 text-2xl text-white shadow-2xl backdrop-blur-sm transition hover:scale-105 hover:bg-[#1761FF] ${focusRing}`}
                  >
                    ▶
                  </button>
                </div>
              )
            ) : urls.mediaUrl && activeImageKey ? (
              <div className="relative h-full w-full">
                {thumbUrls?.mediaUrl && loadedImageKey !== activeImageKey && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumbUrls.mediaUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={activeImageKey}
                  ref={(el) => {
                    if (
                      el &&
                      el.complete &&
                      el.naturalWidth > 0 &&
                      loadedImageKey !== activeImageKey
                    ) {
                      setLoadedImageKey(activeImageKey)
                    }
                  }}
                  src={urls.mediaUrl}
                  alt={item.landmark}
                  decoding="async"
                  onLoad={() => setLoadedImageKey(activeImageKey)}
                  onError={() => setLoadedImageKey(activeImageKey)}
                  className={`relative h-full w-full object-cover transition-opacity duration-200 ${
                    loadedImageKey === activeImageKey
                      ? 'opacity-100'
                      : 'opacity-0'
                  }`}
                />
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#070b14] p-6 text-center">
                <p className="text-lg font-bold text-white">{item.landmark}</p>
              </div>
            )}

            {/* Prev / Next Controls */}
            {items.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label={t('previousStory')}
                  className={`${navButton} absolute left-2.5 top-1/2 z-20 -translate-y-1/2`}
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label={t('nextStory')}
                  className={`${navButton} absolute right-2.5 top-1/2 z-20 -translate-y-1/2`}
                >
                  ›
                </button>
              </>
            )}

            {/* Video Mute / Unmute Toggle (shown while video is playing) */}
            {item.mediaType === 'video' &&
              urls.mediaUrl &&
              playingItemId === item.id && (
                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  aria-label={muted ? t('unmuteVideo') : t('muteVideo')}
                  className={`absolute bottom-24 right-3 z-20 rounded-full border border-white/25 bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:border-blue-400 ${focusRing}`}
                >
                  {muted ? `🔇 ${t('unmuteVideo')}` : `🔊 ${t('muteVideo')}`}
                </button>
              )}
          </div>

          {/* Bottom overlay with tags + notes */}
          <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pb-4 pt-10">
            {item.notes && (
              <p className="mb-2.5 text-xs leading-relaxed text-gray-200">
                {item.notes}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-blue-400/40 bg-blue-500/20 px-2.5 py-0.5 text-[11px] font-medium text-blue-200"
                >
                  #{t(`tags.${tag}`)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </dialog>
  )
}

export default StoryViewer
