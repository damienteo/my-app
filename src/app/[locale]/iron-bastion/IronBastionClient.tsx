'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { trackEvent } from '@/lib/gtag'
import {
  playSoundEvent,
  setAudioSuspended,
  stopAllAudio,
  stopTransitionAudio,
} from '@/src/lib/ironBastion/audio'
import {
  computeMissionRank,
  createBossRushState,
  createInitialState,
  EMPTY_INPUT,
  respawnAtCheckpoint,
  skipMissionTransition,
  stepGame,
} from '@/src/lib/ironBastion/engine'
import { renderGame } from '@/src/lib/ironBastion/renderer'
import {
  preloadBackdropForLevel,
  preloadMissionAssets,
} from '@/src/lib/ironBastion/spriteAssets'
import {
  FIXED_DT,
  VIEW_H,
  VIEW_W,
  type ChallengeMutators,
  type GameState,
  type GameStatus,
  type InputState,
  type LevelId,
  type MissionRank,
} from '@/src/lib/ironBastion/types'
import PageContainer from '../components/layout/PageContainer'
import { focusRing, surfaceCard } from '../components/common/classes'

interface SummarySnapshot {
  status: GameStatus
  level: LevelId
  bossRush: boolean
  score: number
  kills: number
  comradesRescued: number
  totalComrades: number
  elapsedTime: number
  checkpointReached: boolean
  rank: MissionRank
  powStreakBonus: number
  vehiclePreservedBonus: number
  deaths: number
  mutators: ChallengeMutators
}

interface ArcadeRecords {
  ranks: Partial<Record<LevelId, MissionRank>>
  scores: Partial<Record<LevelId, number>>
  bossRushBest?: { rank: MissionRank; timeSec: number; score: number }
}

const RANK_STORAGE_KEY = 'iron_bastion_ranks_v1'
const RANK_STORAGE_SCHEMA_VERSION = 2
const RANK_ORDER: Record<MissionRank, number> = { C: 1, B: 2, A: 3, S: 4 }
const VALID_LEVEL_IDS = new Set<number>([1, 2, 3, 4, 5, 6])
const VALID_RANKS = new Set<string>(['C', 'B', 'A', 'S'])
const IS_DEV = process.env.NODE_ENV !== 'production'

function sanitizeRanks(raw: unknown): Partial<Record<LevelId, MissionRank>> {
  const clean: Partial<Record<LevelId, MissionRank>> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const lvl = Number(k)
    if (
      VALID_LEVEL_IDS.has(lvl) &&
      typeof v === 'string' &&
      VALID_RANKS.has(v)
    ) {
      clean[lvl as LevelId] = v as MissionRank
    }
  }
  return clean
}

function sanitizeScores(raw: unknown): Partial<Record<LevelId, number>> {
  const clean: Partial<Record<LevelId, number>> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const lvl = Number(k)
    if (
      VALID_LEVEL_IDS.has(lvl) &&
      typeof v === 'number' &&
      Number.isFinite(v) &&
      v >= 0
    ) {
      clean[lvl as LevelId] = Math.floor(v)
    }
  }
  return clean
}

function loadArcadeRecords(): ArcadeRecords {
  try {
    const raw = window.localStorage.getItem(RANK_STORAGE_KEY)
    if (!raw) return { ranks: {}, scores: {} }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ranks: {}, scores: {} }
    }
    const obj = parsed as Record<string, unknown>
    const ranks = sanitizeRanks(obj.ranks ?? obj)
    const scores = sanitizeScores(obj.scores)
    let bossRushBest: ArcadeRecords['bossRushBest']
    if (
      obj.bossRushBest &&
      typeof obj.bossRushBest === 'object' &&
      !Array.isArray(obj.bossRushBest)
    ) {
      const br = obj.bossRushBest as Record<string, unknown>
      if (
        typeof br.rank === 'string' &&
        VALID_RANKS.has(br.rank) &&
        typeof br.timeSec === 'number' &&
        Number.isFinite(br.timeSec) &&
        typeof br.score === 'number' &&
        Number.isFinite(br.score)
      ) {
        bossRushBest = {
          rank: br.rank as MissionRank,
          timeSec: Math.max(0, Math.floor(br.timeSec)),
          score: Math.max(0, Math.floor(br.score)),
        }
      }
    }
    return { ranks, scores, bossRushBest }
  } catch {
    return { ranks: {}, scores: {} }
  }
}

