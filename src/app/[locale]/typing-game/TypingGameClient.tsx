'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { trackEvent } from '@/lib/gtag'

import { Paragraph } from '../components/common'
import { focusRing, surfaceCard } from '../components/common/classes'
import PageContainer from '../components/layout/PageContainer'
import {
  createInitialState,
  getActiveTargetDisplay,
  getHudSnapshot,
  handleKeyChar,
  loadWordBank,
  startNewGame,
  stepGame,
  unlockTarget,
  type EngineCallbacks,
} from '../../../lib/typingGame/engine'
import { RetroSoundEngine } from '../../../lib/typingGame/sound'
import {
  CANVAS_H,
  CANVAS_W,
  renderTypingGame,
} from '../../../lib/typingGame/sprites'
import type {
  GameMode,
  HudSnapshot,
  TypingGameState,
} from '../../../lib/typingGame/types'

const HeartIcon: React.FC<{ filled: boolean }> = ({ filled }) => (
  <svg
    viewBox="0 0 16 16"
    className={`h-4 w-4 transition-transform ${
      filled ? 'scale-100 text-rose-500' : 'scale-90 text-raised'
    }`}
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M4 2h3v1h2V2h3v1h2v4h-1v2h-2v2H9v2H7v-2H5V9H3V7H2V3h2V2z" />
  </svg>
)

