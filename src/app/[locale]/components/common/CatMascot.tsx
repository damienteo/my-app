'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useLocale } from 'next-intl'
import {
  fetchSharedShinjukuWeather,
  formatCatWeatherTooltip,
  type CatWeatherMood,
  type CatWeatherState,
} from '@/utils/weather/catMood'

interface EyeOffset {
  x: number
  y: number
}

const VIEWBOX_Y = 0
const VIEWBOX_W = 236
const VIEWBOX_H = 172
const MAX_PUPIL_OFFSET = 3.1

const TAIL_PATH =
  'M178 122 C200 126, 215 118, 219 104 C221 96, 211 92, 207 100 C203 109, 194 114, 178 111 Z'
const TAIL_STRIPES_PATH =
  'M190 113 L188 123 M201 110 L203 119 M210 104 L215 110'
const BODY_PATH =
  'M54 52 L43 32 Q40 28 38 33 L35 58 C26 74, 25 100, 32 118 C38 134, 58 140, 114 140 C164 140, 186 132, 190 112 C194 86, 172 64, 134 62 L126 56 L121 33 Q119 28 116 32 L105 52 C90 48, 69 48, 54 52 Z'
const FOREHEAD_STRIPES_PATH = 'M71 50 L72 59 M80 49 L80 60 M89 50 L88 59'
const BACK_STRIPE_1_PATH = 'M144 64 Q143 75 149 76 Q155 76 155 66'
const BACK_STRIPE_2_PATH = 'M163 70 Q160 81 166 83 Q172 84 174 75'
const TONGUE_PATH = 'M77.5 93.5 C77.5 103.5, 86.5 103.5, 86.5 93.5 Z'
const NOSE_PATH = 'M79 86.5 Q82 85 85 86.5 L82 90 Z'
const MOUTH_PATH = 'M73 92.5 Q77.5 97 82 91.5 Q86.5 97 91 92.5'
const BLINK_LEFT_PATH = 'M53 80 Q62 85 71 80'
const BLINK_RIGHT_PATH = 'M93 80 Q102 85 111 80'

interface CompiledPaths {
  tail: Path2D
  tailStripes: Path2D
  body: Path2D
  foreheadStripes: Path2D
  backStripe1: Path2D
  backStripe2: Path2D
  tongue: Path2D
  nose: Path2D
  mouth: Path2D
  blinkLeft: Path2D
  blinkRight: Path2D
}

let cachedPaths: CompiledPaths | null = null

function getPaths(): CompiledPaths {
  if (!cachedPaths) {
    cachedPaths = {
      tail: new Path2D(TAIL_PATH),
      tailStripes: new Path2D(TAIL_STRIPES_PATH),
      body: new Path2D(BODY_PATH),
      foreheadStripes: new Path2D(FOREHEAD_STRIPES_PATH),
      backStripe1: new Path2D(BACK_STRIPE_1_PATH),
      backStripe2: new Path2D(BACK_STRIPE_2_PATH),
      tongue: new Path2D(TONGUE_PATH),
      nose: new Path2D(NOSE_PATH),
      mouth: new Path2D(MOUTH_PATH),
      blinkLeft: new Path2D(BLINK_LEFT_PATH),
      blinkRight: new Path2D(BLINK_RIGHT_PATH),
    }
  }
  return cachedPaths
}

