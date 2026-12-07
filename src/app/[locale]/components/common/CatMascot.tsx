'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'

interface EyeOffset {
  x: number
  y: number
}

const VIEWBOX_Y = 16
const VIEWBOX_W = 236
const VIEWBOX_H = 160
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

function drawCatFrame(
  ctx: CanvasRenderingContext2D,
  eyeOffset: EyeOffset,
  blinking: boolean,
  showTongue: boolean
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
}: {
  size?: 'sm' | 'lg'
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const eyeOffsetRef = useRef<EyeOffset>({ x: 0, y: 0 })
  const blinkingRef = useRef(false)
  const hoveredRef = useRef(false)
  const wiggleRef = useRef(false)
  const [wiggle, setWiggle] = useState(false)

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return

    const dpr = Math.min(window.devicePixelRatio || 1, 3)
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

    // Fit viewBox (0 16 236 160) preserving aspect ratio
    const scale = Math.min(targetW / VIEWBOX_W, targetH / VIEWBOX_H)
    const offsetX = (targetW - VIEWBOX_W * scale) / 2
    const offsetY = (targetH - VIEWBOX_H * scale) / 2 - VIEWBOX_Y * scale
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY)

    drawCatFrame(
      ctx,
      eyeOffsetRef.current,
      blinkingRef.current,
      hoveredRef.current || wiggleRef.current
    )
  }, [])

  const scheduleDraw = useCallback(() => {
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      renderCanvas()
    })
  }, [renderCanvas])

  useEffect(() => {
    if (typeof window === 'undefined') return
    renderCanvas()

    const canvas = canvasRef.current
    const resizeObserver =
      canvas && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => renderCanvas())
        : null
    if (canvas && resizeObserver) {
      resizeObserver.observe(canvas)
    }

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches
    if (reducedMotion) {
      return () => {
        resizeObserver?.disconnect()
      }
    }

    const updateFromPointer = (clientX: number, clientY: number) => {
      const el = canvasRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const faceCenterX = rect.left + (82 / VIEWBOX_W) * rect.width
      const faceCenterY = rect.top + (64 / VIEWBOX_H) * rect.height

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
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      if (nextBlinkTimeout) clearTimeout(nextBlinkTimeout)
      if (blinkTimeout) clearTimeout(blinkTimeout)
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [renderCanvas, scheduleDraw])

  const handlePet = () => {
    blinkingRef.current = true
    wiggleRef.current = true
    setWiggle(true)
    scheduleDraw()
    setTimeout(() => {
      blinkingRef.current = false
      scheduleDraw()
    }, 180)
    setTimeout(() => {
      wiggleRef.current = false
      setWiggle(false)
      scheduleDraw()
    }, 300)
  }

  const sizeClasses =
    size === 'sm' ? 'h-9 w-[3.25rem]' : 'h-36 w-48 sm:h-44 sm:w-60'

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
      aria-label="Cartoon cat mascot"
      className={`group relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center rounded-xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        wiggle ? 'scale-105' : 'hover:scale-[1.03]'
      } ${className}`}
    >
      <canvas ref={canvasRef} className={sizeClasses} aria-hidden="true" />
    </button>
  )
}