const TypingGameClient: React.FC = () => {
  const t = useTranslations('TypingGamePage')
  const locale = useLocale()
  const initialMode: GameMode = locale === 'jp' ? 'jp' : 'en'

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const mobileInputRef = useRef<HTMLInputElement | null>(null)
  const stateRef = useRef<TypingGameState>(createInitialState(initialMode))
  const soundRef = useRef<RetroSoundEngine | null>(null)

  const [mode, setMode] = useState<GameMode>(initialMode)
  const [muted, setMuted] = useState<boolean>(true)
  const [hud, setHud] = useState<HudSnapshot>(() =>
    getHudSnapshot(createInitialState(initialMode))
  )
  const [activeTarget, setActiveTarget] =
    useState<ReturnType<typeof getActiveTargetDisplay>>(null)

  const syncHud = useCallback(() => {
    setHud(getHudSnapshot(stateRef.current))
    setActiveTarget(getActiveTargetDisplay(stateRef.current))
  }, [])

  const getCallbacks = useCallback((): EngineCallbacks => {
    return {
      onShot: () => soundRef.current?.playShot(),
      onKill: (kind) => soundRef.current?.playKill(kind === 'boss'),
      onBossHit: () => soundRef.current?.playBossHit(),
      onMistype: () => soundRef.current?.playMistype(),
      onDamage: () => soundRef.current?.playDamage(),
      onPowerUp: (kind) => soundRef.current?.playPowerUp(kind),
      onWaveChange: (_wave, isBoss) => soundRef.current?.playWaveStart(isBoss),
      onGameOver: () => {
        soundRef.current?.playGameOver()
        syncHud()
      },
    }
  }, [syncHud])

  // Initialize sound engine once and preload word bank after hydration
  useEffect(() => {
    const sound = new RetroSoundEngine()
    sound.setMuted(true)
    soundRef.current = sound
    void loadWordBank()
    return () => {
      sound.dispose()
      soundRef.current = null
    }
  }, [])

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev
      soundRef.current?.setMuted(next)
      return next
    })
  }, [])

  const focusMobileInput = useCallback(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 640) return
    mobileInputRef.current?.focus({ preventScroll: true })
  }, [])

  const handleStart = useCallback(
    (selectedMode: GameMode = mode) => {
      void loadWordBank().then(() => {
        trackEvent('typing_game_start', { mode: selectedMode })
        stateRef.current = startNewGame(selectedMode)
        soundRef.current?.playWaveStart(false)
        syncHud()
        focusMobileInput()
      })
    },
    [focusMobileInput, mode, syncHud]
  )

  const handleTogglePause = useCallback(() => {
    const st = stateRef.current
    if (st.status === 'playing') {
      st.status = 'paused'
      syncHud()
    } else if (st.status === 'paused') {
      st.status = 'playing'
      syncHud()
      focusMobileInput()
    }
  }, [focusMobileInput, syncHud])

  const handleBackToMenu = useCallback(() => {
    stateRef.current = createInitialState(mode)
    syncHud()
  }, [mode, syncHud])

  const handleSelectMode = useCallback(
    (nextMode: GameMode) => {
      setMode(nextMode)
      if (stateRef.current.status !== 'playing') {
        stateRef.current.mode = nextMode
        syncHud()
      }
    },
    [syncHud]
  )

  // Main 60fps requestAnimationFrame loop (zero React re-renders per frame)
  useEffect(() => {
    let rafId = 0
    let lastTime = performance.now()
    let hudTimer = 0
    const callbacks = getCallbacks()

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000)
      lastTime = now

      const st = stateRef.current
      if (st.status === 'playing') {
        stepGame(st, dt, callbacks)
        hudTimer += dt
        if (hudTimer >= 0.25) {
          hudTimer = 0
          setHud(getHudSnapshot(st))
          setActiveTarget(getActiveTargetDisplay(st))
        }
      } else {
        // Keep stars/fog gently animated on title/paused screens
        st.elapsedSeconds += dt * 0.4
      }

      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (ctx) {
        renderTypingGame(ctx, st)
      }

      rafId = window.requestAnimationFrame(tick)
    }

    const startLoop = () => {
      if (rafId !== 0) return
      lastTime = performance.now()
      rafId = window.requestAnimationFrame(tick)
    }

    const stopLoop = () => {
      if (rafId === 0) return
      window.cancelAnimationFrame(rafId)
      rafId = 0
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop()
      } else {
        startLoop()
      }
    }

    if (!document.hidden) {
      startLoop()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      stopLoop()
    }
  }, [getCallbacks])

  // Desktop keyboard listener
  useEffect(() => {
    const callbacks = getCallbacks()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const st = stateRef.current
      if (st.status === 'title' || st.status === 'gameover') {
        if (event.key === 'Enter') {
          event.preventDefault()
          handleStart(mode)
        }
        return
      }

      if (st.status === 'paused') {
        if (event.key === 'Escape' || event.key === 'Enter') {
          event.preventDefault()
          handleTogglePause()
        }
        return
      }

      // Playing state
      if (event.key === 'Escape') {
        event.preventDefault()
        if (st.lockedEnemyId !== null) {
          unlockTarget(st)
        } else {
          handleTogglePause()
        }
        return
      }

      if (event.key === 'Tab') {
        event.preventDefault()
        unlockTarget(st)
        return
      }

      // When the mobile input is focused, let it handle printable keys (including Space)
      // via onChange instead of calling preventDefault() on Space and dropping the input.
      if (document.activeElement === mobileInputRef.current) return

      if (event.key === ' ') {
        // Prevent page scrolling when typing spaces in multi-word English phrases
        event.preventDefault()
      }

      if (event.key.length === 1) {
        handleKeyChar(st, event.key, callbacks)
        setHud(getHudSnapshot(st))
        setActiveTarget(getActiveTargetDisplay(st))
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [getCallbacks, handleStart, handleTogglePause, mode])

  // Mobile software keyboard handler
  const handleMobileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const val = event.target.value
    if (!val) return
    const callbacks = getCallbacks()
    for (const ch of val) {
      handleKeyChar(stateRef.current, ch, callbacks)
    }
    event.target.value = ''
    syncHud()
  }

  return (
    <PageContainer title={t('title')}>
      <Paragraph
        className={
          hud.status === 'playing' ? 'hidden max-w-2xl sm:block' : 'max-w-2xl'
        }
      >
        {t('subtitle')}
      </Paragraph>

      {/* Top Arcade HUD Bar */}
      <div
        className={`${surfaceCard} mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:mt-4 sm:gap-3 sm:px-4 sm:py-2.5`}
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* HP Hearts */}
          <div
            className="flex items-center gap-1"
            aria-label={`HP ${hud.hp} / ${hud.maxHp}`}
          >
            {Array.from({ length: hud.maxHp }).map((_, idx) => (
              <HeartIcon key={idx} filled={idx < hud.hp} />
            ))}
          </div>

          {/* Wave Pill */}
          <span
            className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold uppercase ${
              hud.isBossWave
                ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/50'
                : 'bg-[#1761FF]/20 text-blue-300 ring-1 ring-[#1761FF]/40'
            }`}
          >
            {hud.isBossWave
              ? t('bossWave', { wave: hud.wave })
              : t('wave', { wave: hud.wave })}
          </span>

          {/* Active Freeze Indicator */}
          {hud.freezeRemaining > 0 && (
            <span className="rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-xs font-bold text-sky-300 ring-1 ring-sky-400/50">
              {t('freezeActive')} {hud.freezeRemaining}s
            </span>
          )}
        </div>

        {/* Live Stats + Controls */}
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span className="text-ink">
            {t('score')}:{' '}
            <strong className="text-blue-300">
              {hud.score.toLocaleString()}
            </strong>
          </span>
          {hud.combo >= 3 && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-300">
              {t('combo', { count: hud.combo })}
            </span>
          )}
          <span className="hidden text-muted sm:inline">
            {t('wpm', { wpm: hud.wpm })}
          </span>
          <span className="hidden text-muted sm:inline">
            {t('accuracy', { accuracy: hud.accuracy })}
          </span>

          {(hud.status === 'playing' || hud.status === 'paused') && (
            <button
              type="button"
              onClick={handleTogglePause}
              className={`min-h-10 rounded-md border border-raised bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent sm:min-h-0 sm:px-2.5 sm:py-1 ${focusRing}`}
            >
              {hud.status === 'paused' ? t('resume') : t('pause')}
            </button>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={!muted}
            className={`min-h-10 rounded-md border border-raised bg-canvas px-3 py-1.5 text-xs font-medium transition sm:min-h-0 sm:px-2.5 sm:py-1 ${focusRing} ${
              muted
                ? 'text-muted hover:text-ink'
                : 'border-accent/60 text-blue-300'
            }`}
          >
            {muted ? `🔇 ${t('soundOff')}` : `🔊 ${t('soundOn')}`}
          </button>
        </div>
      </div>

      {/* Main 16-Bit Pixel-Art Game Stage */}
      <div
        className={`relative mt-2.5 overflow-hidden rounded-2xl border border-raised bg-[#060812] shadow-2xl sm:mt-3 sm:min-h-0 ${
          hud.status === 'playing' ? 'min-h-[235px]' : 'min-h-[340px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={() => {
            if (stateRef.current.status === 'playing') {
              focusMobileInput()
            }
          }}
          className={`block w-full select-none object-cover [image-rendering:pixelated] sm:aspect-[16/9] sm:h-auto sm:object-fill ${
            hud.status === 'playing' ? 'h-[235px]' : 'h-[340px]'
          }`}
        />

        {/* Title Screen Overlay */}
        {hud.status === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-[#060812]/80 p-3 text-center backdrop-blur-[2px] sm:p-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-400 sm:text-xs">
              16-BIT ARCADE SURVIVAL
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:mt-2 sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-1.5 max-w-md text-xs text-muted sm:mt-2 sm:text-sm">
              {t('subtitle')}
            </p>

            {/* Mode Selector (English / Japanese Romaji / FE IT Exam) */}
            <div
              role="group"
              aria-label="Typing mode"
              className="mt-4 inline-flex flex-wrap justify-center gap-1 rounded-xl border border-raised bg-canvas/90 p-1 sm:mt-5"
            >
              <button
                type="button"
                onClick={() => handleSelectMode('en')}
                aria-pressed={mode === 'en'}
                className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:min-h-0 sm:px-4 sm:text-sm ${focusRing} ${
                  mode === 'en'
                    ? 'bg-[#1761FF] text-white shadow'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {t('modeEnglish')}
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('jp')}
                aria-pressed={mode === 'jp'}
                className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:min-h-0 sm:px-4 sm:text-sm ${focusRing} ${
                  mode === 'jp'
                    ? 'bg-[#1761FF] text-white shadow'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {t('modeJapanese')}
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('fe')}
                aria-pressed={mode === 'fe'}
                className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:min-h-0 sm:px-4 sm:text-sm ${focusRing} ${
                  mode === 'fe'
                    ? 'bg-[#1761FF] text-white shadow'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {t('modeFeExam')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleStart(mode)}
              className={`mt-4 rounded-xl bg-[#1761FF] px-7 py-2.5 font-mono text-sm font-bold uppercase tracking-wider text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-500 sm:mt-5 sm:py-3 ${focusRing}`}
            >
              {t('startGame')}
            </button>
          </div>
        )}

        {/* Pause Overlay */}
        {hud.status === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060812]/80 p-4 text-center backdrop-blur-xs">
            <h2 className="font-mono text-2xl font-bold uppercase tracking-widest text-white">
              {t('pausedTitle')}
            </h2>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleTogglePause}
                className={`rounded-xl bg-[#1761FF] px-6 py-2.5 font-mono text-sm font-bold text-white transition hover:bg-blue-500 ${focusRing}`}
              >
                {t('resume')}
              </button>
              <button
                type="button"
                onClick={() => handleStart(mode)}
                className={`rounded-xl border border-raised bg-surface px-5 py-2.5 font-mono text-sm font-semibold text-ink transition hover:border-accent ${focusRing}`}
              >
                {t('playAgain')}
              </button>
              <button
                type="button"
                onClick={handleBackToMenu}
                className={`rounded-xl border border-raised bg-canvas px-5 py-2.5 font-mono text-sm font-semibold text-muted transition hover:border-accent hover:text-ink ${focusRing}`}
              >
                {t('backToMenu')}
              </button>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {hud.status === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-[#09040a]/85 p-3 text-center backdrop-blur-xs sm:p-4">
            <h2 className="font-mono text-2xl font-extrabold uppercase tracking-widest text-rose-500 sm:text-4xl">
              {t('gameOverTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-muted sm:mt-1 sm:text-sm">
              {t('gameOverSubtitle')}
            </p>

            <div className="mt-2.5 grid grid-cols-3 gap-2 sm:mt-4 sm:gap-3">
              <div className="rounded-xl border border-raised bg-surface/90 px-3 py-2">
                <p className="text-[10px] uppercase text-muted">
                  {t('waveReached')}
                </p>
                <p className="font-mono text-lg font-bold text-white">
                  {hud.wave}
                </p>
              </div>
              <div className="rounded-xl border border-raised bg-surface/90 px-3 py-2">
                <p className="text-[10px] uppercase text-muted">{t('score')}</p>
                <p className="font-mono text-lg font-bold text-blue-300">
                  {hud.score.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-raised bg-surface/90 px-3 py-2">
                <p className="text-[10px] uppercase text-muted">{t('kills')}</p>
                <p className="font-mono text-lg font-bold text-emerald-300">
                  {hud.kills}
                </p>
              </div>
              <div className="rounded-xl border border-raised bg-surface/90 px-3 py-2">
                <p className="text-[10px] uppercase text-muted">WPM</p>
                <p className="font-mono text-base font-bold text-ink">
                  {hud.wpm}
                </p>
              </div>
              <div className="rounded-xl border border-raised bg-surface/90 px-3 py-2">
                <p className="text-[10px] uppercase text-muted">ACC</p>
                <p className="font-mono text-base font-bold text-ink">
                  {hud.accuracy}%
                </p>
              </div>
              <div className="rounded-xl border border-raised bg-surface/90 px-3 py-2">
                <p className="text-[10px] uppercase text-muted">
                  {t('bestCombo')}
                </p>
                <p className="font-mono text-base font-bold text-amber-300">
                  {hud.bestCombo}x
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4 sm:gap-3">
              <div
                role="group"
                aria-label="Typing mode"
                className="inline-flex flex-wrap justify-center gap-1 rounded-xl border border-raised bg-canvas/90 p-1"
              >
                <button
                  type="button"
                  onClick={() => handleSelectMode('en')}
                  aria-pressed={mode === 'en'}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${focusRing} ${
                    mode === 'en'
                      ? 'bg-[#1761FF] text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {t('modeEnglish')}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectMode('jp')}
                  aria-pressed={mode === 'jp'}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${focusRing} ${
                    mode === 'jp'
                      ? 'bg-[#1761FF] text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {t('modeJapanese')}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectMode('fe')}
                  aria-pressed={mode === 'fe'}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${focusRing} ${
                    mode === 'fe'
                      ? 'bg-[#1761FF] text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {t('modeFeExam')}
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleStart(mode)}
                className={`rounded-xl bg-[#1761FF] px-6 py-2.5 font-mono text-sm font-bold uppercase tracking-wider text-white transition hover:bg-blue-500 ${focusRing}`}
              >
                {t('playAgain')}
              </button>
              <button
                type="button"
                onClick={handleBackToMenu}
                className={`rounded-xl border border-raised bg-surface px-5 py-2.5 font-mono text-sm font-semibold text-muted transition hover:border-accent hover:text-ink ${focusRing}`}
              >
                {t('backToMenu')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Active Target & Direct Software Keyboard Input (always mounted for iOS Safari focus) */}
      <div
        className={
          hud.status === 'playing'
            ? `mt-2.5 rounded-xl border bg-surface/95 px-3 py-2.5 text-center sm:hidden ${
                activeTarget?.locked ? 'border-[#1761FF]' : 'border-raised'
              }`
            : 'pointer-events-none h-0 overflow-hidden opacity-0 sm:hidden'
        }
      >
        {hud.status === 'playing' && activeTarget && (
          <div className="mb-2" onClick={focusMobileInput}>
            {activeTarget.headline && (
              <p className="text-xl font-bold text-white">
                {activeTarget.headline}
              </p>
            )}
            <p className="mt-0.5 font-mono text-base font-bold tracking-wide">
              <span className="text-emerald-400">{activeTarget.typed}</span>
              {activeTarget.remaining.length > 0 && (
                <>
                  <span className="text-amber-300 underline decoration-[#1761FF] decoration-2 underline-offset-4">
                    {activeTarget.remaining[0]}
                  </span>
                  <span className="text-ink">
                    {activeTarget.remaining.slice(1)}
                  </span>
                </>
              )}
            </p>
            {activeTarget.meaning && (
              <p className="mt-0.5 text-xs text-muted">
                {activeTarget.meaning}
              </p>
            )}
          </div>
        )}
        <input
          ref={mobileInputRef}
          type="text"
          inputMode="text"
          enterKeyHint="go"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          onChange={handleMobileInput}
          placeholder={`⌨ ${t('mobileKeyboard')}`}
          aria-label={t('mobileKeyboard')}
          tabIndex={hud.status === 'playing' ? 0 : -1}
          className={`w-full rounded-lg border border-accent/60 bg-canvas px-3 py-2 text-center font-mono text-base text-white placeholder:text-blue-300/80 ${focusRing}`}
        />
      </div>

      {/* Controls Legend */}
      <div className="mt-3 flex flex-col items-center justify-between gap-2 sm:flex-row">
        <p className="text-xs text-muted">{t('controlsHint')}</p>
      </div>
    </PageContainer>
  )
}

export default TypingGameClient
