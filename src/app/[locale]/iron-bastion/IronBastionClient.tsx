'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { trackEvent } from '@/lib/gtag'
import { playSoundEvent } from '@/src/lib/ironBastion/audio'
import {
  createInitialState,
  EMPTY_INPUT,
  respawnAtCheckpoint,
  stepGame,
} from '@/src/lib/ironBastion/engine'
import { renderGame } from '@/src/lib/ironBastion/renderer'
import { preloadIronBastionSprites } from '@/src/lib/ironBastion/spriteAssets'
import {
  FIXED_DT,
  VIEW_H,
  VIEW_W,
  type GameState,
  type GameStatus,
  type InputState,
} from '@/src/lib/ironBastion/types'
import PageContainer from '../components/layout/PageContainer'
import { focusRing, surfaceCard } from '../components/common/classes'

interface SummarySnapshot {
  status: GameStatus
  score: number
  kills: number
  comradesRescued: number
  totalComrades: number
  elapsedTime: number
  checkpointReached: boolean
}

function toSnapshot(state: GameState): SummarySnapshot {
  return {
    status: state.status,
    score: state.score,
    kills: state.kills,
    comradesRescued: state.comradesRescued,
    totalComrades: state.totalComrades,
    elapsedTime: state.elapsedTime,
    checkpointReached: state.checkpointReached,
  }
}