function saveArcadeRecords(records: ArcadeRecords): void {
  try {
    window.localStorage.setItem(
      RANK_STORAGE_KEY,
      JSON.stringify({
        version: RANK_STORAGE_SCHEMA_VERSION,
        ...records,
      })
    )
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function toSnapshot(state: GameState): SummarySnapshot {
  return {
    status: state.status,
    level: state.level,
    bossRush: Boolean(state.bossRush),
    score: state.score,
    kills: state.kills,
    comradesRescued: state.comradesRescued,
    totalComrades: state.totalComrades,
    elapsedTime: state.elapsedTime,
    checkpointReached: state.checkpointReached,
    rank: computeMissionRank(state),
    powStreakBonus: state.powStreakBonus ?? 0,
    vehiclePreservedBonus: state.vehiclePreservedBonus ?? 0,
    deaths: state.deaths,
    mutators: {
      noVehicles: Boolean(state.mutators?.noVehicles),
      lowGravity: Boolean(state.mutators?.lowGravity),
      ironman1Hp: Boolean(state.mutators?.ironman1Hp),
      arcade1cc: Boolean(state.mutators?.arcade1cc),
    },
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
  const [debugMode, setDebugMode] = useState(false)
  const debugRef = useRef<boolean>(false)
  const [selectedLevel, setSelectedLevel] = useState<LevelId>(1)
  const [mutators, setMutators] = useState<ChallengeMutators>({
    noVehicles: false,
    lowGravity: false,
    ironman1Hp: false,
    arcade1cc: false,
  })
  const [records, setRecords] = useState<ArcadeRecords>({
    ranks: {},
    scores: {},
  })
  const [summary, setSummary] = useState<SummarySnapshot>(() =>
    toSnapshot(createInitialState('title', 1))
  )

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setRecords(loadArcadeRecords())
    })
    return () => window.cancelAnimationFrame(raf)
  }, [])

  const syncSummary = useCallback((state: GameState) => {
    // Record best Rank & High Score on mission clear (both mid-campaign outro & final victory)
    if (state.status === 'victory' || state.status === 'missionOutro') {
      const earned = computeMissionRank(state)
      setRecords((prev) => {
        let changed = false
        const next: ArcadeRecords = {
          ranks: { ...prev.ranks },
          scores: { ...prev.scores },
          bossRushBest: prev.bossRushBest,
        }
        if (state.bossRush && state.status === 'victory') {
          const cur = prev.bossRushBest
          if (
            !cur ||
            RANK_ORDER[earned] > RANK_ORDER[cur.rank] ||
            (RANK_ORDER[earned] === RANK_ORDER[cur.rank] &&
              state.elapsedTime < cur.timeSec)
          ) {
            next.bossRushBest = {
              rank: earned,
              timeSec: Math.floor(state.elapsedTime),
              score: state.score,
            }
            changed = true
          }
        } else if (!state.bossRush) {
          const curRank = prev.ranks[state.level]
          if (!curRank || RANK_ORDER[earned] > RANK_ORDER[curRank]) {
            next.ranks[state.level] = earned
            changed = true
          }
          const curScore = prev.scores[state.level] ?? 0
          if (state.score > curScore) {
            next.scores[state.level] = state.score
            changed = true
          }
        }
        if (!changed) return prev
        saveArcadeRecords(next)
        return next
      })
    }
    setSummary((prev) => {
      if (
        prev.status === state.status &&
        prev.level === state.level &&
        prev.score === state.score &&
        prev.checkpointReached === state.checkpointReached
      ) {
        return prev
      }
      return toSnapshot(state)
    })
  }, [])

  const startFreshRun = useCallback(
    (levelOverride?: LevelId) => {
      stopAllAudio()
      setAudioSuspended(false)
      const targetLevel = levelOverride ?? selectedLevel
      setSelectedLevel(targetLevel)
      preloadMissionAssets(targetLevel)
      const fresh = createInitialState('missionIntro', targetLevel, {
        mutators,
      })
      gameRef.current = fresh
      inputRef.current = { ...EMPTY_INPUT }
      syncSummary(fresh)
      trackEvent('tool_use', {
        tool: 'iron_bastion',
        action: `start_level_${targetLevel}`,
      })
    },
    [mutators, selectedLevel, syncSummary]
  )

  const startBossRush = useCallback(() => {
    stopAllAudio()
    setAudioSuspended(false)
    setSelectedLevel(1)
    preloadMissionAssets(1)
    preloadMissionAssets(2)
    const rush = createBossRushState(1, mutators)
    gameRef.current = rush
    inputRef.current = { ...EMPTY_INPUT }
    syncSummary(rush)
    trackEvent('tool_use', {
      tool: 'iron_bastion',
      action: 'start_boss_rush',
    })
  }, [mutators, syncSummary])

  const selectTitleLevel = useCallback(
    (level: LevelId) => {
      stopAllAudio()
      setAudioSuspended(false)
      setSelectedLevel(level)
      const isTitle = gameRef.current.status === 'title'
      if (isTitle) {
        preloadBackdropForLevel(level)
      } else {
        preloadMissionAssets(level)
      }
      const preview = createInitialState(
        isTitle ? 'title' : 'missionIntro',
        level,
        { mutators }
      )
      gameRef.current = preview
      inputRef.current = { ...EMPTY_INPUT }
      syncSummary(preview)
    },
    [mutators, syncSummary]
  )

  const continueFromCheckpoint = useCallback(() => {
    stopAllAudio()
    setAudioSuspended(false)
    const next = respawnAtCheckpoint(gameRef.current)
    gameRef.current = next
    inputRef.current = { ...EMPTY_INPUT }
    syncSummary(next)
  }, [syncSummary])

  const togglePause = useCallback(() => {
    const st = gameRef.current
    if (st.status === 'playing') {
      st.status = 'paused'
      inputRef.current = { ...EMPTY_INPUT }
      setAudioSuspended(true)
      syncSummary(st)
    } else if (st.status === 'paused') {
      st.status = 'playing'
      inputRef.current = { ...EMPTY_INPUT }
      setAudioSuspended(false)
      syncSummary(st)
    }
  }, [syncSummary])

  const returnToMissionSelect = useCallback(() => {
    stopAllAudio()
    setAudioSuspended(false)
    preloadBackdropForLevel(selectedLevel)
    const titleState = createInitialState('title', selectedLevel, { mutators })
    gameRef.current = titleState
    inputRef.current = { ...EMPTY_INPUT }
    syncSummary(titleState)
  }, [mutators, selectedLevel, syncSummary])

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      mutedRef.current = !prev
      return !prev
    })
  }, [])

  const toggleDebug = useCallback(() => {
    if (!IS_DEV) return
    setDebugMode((prev) => {
      debugRef.current = !prev
      return !prev
    })
  }, [])

  const handleSkipTransition = useCallback(() => {
    const status = gameRef.current.status
    if (status !== 'missionIntro' && status !== 'missionOutro') return
    stopTransitionAudio()
    skipMissionTransition(gameRef.current)
    preloadMissionAssets(gameRef.current.level)
    inputRef.current = { ...EMPTY_INPUT }
    setSelectedLevel(gameRef.current.level)
    syncSummary(gameRef.current)
  }, [syncSummary])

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
      KeyQ: 'swapWeapon',
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (IS_DEV && (e.code === 'F3' || e.code === 'Backquote')) {
        e.preventDefault()
        toggleDebug()
        return
      }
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
      if (
        (e.code === 'Space' || e.code === 'Enter') &&
        (gameRef.current.status === 'missionIntro' ||
          gameRef.current.status === 'missionOutro')
      ) {
        e.preventDefault()
        handleSkipTransition()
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
      setAudioSuspended(true)
      if (gameRef.current.status === 'playing') {
        gameRef.current.status = 'paused'
        syncSummary(gameRef.current)
      }
    }

    const onFocus = () => {
      if (gameRef.current.status !== 'paused') {
        setAudioSuspended(false)
      }
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        onBlur()
      } else {
        onFocus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      stopAllAudio()
    }
  }, [
    handleSkipTransition,
    startFreshRun,
    syncSummary,
    toggleDebug,
    togglePause,
  ])

  // Fixed-timestep 60 FPS game loop
  useEffect(() => {
    // Load only M1's ~55 KB backdrop on Title Screen; full mission sprites load on play!
    preloadBackdropForLevel(1)
    let rafId = 0
    let lastTime = performance.now()
    let accumulator = 0

    const loop = (now: number) => {
      // Clamp frameDt to 0.05s so lag spikes or 60Hz/120Hz+ monitor switches never burst/skip frames
      const frameDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000))
      lastTime = now

      const state = gameRef.current
      if (
        state.status === 'playing' ||
        state.status === 'missionIntro' ||
        state.status === 'missionOutro'
      ) {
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
          preloadMissionAssets(state.level)
          setSelectedLevel(state.level)
          syncSummary(state)
        }
      } else {
        accumulator = 0
      }

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          renderGame(ctx, state, undefined, debugRef.current)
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
      <div className="mb-4 flex flex-wrap items-center justify-start gap-3 sm:justify-end">
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Level Switcher */}
          <div
            role="group"
            aria-label={t('levelSelectLabel')}
            className="inline-flex flex-wrap justify-center rounded-lg border border-raised bg-surface p-0.5"
          >
            {([1, 2, 3, 4, 5, 6] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => selectTitleLevel(lvl)}
                aria-pressed={selectedLevel === lvl}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition ${focusRing} ${
                  selectedLevel === lvl
                    ? 'bg-red-600 text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {lvl === 6
                  ? t('level6Short')
                  : lvl === 5
                    ? t('level5Short')
                    : lvl === 4
                      ? t('level4Short')
                      : lvl === 3
                        ? t('level3Short')
                        : lvl === 2
                          ? t('level2Short')
                          : t('level1Short')}
                {records.ranks[lvl] ? (
                  <span
                    className={`ml-1 rounded px-1 text-[10px] font-extrabold ${
                      records.ranks[lvl] === 'S'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {records.ranks[lvl]}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          {IS_DEV ? (
            <button
              type="button"
              onClick={toggleDebug}
              aria-pressed={debugMode}
              title="Toggle Hitbox & Muzzle Debug Overlay (F3 or `)"
              className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-medium transition ${focusRing} ${
                debugMode
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : 'border-raised bg-surface text-muted hover:border-accent hover:text-ink'
              }`}
            >
              DEBUG
            </button>
          ) : null}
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
              onClick={() => startFreshRun()}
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
          width={VIEW_W}
          height={VIEW_H}
          className="block aspect-video w-full select-none [image-rendering:pixelated]"
        />

        {/* Tap-to-Skip Overlay for Mission Intro / Outro Cutscenes */}
        {summary.status === 'missionIntro' ||
        summary.status === 'missionOutro' ? (
          <button
            type="button"
            onClick={handleSkipTransition}
            aria-label={t('skipTransition')}
            className="absolute inset-0 cursor-pointer bg-transparent focus:outline-none"
          />
        ) : null}

        {/* Title Overlay with Level Select */}
        {summary.status === 'title' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/72 p-4 text-center backdrop-blur-[2px]">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">
              {selectedLevel === 6
                ? t('mission6Badge')
                : selectedLevel === 5
                  ? t('mission5Badge')
                  : selectedLevel === 4
                    ? t('mission4Badge')
                    : selectedLevel === 3
                      ? t('mission3Badge')
                      : selectedLevel === 2
                        ? t('mission2Badge')
                        : t('missionBadge')}
            </p>
            <h2 className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-md text-xs text-slate-300 sm:text-sm">
              {selectedLevel === 6
                ? t('briefing6')
                : selectedLevel === 5
                  ? t('briefing5')
                  : selectedLevel === 4
                    ? t('briefing4')
                    : selectedLevel === 3
                      ? t('briefing3')
                      : selectedLevel === 2
                        ? t('briefing2')
                        : t('briefing')}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {([1, 2, 3, 4, 5, 6] as const).map((lvl) => {
                const bestRank = records.ranks[lvl]
                const bestScore = records.scores[lvl]
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => selectTitleLevel(lvl)}
                    className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-bold transition ${focusRing} ${
                      selectedLevel === lvl
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/20 bg-black/40 text-slate-300 hover:border-white/40'
                    }`}
                  >
                    <div>
                      {lvl === 6
                        ? t('level6Title')
                        : lvl === 5
                          ? t('level5Title')
                          : lvl === 4
                            ? t('level4Title')
                            : lvl === 3
                              ? t('level3Title')
                              : lvl === 2
                                ? t('level2Title')
                                : t('level1Title')}
                    </div>
                    {bestRank || bestScore ? (
                      <div className="mt-0.5 text-[9px] font-normal text-amber-300/90">
                        {bestRank ? `[${bestRank}]` : ''}
                        {bestScore ? ` ${bestScore.toLocaleString()}` : ''}
                      </div>
                    ) : null}
                  </button>
                )
              })}
            </div>
            {/* Challenge Mutator Toggles */}
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {(
                [
                  ['arcade1cc', '1CC HARDCORE (2× PTS)'],
                  ['noVehicles', 'NO VEHICLES'],
                  ['lowGravity', 'LOW-G'],
                  ['ironman1Hp', '1-HP IRONMAN'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setMutators((prev) => ({ ...prev, [key]: !prev[key] }))
                  }
                  aria-pressed={Boolean(mutators[key])}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold transition ${focusRing} ${
                    mutators[key]
                      ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                      : 'border-white/15 bg-black/40 text-slate-400 hover:border-white/30 hover:text-slate-200'
                  }`}
                >
                  {mutators[key] ? '✓ ' : ''}
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startFreshRun(selectedLevel)}
                className={`rounded-xl bg-red-600 px-6 py-2.5 font-mono text-sm font-bold text-white shadow-lg transition hover:bg-red-500 ${focusRing}`}
              >
                {t('startMission')}
              </button>
              <button
                type="button"
                onClick={startBossRush}
                className={`rounded-xl border border-amber-400/50 bg-amber-500/20 px-4 py-2.5 font-mono text-xs font-bold text-amber-200 shadow-lg transition hover:bg-amber-500/30 ${focusRing}`}
              >
                BOSS RUSH (1–6)
                {records.bossRushBest
                  ? ` [${records.bossRushBest.rank} · ${formatSeconds(records.bossRushBest.timeSec)}]`
                  : ''}
              </button>
            </div>
          </div>
        ) : null}

        {/* Paused Overlay */}
        {summary.status === 'paused' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 p-4 text-center">
            <h2 className="font-mono text-2xl font-bold text-amber-300">
              {t('pausedTitle')}
            </h2>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={togglePause}
                className={`rounded-xl bg-accent px-5 py-2 font-mono text-xs font-bold text-white transition hover:opacity-90 ${focusRing}`}
              >
                {t('resume')}
              </button>
              <button
                type="button"
                onClick={() => startFreshRun()}
                className={`rounded-xl border border-raised bg-surface px-5 py-2 font-mono text-xs font-bold text-ink transition hover:border-accent ${focusRing}`}
              >
                {t('restart')}
              </button>
              <button
                type="button"
                onClick={returnToMissionSelect}
                className={`rounded-xl border border-white/20 bg-black/50 px-5 py-2 font-mono text-xs font-bold text-slate-200 transition hover:border-amber-400 hover:text-amber-200 ${focusRing}`}
              >
                MISSION SELECT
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
              {summary.checkpointReached &&
              !summary.mutators.arcade1cc &&
              !summary.bossRush ? (
                <button
                  type="button"
                  onClick={continueFromCheckpoint}
                  className={`rounded-xl bg-emerald-600 px-5 py-2 font-mono text-xs font-bold text-white transition hover:bg-emerald-500 ${focusRing}`}
                >
                  {t('continueCheckpoint')}
                </button>
              ) : null}
              {summary.mutators.arcade1cc ? (
                <span className="self-center rounded-lg border border-rose-400/50 bg-rose-500/20 px-3 py-1 font-mono text-[10px] font-bold text-rose-200">
                  1CC HARDCORE — NO CONTINUES
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => startFreshRun()}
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
              {summary.level === 6
                ? t('mission6Badge')
                : summary.level === 5
                  ? t('mission5Badge')
                  : summary.level === 4
                    ? t('mission4Badge')
                    : summary.level === 3
                      ? t('mission3Badge')
                      : summary.level === 2
                        ? t('mission2Badge')
                        : t('missionBadge')}
            </p>
            <h2 className="mt-1 font-mono text-2xl font-extrabold text-amber-300 sm:text-3xl">
              {t('victoryTitle')}
            </h2>
            <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-extrabold text-amber-300">
                RANK {summary.rank}
              </span>
              {summary.bossRush ? (
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200">
                  BOSS RUSH
                </span>
              ) : null}
              {summary.mutators.arcade1cc ? (
                <span className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-rose-200">
                  1CC HARDCORE
                </span>
              ) : null}
              {summary.mutators.noVehicles ? (
                <span className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-rose-200">
                  NO VEHICLES
                </span>
              ) : null}
              {summary.mutators.lowGravity ? (
                <span className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-rose-200">
                  LOW-G
                </span>
              ) : null}
              {summary.mutators.ironman1Hp ? (
                <span className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-rose-200">
                  1-HP IRONMAN
                </span>
              ) : null}
            </div>
            {(summary.powStreakBonus > 0 ||
              summary.vehiclePreservedBonus > 0) && (
              <div className="mt-2 flex flex-wrap justify-center gap-2 font-mono text-[10px] text-emerald-300">
                {summary.powStreakBonus > 0 ? (
                  <span>
                    POW STREAK +{summary.powStreakBonus.toLocaleString()}
                  </span>
                ) : null}
                {summary.vehiclePreservedBonus > 0 ? (
                  <span>
                    VEHICLE INTACT +
                    {summary.vehiclePreservedBonus.toLocaleString()}
                  </span>
                ) : null}
              </div>
            )}
            <p className="mt-2 font-mono text-xs text-slate-200 sm:text-sm">
              {t('victoryStats', {
                score: summary.score,
                kills: summary.kills,
                rescued: summary.comradesRescued,
                total: summary.totalComrades,
                time: formatSeconds(summary.elapsedTime),
              })}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {summary.level < 6 ? (
                <button
                  type="button"
                  onClick={() => startFreshRun((summary.level + 1) as LevelId)}
                  className={`rounded-xl bg-red-600 px-6 py-2.5 font-mono text-xs font-bold text-white transition hover:bg-red-500 ${focusRing}`}
                >
                  {t('nextMission')}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => startFreshRun(summary.level)}
                className={`rounded-xl bg-amber-500 px-6 py-2.5 font-mono text-xs font-bold text-slate-950 transition hover:bg-amber-400 ${focusRing}`}
              >
                {t('playAgain')}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Mobile / Tablet Touch On-Screen Arcade Controls */}
      <div className="mt-4 flex items-center justify-between gap-4 select-none touch-none lg:hidden [@media(pointer:coarse)]:flex">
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
          <button
            type="button"
            {...bindTouch('swapWeapon')}
            className="col-span-2 flex h-10 items-center justify-center rounded-xl border border-indigo-400/40 bg-indigo-600/80 font-mono text-xs font-bold text-white active:bg-indigo-500"
          >
            {t('touchSwap')}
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
            <li>{t('controlSwap')}</li>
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
