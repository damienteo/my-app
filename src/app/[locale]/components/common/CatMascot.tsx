'use client'

import React, { useEffect, useId, useRef, useState } from 'react'

interface EyeOffset {
  x: number
  y: number
}

const MAX_PUPIL_OFFSET = 3.1

/**
 * Simple chubby doodle cat lying on a cushion (inspired by the owner's
 * Singapura cat). Pupils smoothly track pointer movement, blink periodically,
 * and react with a quick blink + wiggle on click. Respects reduced motion.
 */
export default function CatMascot({
  size = 'lg',
  className = '',
}: {
  size?: 'sm' | 'lg'
  className?: string
}) {
  const uid = useId().replace(/:/g, '')
  const leftClipId = `cat-left-eye-${uid}`
  const rightClipId = `cat-right-eye-${uid}`

  const svgRef = useRef<SVGSVGElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const targetOffsetRef = useRef<EyeOffset>({ x: 0, y: 0 })
  const pawAngleRef = useRef(0)
  const [eyeOffset, setEyeOffset] = useState<EyeOffset>({ x: 0, y: 0 })
  const [pawAngle, setPawAngle] = useState(0)
  const [blinking, setBlinking] = useState(false)
  const [wiggle, setWiggle] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches
    if (reducedMotion) return

    const updateFromPointer = (clientX: number, clientY: number) => {
      const svg = svgRef.current
      if (!svg) return
      const rect = svg.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      // Eye midpoint in viewBox (0 0 236 168) is around (82, 74)
      const faceCenterX = rect.left + (82 / 236) * rect.width
      const faceCenterY = rect.top + (74 / 168) * rect.height

      const dx = clientX - faceCenterX
      const dy = clientY - faceCenterY
      const dist = Math.hypot(dx, dy)
      if (dist < 1) {
        targetOffsetRef.current = { x: 0, y: 0 }
      } else {
        const strength = Math.min(1, dist / 160)
        targetOffsetRef.current = {
          x: (dx / dist) * MAX_PUPIL_OFFSET * strength,
          y: (dy / dist) * MAX_PUPIL_OFFSET * strength,
        }

        // Base paw shape (U) points down (+90° in screen coords), so subtract 90°
        const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI - 90
        const delta =
          ((((rawAngle - pawAngleRef.current) % 360) + 540) % 360) - 180
        pawAngleRef.current += delta
      }

      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null
          setEyeOffset(targetOffsetRef.current)
          setPawAngle(pawAngleRef.current)
        })
      }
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
        setBlinking(true)
        blinkTimeout = setTimeout(() => {
          setBlinking(false)
          scheduleBlink()
        }, 150)
      }, delay)
    }
    scheduleBlink()

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      if (nextBlinkTimeout) clearTimeout(nextBlinkTimeout)
      if (blinkTimeout) clearTimeout(blinkTimeout)
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  const handlePet = () => {
    setBlinking(true)
    setWiggle(true)
    setTimeout(() => setBlinking(false), 180)
    setTimeout(() => setWiggle(false), 300)
  }

  const pawOffsetX = eyeOffset.x * 1.4
  const pawOffsetY = wiggle ? -4.5 : eyeOffset.y * 1.2

  const sizeClasses =
    size === 'sm' ? 'h-9 w-[3.25rem]' : 'h-36 w-48 sm:h-44 sm:w-60'

  return (
    <button
      type="button"
      onClick={handlePet}
      aria-label="Cartoon cat mascot"
      className={`group relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center rounded-xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        wiggle ? 'scale-105' : 'hover:scale-[1.03]'
      } ${className}`}
    >
      <svg
        ref={svgRef}
        viewBox="0 16 236 160"
        className={sizeClasses}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={leftClipId}>
            <circle cx="62" cy="80" r="9.5" />
          </clipPath>
          <clipPath id={rightClipId}>
            <circle cx="102" cy="80" r="9.5" />
          </clipPath>
        </defs>

        {/* Cozy Doodle Cushion */}
        <ellipse
          cx="120"
          cy="138"
          rx="98"
          ry="26"
          fill="#5e6675"
          stroke="#1e1c1a"
          strokeWidth="4"
        />
        <ellipse cx="120" cy="132" rx="82" ry="17" fill="#768092" />

        {/* Striped Tail curling off the right rump */}
        <path
          d="M178 122 C200 126, 215 118, 219 104 C221 96, 211 92, 207 100 C203 109, 194 114, 178 111 Z"
          fill="#b5aa9c"
          stroke="#1e1c1a"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M190 113 L188 123 M201 110 L203 119 M210 104 L215 110"
          stroke="#5c5349"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Horizontal Lying Chubby Cat Silhouette */}
        <path
          d="M54 52
             L43 32 Q40 28 38 33 L35 58
             C26 74, 25 100, 32 118
             C38 134, 58 140, 114 140
             C164 140, 186 132, 190 112
             C194 86, 172 64, 134 62
             L126 56
             L121 33 Q119 28 116 32 L105 52
             C90 48, 69 48, 54 52 Z"
          fill="#b5aa9c"
          stroke="#1e1c1a"
          strokeWidth="4"
          strokeLinejoin="round"
        />

        {/* 3 Tiny Forehead Tabby Stripes */}
        <path
          d="M71 50 L72 59 M80 49 L80 60 M89 50 L88 59"
          stroke="#5c5349"
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* 2 Cute Dorsal Back Stripes */}
        <path
          d="M144 64 Q143 75 149 76 Q155 76 155 66"
          fill="#8b8072"
          stroke="#1e1c1a"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M163 70 Q160 81 166 83 Q172 84 174 75"
          fill="#8b8072"
          stroke="#1e1c1a"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Minimal Whiskers */}
        <g stroke="#9a9288" strokeWidth="3" strokeLinecap="round">
          <line x1="35" y1="76" x2="12" y2="71" />
          <line x1="33" y1="86" x2="10" y2="88" />
          <line x1="122" y1="81" x2="140" y2="79" />
          <line x1="122" y1="90" x2="140" y2="92" />
        </g>

        {/* Eyes */}
        {blinking ? (
          <g
            stroke="#1e1c1a"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          >
            <path d="M53 80 Q62 85 71 80" />
            <path d="M93 80 Q102 85 111 80" />
          </g>
        ) : (
          <>
            <circle
              cx="62"
              cy="80"
              r="10"
              fill="#ffffff"
              stroke="#1e1c1a"
              strokeWidth="3.5"
            />
            <g clipPath={`url(#${leftClipId})`}>
              <circle
                cx="62"
                cy="80"
                r="6.5"
                fill="#1e1c1a"
                style={{
                  transform: `translate(${eyeOffset.x.toFixed(2)}px, ${eyeOffset.y.toFixed(2)}px)`,
                  transition: 'transform 55ms linear',
                }}
              />
            </g>

            <circle
              cx="102"
              cy="80"
              r="10"
              fill="#ffffff"
              stroke="#1e1c1a"
              strokeWidth="3.5"
            />
            <g clipPath={`url(#${rightClipId})`}>
              <circle
                cx="102"
                cy="80"
                r="6.5"
                fill="#1e1c1a"
                style={{
                  transform: `translate(${eyeOffset.x.toFixed(2)}px, ${eyeOffset.y.toFixed(2)}px)`,
                  transition: 'transform 55ms linear',
                }}
              />
            </g>
          </>
        )}

        {/* Tiny Nose & :3 Mouth */}
        <path d="M79 86.5 Q82 85 85 86.5 L82 90 Z" fill="#1e1c1a" />
        <path
          d="M73 92.5 Q77.5 97 82 91.5 Q86.5 97 91 92.5"
          fill="none"
          stroke="#1e1c1a"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Tiny Tucked Front Paws pointing smoothly 360° toward cursor */}
        <path
          d="M52 118 C52 126, 66 126, 66 118"
          fill="#b5aa9c"
          stroke="#1e1c1a"
          strokeWidth="3.5"
          strokeLinecap="round"
          style={{
            transform: `translate(${pawOffsetX.toFixed(2)}px, ${pawOffsetY.toFixed(2)}px) rotate(${(wiggle ? pawAngle - 15 : pawAngle).toFixed(1)}deg)`,
            transformOrigin: '59px 122px',
            transition: 'transform 65ms linear',
          }}
        />
        <path
          d="M96 118 C96 126, 110 126, 110 118"
          fill="#b5aa9c"
          stroke="#1e1c1a"
          strokeWidth="3.5"
          strokeLinecap="round"
          style={{
            transform: `translate(${pawOffsetX.toFixed(2)}px, ${pawOffsetY.toFixed(2)}px) rotate(${(wiggle ? pawAngle + 15 : pawAngle).toFixed(1)}deg)`,
            transformOrigin: '103px 122px',
            transition: 'transform 65ms linear',
          }}
        />
      </svg>
    </button>
  )
}