function drawScarf(ctx: CanvasRenderingContext2D) {
  // Subtle rosy winter cheeks
  ctx.fillStyle = 'rgba(242, 140, 168, 0.42)'
  ctx.beginPath()
  ctx.ellipse(47, 94, 6.5, 4, 0, 0, Math.PI * 2)
  ctx.ellipse(117, 94, 6.5, 4, 0, 0, Math.PI * 2)
  ctx.fill()

  // Dangling scarf tail on front-right chest
  const tailPath = new Path2D()
  tailPath.moveTo(104, 113)
  tailPath.quadraticCurveTo(114, 126, 111, 141)
  tailPath.lineTo(127, 139)
  tailPath.quadraticCurveTo(129, 124, 120, 110)
  tailPath.closePath()

  ctx.fillStyle = '#d9485f'
  ctx.fill(tailPath)

  // Cream stripes clipped to scarf tail
  ctx.save()
  ctx.clip(tailPath)
  ctx.strokeStyle = '#f6e8d5'
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.moveTo(106, 124)
  ctx.lineTo(130, 122)
  ctx.moveTo(106, 133)
  ctx.lineTo(130, 131)
  ctx.stroke()
  ctx.restore()

  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.stroke(tailPath)

  // Snug knitted scarf collar around neck
  const collarPath = new Path2D()
  collarPath.moveTo(31, 102)
  collarPath.quadraticCurveTo(82, 119, 133, 102)
  collarPath.quadraticCurveTo(137, 110, 132, 117)
  collarPath.quadraticCurveTo(82, 133, 33, 116)
  collarPath.quadraticCurveTo(28, 109, 31, 102)
  collarPath.closePath()

  ctx.fillStyle = '#d9485f'
  ctx.fill(collarPath)

  ctx.save()
  ctx.clip(collarPath)
  ctx.strokeStyle = '#f6e8d5'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(52, 103)
  ctx.lineTo(48, 128)
  ctx.moveTo(76, 108)
  ctx.lineTo(75, 133)
  ctx.moveTo(101, 107)
  ctx.lineTo(104, 132)
  ctx.stroke()
  ctx.restore()

  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 3.2
  ctx.lineJoin = 'round'
  ctx.stroke(collarPath)
}

function drawSnowflakes(ctx: CanvasRenderingContext2D) {
  const drawFlake = (cx: number, cy: number, r: number) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.strokeStyle = '#e0f2fe'
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI) / 3
      ctx.beginPath()
      ctx.moveTo(-Math.cos(angle) * r, -Math.sin(angle) * r)
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawFlake(162, 26, 6.5)
  drawFlake(198, 48, 5.5)
  drawFlake(20, 44, 5)
}

function drawUmbrellaAndRain(ctx: CanvasRenderingContext2D) {
  // Cute tilted doodle umbrella over the cat's back
  ctx.save()
  ctx.translate(162, 44)
  ctx.rotate(-0.18)

  // Shaft & J-hook handle
  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 3.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, -34)
  ctx.lineTo(0, 26)
  ctx.arc(-5, 26, 5, 0, Math.PI, false)
  ctx.stroke()

  // Canopy outer silhouette
  ctx.beginPath()
  ctx.moveTo(-44, 0)
  ctx.quadraticCurveTo(-40, -30, 0, -30)
  ctx.quadraticCurveTo(40, -30, 44, 0)
  ctx.quadraticCurveTo(30, -7, 15, 0)
  ctx.quadraticCurveTo(0, -7, -15, 0)
  ctx.quadraticCurveTo(-30, -7, -44, 0)
  ctx.closePath()
  ctx.fillStyle = '#3b82f6'
  ctx.fill()

  // Lighter center panel highlight
  ctx.beginPath()
  ctx.moveTo(-15, 0)
  ctx.quadraticCurveTo(-13, -27, 0, -30)
  ctx.quadraticCurveTo(13, -27, 15, 0)
  ctx.quadraticCurveTo(0, -7, -15, 0)
  ctx.closePath()
  ctx.fillStyle = '#60a5fa'
  ctx.fill()

  // Re-stroke canopy outline & ribs
  ctx.beginPath()
  ctx.moveTo(-44, 0)
  ctx.quadraticCurveTo(-40, -30, 0, -30)
  ctx.quadraticCurveTo(40, -30, 44, 0)
  ctx.quadraticCurveTo(30, -7, 15, 0)
  ctx.quadraticCurveTo(0, -7, -15, 0)
  ctx.quadraticCurveTo(-30, -7, -44, 0)
  ctx.closePath()
  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 3.4
  ctx.lineJoin = 'round'
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(0, -30)
  ctx.quadraticCurveTo(-13, -18, -15, 0)
  ctx.moveTo(0, -30)
  ctx.quadraticCurveTo(13, -18, 15, 0)
  ctx.lineWidth = 2.4
  ctx.stroke()

  ctx.restore()

  // Floating sky-blue raindrops
  const drawDrop = (x: number, y: number, s: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.moveTo(0, -s * 1.4)
    ctx.quadraticCurveTo(s, 0, 0, s)
    ctx.quadraticCurveTo(-s, 0, 0, -s * 1.4)
    ctx.closePath()
    ctx.fillStyle = '#7dd3fc'
    ctx.fill()
    ctx.strokeStyle = '#1e1c1a'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
  }

  drawDrop(20, 40, 4.5)
  drawDrop(214, 24, 4.2)
  drawDrop(220, 62, 4.5)
}