function formatSeconds(sec: number): string {
  const total = Math.max(0, Math.floor(sec))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

const IronBastionClient: React.FC = () => {
  const t = useTranslations('IronBastionPage')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const gameRef = useRef<GameState>(createInitialState('title'))
  const inputRef = useRef<InputState>({ ...EMPTY_INPUT })
  const mutedRef = useRef<boolean>(false)

  const [muted, setMuted] = useState(false)
  const [summary, setSummary] = useState<SummarySnapshot>(() =>
    toSnapshot(createInitialState('title'))
  )

  const syncSummary = useCallback((state: GameState) => {
    setSummary((prev) => {
      if (
        prev.status === state.status &&
        prev.score === state.score &&
        prev.checkpointReached === state.checkpointReached
      ) {
        return prev
      }
      return toSnapshot(state)
    })
  }, [])

  const startFreshRun = useCallback(() => {
    const fresh = createInitialState('playing')
    gameRef.current = fresh
    inputRef.current = { ...EMPTY_INPUT }
    syncSummary(fresh)
    trackEvent('tool_use', { tool: 'iron_bastion', action: 'start' })
  }, [syncSummary])

  const continueFromCheckpoint = useCallback(() => {
    const next = respawnAtCheckpoint(gameRef.current)
    gameRef.current = next
    inputRef.current = { ...EMPTY_INPUT }
    syncSummary(next)
  }, [syncSummary])

  const togglePause = useCallback(() => {
    const st = gameRef.current
    if (st.status === 'playing') {
      st.status = 'paused'
      syncSummary(st)
    } else if (st.status === 'paused') {
      st.status = 'playing'
      syncSummary(st)
    }
  }, [syncSummary])

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      mutedRef.current = !prev
      return !prev
    })
  }, [])

  // Keyboard controls
  useEffect(() => {
    const keyMap: Record<string, keyof InputState> = {
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      ArrowUp: 'up',
      KeyW: 'up',
      ArrowDown: 'down',
      KeyS: 'down',
      KeyJ: 'shoot',
      KeyZ: 'shoot',
      Space: 'shoot',
      KeyK: 'jump',
      KeyX: 'jump',
      KeyL: 'grenade',
      KeyC: 'grenade',
      KeyE: 'tank',
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (
          gameRef.current.status === 'playing' ||
          gameRef.current.status === 'paused'
        ) {
          e.preventDefault()
          togglePause()
        }
        return
      }
      if (e.code === 'Enter' && gameRef.current.status === 'title') {
        e.preventDefault()
        startFreshRun()
        return
      }

      const mapped = keyMap[e.code]
      if (!mapped) return
      if (e.code.startsWith('Arrow') || e.code === 'Space') {
        e.preventDefault()
      }
      inputRef.current[mapped] = true
    }

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = keyMap[e.code]
      if (!mapped) return
      inputRef.current[mapped] = false
    }

    const onBlur = () => {
      inputRef.current = { ...EMPTY_INPUT }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [startFreshRun, togglePause])

  // Fixed-timestep 60 FPS game loop
  useEffect(() => {
    preloadIronBastionSprites()
    let rafId = 0
    let lastTime = performance.now()
    let accumulator = 0

    const loop = (now: number) => {
      const frameDt = Math.min(0.1, (now - lastTime) / 1000)
      lastTime = now

      const state = gameRef.current
      if (state.status === 'playing') {
        accumulator += frameDt
        while (accumulator >= FIXED_DT) {
          stepGame(state, inputRef.current, FIXED_DT)
          accumulator -= FIXED_DT
        }
        if (state.soundQueue.length > 0) {
          for (const sound of state.soundQueue) {
            playSoundEvent(sound, mutedRef.current)
          }
          state.soundQueue.length = 0
        }
        if (state.status !== 'playing') {
          syncSummary(state)
        }
      }

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          renderGame(ctx, state)
        }
      }

      rafId = window.requestAnimationFrame(loop)
    }

    rafId = window.requestAnimationFrame(loop)
    return () => window.cancelAnimationFrame(rafId)
  }, [syncSummary])

  const bindTouch = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      inputRef.current[key] = true
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault()
      inputRef.current[key] = false
    },
    onPointerLeave: () => {
      inputRef.current[key] = false
    },
    onPointerCancel: () => {
      inputRef.current[key] = false
    },
  })

  return (
    <PageContainer title={t('title')}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">{t('subtitle')}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className={`rounded-lg border border-raised bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent ${focusRing}`}
          >
            {muted ? t('unmute') : t('mute')}
          </button>
          {summary.status === 'playing' || summary.status === 'paused' ? (
            <button
              type="button"
              onClick={togglePause}
              className={`rounded-lg border border-raised bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent ${focusRing}`}
            >
              {summary.status === 'paused' ? t('resume') : t('pause')}
            </button>
          ) : null}
          {summary.status !== 'title' ? (
            <button
              type="button"
              onClick={startFreshRun}
              className={`rounded-lg border border-raised bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent ${focusRing}`}
            >
              {t('restart')}
            </button>
          ) : null}
        </div>
      </div>

      {/* Main 16:9 Arcade Viewport */}
      <div className="relative overflow-hidden rounded-2xl border border-raised bg-[#0b090e] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={VIEW_W * 2}
          height={VIEW_H * 2}
          className="block aspect-video w-full select-none [image-rendering:pixelated]"
        />

        {/* Title Overlay */}
        {summary.status === 'title' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 p-4 text-center backdrop-blur-[2px]">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">
              {t('missionBadge')}
            </p>
            <h2 className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-md text-xs text-slate-300 sm:text-sm">
              {t('briefing')}
            </p>
            <button
              type="button"
              onClick={startFreshRun}
              className={`mt-5 rounded-xl bg-red-600 px-6 py-2.5 font-mono text-sm font-bold text-white shadow-lg transition hover:bg-red-500 ${focusRing}`}
            >
              {t('startMission')}
            </button>
          </div>
        ) : null}

        {/* Paused Overlay */}
        {summary.status === 'paused' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 p-4 text-center">
            <h2 className="font-mono text-2xl font-bold text-amber-300">
              {t('pausedTitle')}
            </h2>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={togglePause}
                className={`rounded-xl bg-accent px-5 py-2 font-mono text-xs font-bold text-white transition hover:opacity-90 ${focusRing}`}
              >
                {t('resume')}
              </button>
              <button
                type="button"
                onClick={startFreshRun}
                className={`rounded-xl border border-raised bg-surface px-5 py-2 font-mono text-xs font-bold text-ink transition hover:border-accent ${focusRing}`}
              >
                {t('restart')}
              </button>
            </div>
          </div>
        ) : null}

        {/* Game Over Overlay */}
        {summary.status === 'gameover' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-4 text-center">
            <h2 className="font-mono text-2xl font-extrabold text-red-400 sm:text-3xl">
              {t('gameOverTitle')}
            </h2>
            <p className="mt-2 font-mono text-xs text-slate-300">
              {t('statsLine', {
                score: summary.score,
                kills: summary.kills,
                rescued: summary.comradesRescued,
                total: summary.totalComrades,
              })}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {summary.checkpointReached ? (
                <button
                  type="button"
                  onClick={continueFromCheckpoint}
                  className={`rounded-xl bg-emerald-600 px-5 py-2 font-mono text-xs font-bold text-white transition hover:bg-emerald-500 ${focusRing}`}
                >
                  {t('continueCheckpoint')}
                </button>
              ) : null}
              <button
                type="button"
                onClick={startFreshRun}
                className={`rounded-xl bg-red-600 px-5 py-2 font-mono text-xs font-bold text-white transition hover:bg-red-500 ${focusRing}`}
              >
                {t('retryLevel')}
              </button>
            </div>
          </div>
        ) : null}

        {/* Victory Overlay */}
        {summary.status === 'victory' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-4 text-center">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              {t('missionBadge')}
            </p>
            <h2 className="mt-1 font-mono text-2xl font-extrabold text-amber-300 sm:text-3xl">
              {t('victoryTitle')}
            </h2>
            <p className="mt-2 font-mono text-xs text-slate-200 sm:text-sm">
              {t('victoryStats', {
                score: summary.score,
                kills: summary.kills,
                rescued: summary.comradesRescued,
                total: summary.totalComrades,
                time: formatSeconds(summary.elapsedTime),
              })}
            </p>
            <button
              type="button"
              onClick={startFreshRun}
              className={`mt-5 rounded-xl bg-amber-500 px-6 py-2.5 font-mono text-xs font-bold text-slate-950 transition hover:bg-amber-400 ${focusRing}`}
            >
              {t('playAgain')}
            </button>
          </div>
        ) : null}
      </div>

      {/* Mobile / Touch On-Screen Arcade Controls */}
      <div className="mt-4 flex items-center justify-between gap-4 select-none touch-none lg:hidden">
        {/* D-Pad */}
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            aria-label="Aim Up"
            {...bindTouch('up')}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-raised bg-surface text-sm font-bold text-ink active:bg-accent active:text-white"
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            aria-label="Move Left"
            {...bindTouch('left')}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-raised bg-surface text-sm font-bold text-ink active:bg-accent active:text-white"
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="Crouch / Aim Down"
            {...bindTouch('down')}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-raised bg-surface text-sm font-bold text-ink active:bg-accent active:text-white"
          >
            ▼
          </button>
          <button
            type="button"
            aria-label="Move Right"
            {...bindTouch('right')}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-raised bg-surface text-sm font-bold text-ink active:bg-accent active:text-white"
          >
            ▶
          </button>
        </div>

        {/* Arcade Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            {...bindTouch('shoot')}
            className="flex h-12 w-16 items-center justify-center rounded-xl bg-red-600/90 font-mono text-xs font-bold text-white active:bg-red-500"
          >
            {t('touchFire')}
          </button>
          <button
            type="button"
            {...bindTouch('jump')}
            className="flex h-12 w-16 items-center justify-center rounded-xl bg-blue-600/90 font-mono text-xs font-bold text-white active:bg-blue-500"
          >
            {t('touchJump')}
          </button>
          <button
            type="button"
            {...bindTouch('grenade')}
            className="flex h-12 w-16 items-center justify-center rounded-xl bg-amber-600/90 font-mono text-xs font-bold text-white active:bg-amber-500"
          >
            {t('touchBomb')}
          </button>
          <button
            type="button"
            {...bindTouch('tank')}
            className="flex h-12 w-16 items-center justify-center rounded-xl bg-emerald-600/90 font-mono text-xs font-bold text-white active:bg-emerald-500"
          >
            {t('touchTank')}
          </button>
        </div>
      </div>

      {/* Controls & Intel Reference Card */}
      <div
        className={`${surfaceCard} mt-5 grid gap-4 p-4 sm:grid-cols-2 sm:p-5`}
      >
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            {t('controlsHeading')}
          </h3>
          <ul className="mt-2 space-y-1 font-mono text-xs text-ink">
            <li>{t('controlMove')}</li>
            <li>{t('controlShoot')}</li>
            <li>{t('controlJump')}</li>
            <li>{t('controlGrenade')}</li>
            <li>{t('controlTank')}</li>
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            {t('tipsHeading')}
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-muted">
            <li>• {t('tipBayonet')}</li>
            <li>• {t('tipTank')}</li>
            <li>• {t('tipComrades')}</li>
          </ul>
        </div>
      </div>
    </PageContainer>
  )
}

export default IronBastionClient