function drawSunglasses(ctx: CanvasRenderingContext2D) {
  const drawLens = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = 'rgba(15, 20, 30, 0.72)'
    ctx.fill()
    ctx.strokeStyle = '#1e1c1a'
    ctx.lineWidth = 3.4
    ctx.stroke()

    // Crisp white diagonal lens glint
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x + 6, y + 12)
    ctx.lineTo(x + 12, y + 5)
    ctx.stroke()
  }

  // Temple arms
  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(47, 76)
  ctx.lineTo(34, 74)
  ctx.moveTo(117, 76)
  ctx.lineTo(130, 74)
  // Bridge
  ctx.moveTo(76, 77)
  ctx.quadraticCurveTo(82, 73, 88, 77)
  ctx.stroke()

  drawLens(47, 70, 29, 20, 6)
  drawLens(88, 70, 29, 20, 6)
}

function drawNightSky(ctx: CanvasRenderingContext2D) {
  // Golden crescent moon above cat's back
  ctx.save()
  ctx.translate(174, 30)
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0.35 * Math.PI, 1.85 * Math.PI, false)
  ctx.quadraticCurveTo(-2, -2, 5.4, 10.7)
  ctx.closePath()
  ctx.fillStyle = '#fde68a'
  ctx.fill()
  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.restore()

  // Two tiny 4-point twinkling stars
  const drawStar = (cx: number, cy: number, r: number) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.beginPath()
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      const mid = a + Math.PI / 4
      ctx.lineTo(Math.cos(mid) * (r * 0.32), Math.sin(mid) * (r * 0.32))
    }
    ctx.closePath()
    ctx.fillStyle = '#fef08a'
    ctx.fill()
    ctx.restore()
  }

  drawStar(146, 22, 6)
  drawStar(202, 46, 5)
}

function drawCatFrame(
  ctx: CanvasRenderingContext2D,
  eyeOffset: EyeOffset,
  blinking: boolean,
  showTongue: boolean,
  mood: CatWeatherMood
) {
  const paths = getPaths()

  // Cozy Doodle Cushion
  ctx.beginPath()
  ctx.ellipse(120, 138, 98, 26, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#5e6675'
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = '#1e1c1a'
  ctx.stroke()

  ctx.beginPath()
  ctx.ellipse(120, 132, 82, 17, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#768092'
  ctx.fill()

  // Striped Tail
  ctx.fillStyle = '#b5aa9c'
  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  ctx.fill(paths.tail)
  ctx.stroke(paths.tail)

  ctx.strokeStyle = '#5c5349'
  ctx.lineWidth = 3.5
  ctx.lineCap = 'round'
  ctx.stroke(paths.tailStripes)

  // Horizontal Lying Chubby Cat Silhouette
  ctx.fillStyle = '#b5aa9c'
  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  ctx.fill(paths.body)
  ctx.stroke(paths.body)

  // 3 Tiny Forehead Tabby Stripes
  ctx.strokeStyle = '#5c5349'
  ctx.lineWidth = 4.2
  ctx.lineCap = 'round'
  ctx.stroke(paths.foreheadStripes)

  // 2 Cute Dorsal Back Stripes
  ctx.fillStyle = '#8b8072'
  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.fill(paths.backStripe1)
  ctx.stroke(paths.backStripe1)
  ctx.fill(paths.backStripe2)
  ctx.stroke(paths.backStripe2)

  // Minimal Dark Whiskers tucked inside cheeks
  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(46, 84)
  ctx.lineTo(34, 82)
  ctx.moveTo(46, 91)
  ctx.lineTo(35, 93)
  ctx.moveTo(118, 84)
  ctx.lineTo(130, 82)
  ctx.moveTo(118, 91)
  ctx.lineTo(129, 93)
  ctx.stroke()

  // Eyes
  if (blinking) {
    ctx.strokeStyle = '#1e1c1a'
    ctx.lineWidth = 3.5
    ctx.lineCap = 'round'
    ctx.stroke(paths.blinkLeft)
    ctx.stroke(paths.blinkRight)
  } else {
    const drawEye = (cx: number, cy: number) => {
      ctx.beginPath()
      ctx.arc(cx, cy, 10, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.lineWidth = 3.5
      ctx.strokeStyle = '#1e1c1a'
      ctx.stroke()

      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, 9.5, 0, Math.PI * 2)
      ctx.clip()
      ctx.beginPath()
      ctx.arc(cx + eyeOffset.x, cy + eyeOffset.y, 6.5, 0, Math.PI * 2)
      ctx.fillStyle = '#1e1c1a'
      ctx.fill()
      ctx.restore()
    }
    drawEye(62, 80)
    drawEye(102, 80)
  }

  // Cute Pink Blep Tongue (on hover or click)
  if (showTongue) {
    ctx.fillStyle = '#f28ca8'
    ctx.strokeStyle = '#1e1c1a'
    ctx.lineWidth = 2.8
    ctx.lineJoin = 'round'
    ctx.fill(paths.tongue)
    ctx.stroke(paths.tongue)
  }

  // Tiny Nose & :3 Mouth
  ctx.fillStyle = '#1e1c1a'
  ctx.fill(paths.nose)

  ctx.strokeStyle = '#1e1c1a'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(paths.mouth)

  // Weather-reactive accessories & mood props
  if (mood === 'sunny') {
    drawSunglasses(ctx)
  } else if (mood === 'cold') {
    drawScarf(ctx)
  } else if (mood === 'snow') {
    drawScarf(ctx)
    drawSnowflakes(ctx)
  } else if (mood === 'rain') {
    drawUmbrellaAndRain(ctx)
  } else if (mood === 'night') {
    drawNightSky(ctx)
  }
}

/**
 * Simple chubby doodle cat lying on a cushion, rendered on a Retina-scaled
 * `<canvas>` so forced dark-mode scripts (like Brave iOS Night Mode) cannot
 * invert its colors. Pupils smoothly track pointer movement, blink at random
 * intervals, and stick out a pink tongue on hover/click.
 */
export default function CatMascot({
  size = 'lg',
  className = '',
  moodOverride,
}: {
  size?: 'sm' | 'lg'
  className?: string
  moodOverride?: CatWeatherMood
}) {
  const locale = useLocale()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rectRef = useRef<{
    left: number
    top: number
    width: number
    height: number
  } | null>(null)
  const rafRef = useRef<number | null>(null)
  const petTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const eyeOffsetRef = useRef<EyeOffset>({ x: 0, y: 0 })
  const blinkingRef = useRef(false)
  const hoveredRef = useRef(false)
  const wiggleRef = useRef(false)
  const moodRef = useRef<CatWeatherMood>(moodOverride ?? 'default')
  const [weatherState, setWeatherState] = useState<CatWeatherState>({
    mood: moodOverride ?? 'default',
    temp: null,
    description: null,
  })

  const measureCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const r = canvas.getBoundingClientRect()
    const measured = {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    }
    rectRef.current = measured
    return measured
  }, [])

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = rectRef.current ?? measureCanvas()
    if (!rect || rect.width === 0 || rect.height === 0) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const targetW = Math.round(rect.width * dpr)
    const targetH = Math.round(rect.height * dpr)
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, targetW, targetH)

    // Fit viewBox (0 0 236 172) preserving aspect ratio
    const scale = Math.min(targetW / VIEWBOX_W, targetH / VIEWBOX_H)
    const offsetX = (targetW - VIEWBOX_W * scale) / 2
    const offsetY = (targetH - VIEWBOX_H * scale) / 2 - VIEWBOX_Y * scale
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY)

    drawCatFrame(
      ctx,
      eyeOffsetRef.current,
      blinkingRef.current,
      hoveredRef.current || wiggleRef.current,
      moodRef.current
    )
  }, [measureCanvas])

  const scheduleDraw = useCallback(() => {
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      renderCanvas()
    })
  }, [renderCanvas])

  useEffect(() => {
    if (moodOverride) {
      moodRef.current = moodOverride
      scheduleDraw()
      return
    }

    let cancelled = false
    const runFetch = () => {
      if (cancelled) return
      void fetchSharedShinjukuWeather().then((next) => {
        if (cancelled) return
        moodRef.current = next.mood
        setWeatherState(next)
        scheduleDraw()
      })
    }

    const w = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number }
      ) => number
      cancelIdleCallback?: (id: number) => void
    }
    let idleId: number | null = null
    let timerId: ReturnType<typeof setTimeout> | null = null

    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(runFetch, { timeout: 1500 })
    } else {
      timerId = setTimeout(runFetch, 400)
    }

    return () => {
      cancelled = true
      if (idleId !== null && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId)
      }
      if (timerId !== null) {
        clearTimeout(timerId)
      }
    }
  }, [moodOverride, scheduleDraw])

  useEffect(() => {
    if (typeof window === 'undefined') return
    measureCanvas()
    renderCanvas()

    const canvas = canvasRef.current
    const resizeObserver =
      canvas && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            measureCanvas()
            renderCanvas()
          })
        : null
    if (canvas && resizeObserver) {
      resizeObserver.observe(canvas)
    }

    const invalidateRect = () => {
      rectRef.current = null
    }
    window.addEventListener('scroll', invalidateRect, { passive: true })
    window.addEventListener('resize', invalidateRect, { passive: true })

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches
    if (reducedMotion) {
      return () => {
        resizeObserver?.disconnect()
        window.removeEventListener('scroll', invalidateRect)
        window.removeEventListener('resize', invalidateRect)
      }
    }

    const updateFromPointer = (clientX: number, clientY: number) => {
      const rect = rectRef.current ?? measureCanvas()
      if (!rect || rect.width === 0 || rect.height === 0) return

      const faceCenterX = rect.left + (82 / VIEWBOX_W) * rect.width
      const faceCenterY = rect.top + (80 / VIEWBOX_H) * rect.height

      const dx = clientX - faceCenterX
      const dy = clientY - faceCenterY
      const dist = Math.hypot(dx, dy)
      if (dist < 1) {
        eyeOffsetRef.current = { x: 0, y: 0 }
      } else {
        const strength = Math.min(1, dist / 160)
        eyeOffsetRef.current = {
          x: (dx / dist) * MAX_PUPIL_OFFSET * strength,
          y: (dy / dist) * MAX_PUPIL_OFFSET * strength,
        }
      }
      scheduleDraw()
    }

    const onPointerMove = (event: PointerEvent) => {
      updateFromPointer(event.clientX, event.clientY)
    }

    const onPointerDown = (event: PointerEvent) => {
      updateFromPointer(event.clientX, event.clientY)
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })

    let blinkTimeout: ReturnType<typeof setTimeout> | null = null
    let nextBlinkTimeout: ReturnType<typeof setTimeout> | null = null
    const scheduleBlink = () => {
      const delay = 2800 + Math.random() * 3200
      nextBlinkTimeout = setTimeout(() => {
        if (document.hidden) {
          scheduleBlink()
          return
        }
        blinkingRef.current = true
        scheduleDraw()
        blinkTimeout = setTimeout(() => {
          blinkingRef.current = false
          scheduleDraw()
          scheduleBlink()
        }, 150)
      }, delay)
    }
    scheduleBlink()

    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener('scroll', invalidateRect)
      window.removeEventListener('resize', invalidateRect)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      if (nextBlinkTimeout) clearTimeout(nextBlinkTimeout)
      if (blinkTimeout) clearTimeout(blinkTimeout)
      for (const id of petTimersRef.current) clearTimeout(id)
      petTimersRef.current = []
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [measureCanvas, renderCanvas, scheduleDraw])

  const handlePet = () => {
    blinkingRef.current = true
    wiggleRef.current = true
    scheduleDraw()
    const t1 = setTimeout(() => {
      blinkingRef.current = false
      scheduleDraw()
    }, 180)
    const t2 = setTimeout(() => {
      wiggleRef.current = false
      scheduleDraw()
    }, 300)
    petTimersRef.current.push(t1, t2)
  }

  const sizeClasses =
    size === 'sm' ? 'h-9 w-[3.25rem]' : 'h-36 w-48 sm:h-44 sm:w-60'

  const tooltip = formatCatWeatherTooltip(weatherState, locale)

  return (
    <button
      type="button"
      onClick={handlePet}
      onPointerEnter={() => {
        hoveredRef.current = true
        scheduleDraw()
      }}
      onPointerLeave={() => {
        hoveredRef.current = false
        scheduleDraw()
      }}
      title={tooltip}
      aria-label={tooltip}
      className={`group relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      <canvas ref={canvasRef} className={sizeClasses} aria-hidden="true" />
    </button>
  )
}
