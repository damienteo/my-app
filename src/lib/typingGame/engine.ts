import {
  createRomajiProgress,
  getRomajiDisplay,
  getRomajiFirstChars,
  matchRomajiChar,
} from './romaji'
import type {
  EnemyEntity,
  EnemyKind,
  GameMode,
  HudSnapshot,
  PromptEntry,
  TypingGameState,
} from './types'
type PromptPicker = (
  kind: EnemyKind,
  mode: GameMode,
  wave: number,
  used: Set<string>,
  avoidFirstChars: Set<string>
) => PromptEntry[]

let activePromptPicker: PromptPicker | null = null
let wordBankPromise: Promise<void> | null = null

export function registerPromptPicker(picker: PromptPicker): void {
  activePromptPicker = picker
}

export function loadWordBank(): Promise<void> {
  if (activePromptPicker) return Promise.resolve()
  if (!wordBankPromise) {
    wordBankPromise = import('./words')
      .then((mod) => {
        activePromptPicker = mod.pickPromptsForEnemy
      })
      .finally(() => {
        wordBankPromise = null
      })
  }
  return wordBankPromise
}

export const LOGICAL_W = 320
export const LOGICAL_H = 180
export const MAX_HP = 5

export interface EngineCallbacks {
  onShot?: () => void
  onKill?: (kind: EnemyKind) => void
  onBossHit?: () => void
  onMistype?: () => void
  onDamage?: () => void
  onPowerUp?: (kind: 'medkit' | 'freeze') => void
  onWaveChange?: (wave: number, isBoss: boolean) => void
  onGameOver?: () => void
}

/** Projects normalized (lane, depth) onto logical 320x180 pixel coordinates. */
export function projectEnemyToScreen(
  lane: number,
  depth: number,
  isAerial = false
): { x: number; y: number; scale: number } {
  const clamped = Math.max(0, Math.min(1.05, depth))
  // Ease depth slightly so approaching enemies accelerate visually like true perspective
  const persp = Math.pow(clamped, 1.35)
  const horizonY = 56
  const groundY = 152
  const baseY = horizonY + persp * (groundY - horizonY)
  const y = isAerial ? baseY - (20 + persp * 14) : baseY

  // Perspective horizontal spread: narrower at horizon, full width near player
  const spread = 0.28 + persp * 0.72
  const x = LOGICAL_W * (0.5 + (lane - 0.5) * spread)
  const scale = 0.42 + persp * 0.98
  return { x, y, scale }
}

function isRomajiMode(mode: GameMode): boolean {
  return mode === 'jp' || mode === 'fe'
}

export function getEnemyPromptDisplay(
  enemy: EnemyEntity,
  mode: GameMode
): { headline?: string; typed: string; remaining: string; meaning?: string } {
  const prompt = enemy.prompts[enemy.promptIndex]
  if (!prompt) return { typed: '', remaining: '' }

  if (isRomajiMode(mode) && enemy.romaji) {
    const { typed, remaining } = getRomajiDisplay(enemy.romaji)
    return {
      headline: prompt.display ?? prompt.kana,
      typed,
      remaining,
      meaning: prompt.meaning,
    }
  }

  return {
    headline: prompt.display,
    typed: prompt.text.slice(0, enemy.enTypedCount),
    remaining: prompt.text.slice(enemy.enTypedCount),
    meaning: prompt.meaning,
  }
}

export function getActiveTargetDisplay(state: TypingGameState): {
  headline?: string
  typed: string
  remaining: string
  meaning?: string
  locked: boolean
} | null {
  if (state.enemies.length === 0) return null
  const locked =
    state.lockedEnemyId !== null
      ? state.enemies.find((e) => e.id === state.lockedEnemyId)
      : undefined
  const target =
    locked ??
    [...state.enemies].sort((a, b) => {
      if (a.isPowerUp !== b.isPowerUp) return a.isPowerUp ? 1 : -1
      return b.depth - a.depth
    })[0]
  if (!target) return null
  return {
    ...getEnemyPromptDisplay(target, state.mode),
    locked: Boolean(locked),
  }
}

function getEnemyAcceptedNextChars(
  enemy: EnemyEntity,
  mode: GameMode
): string[] {
  const prompt = enemy.prompts[enemy.promptIndex]
  if (!prompt) return []
  if (isRomajiMode(mode) && enemy.romaji) {
    return getRomajiFirstChars(enemy.romaji)
  }
  const ch = prompt.text[enemy.enTypedCount]
  return ch ? [ch.toLowerCase()] : []
}

function initPromptOnEnemy(enemy: EnemyEntity, mode: GameMode): void {
  const prompt: PromptEntry | undefined = enemy.prompts[enemy.promptIndex]
  enemy.enTypedCount = 0
  if (isRomajiMode(mode) && prompt) {
    enemy.romaji = createRomajiProgress(prompt.kana, prompt.text)
  } else {
    enemy.romaji = undefined
  }
}

export function buildWaveQueue(
  wave: number,
  hp: number,
  maxHp: number
): EnemyKind[] {
  if (wave % 5 === 0) {
    const queue: EnemyKind[] = ['boss']
    if (hp < maxHp) queue.push('medkit')
    else queue.push('freeze')
    return queue
  }

  const count = Math.min(18, 4 + wave * 2)
  const queue: EnemyKind[] = []
  for (let i = 0; i < count; i++) {
    const roll = Math.random()
    if (wave >= 4 && roll < 0.18) {
      queue.push('bat')
    } else if (wave >= 3 && roll < 0.36) {
      queue.push('brute')
    } else if (wave >= 2 && roll < 0.62) {
      queue.push('runner')
    } else {
      queue.push('walker')
    }
  }

  // Inject an occasional power-up from Wave 2 onward
  if (wave >= 2) {
    const powerRoll = Math.random()
    if (hp < maxHp && powerRoll < 0.55) {
      queue.splice(Math.floor(queue.length / 2), 0, 'medkit')
    } else if (powerRoll < 0.45) {
      queue.splice(Math.floor(queue.length / 2), 0, 'freeze')
    }
  }

  return queue
}

export function createInitialState(mode: GameMode): TypingGameState {
  return {
    status: 'title',
    mode,
    wave: 1,
    isBossWave: false,
    hp: MAX_HP,
    maxHp: MAX_HP,
    score: 0,
    combo: 0,
    bestCombo: 0,
    kills: 0,
    correctChars: 0,
    totalChars: 0,
    elapsedSeconds: 0,
    pendingSpawns: [],
    spawnTimer: 0,
    waveClearDelay: 0,
    freezeTimer: 0,
    screenShake: 0,
    damageFlash: 0,
    muzzleFlash: 0,
    lockedEnemyId: null,
    nextEnemyId: 1,
    enemies: [],
    tracers: [],
    particles: [],
    floatingTexts: [],
    banner: null,
    usedPrompts: new Set<string>(),
  }
}

export function startNewGame(mode: GameMode): TypingGameState {
  const state = createInitialState(mode)
  state.status = 'playing'
  state.pendingSpawns = buildWaveQueue(1, state.hp, state.maxHp)
  state.spawnTimer = 0.25
  state.banner = {
    text: 'WAVE 1',
    tone: 'accent',
    life: 1.6,
    maxLife: 1.6,
  }
  return state
}

function chooseLane(enemies: EnemyEntity[], kind: EnemyKind): number {
  if (kind === 'boss') return 0.5

  // Pick the lane furthest from recently spawned enemies to keep word labels readable
  let bestLane = 0.2 + Math.random() * 0.6
  let bestMinDist = -1
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = 0.14 + Math.random() * 0.72
    let minDist = 1
    for (const enemy of enemies) {
      const dist = Math.hypot(
        enemy.lane - candidate,
        (enemy.depth - 0.05) * 1.4
      )
      if (dist < minDist) minDist = dist
    }
    if (minDist > bestMinDist) {
      bestMinDist = minDist
      bestLane = candidate
    }
  }
  return bestLane
}

export function spawnEnemy(
  state: TypingGameState,
  kind: EnemyKind,
  overrideDepth?: number
): EnemyEntity {
  const avoidFirstChars = new Set<string>()
  for (const existing of state.enemies) {
    for (const ch of getEnemyAcceptedNextChars(existing, state.mode)) {
      avoidFirstChars.add(ch)
    }
  }

  // Reset used prompts when the pool gets saturated so endless runs stay fresh
  if (state.usedPrompts.size > 140) {
    state.usedPrompts.clear()
  }

  if (!activePromptPicker) {
    throw new Error(
      'Typing game word bank not loaded. Call loadWordBank() or registerPromptPicker() before starting.'
    )
  }

  const prompts = activePromptPicker(
    kind,
    state.mode,
    state.wave,
    state.usedPrompts,
    avoidFirstChars
  )

  const waveSpeedBoost = 1 + Math.min(1.4, (state.wave - 1) * 0.075)
  const baseSpeedByKind: Record<EnemyKind, number> = {
    walker: 0.078,
    runner: 0.118,
    brute: 0.056,
    bat: 0.142,
    boss: 0.036,
    medkit: 0.088,
    freeze: 0.088,
  }

  const enemy: EnemyEntity = {
    id: state.nextEnemyId++,
    kind,
    lane: chooseLane(state.enemies, kind),
    depth: overrideDepth ?? (kind === 'boss' ? 0.1 : 0.02),
    speed: baseSpeedByKind[kind] * waveSpeedBoost,
    prompts,
    promptIndex: 0,
    enTypedCount: 0,
    hitFlash: 0,
    mistypeShake: 0,
    animPhase: Math.random() * Math.PI * 2,
    bossAttackTimer: kind === 'boss' ? 5.5 : 0,
    isPowerUp: kind === 'medkit' || kind === 'freeze',
    driftAmp:
      kind === 'bat' ? 0.06 : kind === 'medkit' || kind === 'freeze' ? 0.04 : 0,
    driftFreq: kind === 'bat' ? 4.2 : 2.2,
  }

  initPromptOnEnemy(enemy, state.mode)
  state.enemies.push(enemy)
  return enemy
}

function emitBurst(
  state: TypingGameState,
  x: number,
  y: number,
  color: string,
  count: number
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5
    const speed = 22 + Math.random() * 58
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 18,
      size: Math.random() < 0.5 ? 2 : 3,
      color,
      life: 0.32 + Math.random() * 0.28,
      maxLife: 0.6,
    })
  }
}

export function unlockTarget(state: TypingGameState): void {
  state.lockedEnemyId = null
}

export function handleKeyChar(
  state: TypingGameState,
  rawChar: string,
  callbacks: EngineCallbacks = {}
): { hit: boolean; killed: boolean } {
  if (state.status !== 'playing') return { hit: false, killed: false }
  if (rawChar.length !== 1) return { hit: false, killed: false }

  const ch = (/\s/.test(rawChar) ? ' ' : rawChar).toLowerCase()
  if (!/^[a-z0-9 \-']$/.test(ch)) return { hit: false, killed: false }

  let target: EnemyEntity | undefined
  if (state.lockedEnemyId !== null) {
    target = state.enemies.find((e) => e.id === state.lockedEnemyId)
    if (!target) {
      state.lockedEnemyId = null
    } else if (
      target.kind === 'boss' &&
      !getEnemyAcceptedNextChars(target, state.mode).includes(ch)
    ) {
      // During a Boss fight, seamlessly switch to an incoming creep/bat or power-up
      // if the typed letter matches it, preserving the Boss's typed progress!
      const creepCandidates = state.enemies.filter(
        (enemy) =>
          enemy.id !== target!.id &&
          getEnemyAcceptedNextChars(enemy, state.mode).includes(ch)
      )
      if (creepCandidates.length > 0) {
        creepCandidates.sort((a, b) => {
          if (a.isPowerUp !== b.isPowerUp) return a.isPowerUp ? 1 : -1
          return b.depth - a.depth
        })
        target = creepCandidates[0]
        state.lockedEnemyId = target.id
      }
    }
  }

  if (!target) {
    // Auto-lock onto the closest matching enemy (threats prioritized slightly over power-ups)
    const candidates = state.enemies.filter((enemy) =>
      getEnemyAcceptedNextChars(enemy, state.mode).includes(ch)
    )
    if (candidates.length === 0) {
      state.totalChars += 1
      state.combo = 0
      callbacks.onMistype?.()
      return { hit: false, killed: false }
    }

    candidates.sort((a, b) => {
      if (a.isPowerUp !== b.isPowerUp) return a.isPowerUp ? 1 : -1
      return b.depth - a.depth
    })
    target = candidates[0]
    state.lockedEnemyId = target.id
  }

  const prompt = target.prompts[target.promptIndex]
  if (!prompt) return { hit: false, killed: false }

  let matched = false
  let completedPrompt = false

  if (isRomajiMode(state.mode) && target.romaji) {
    const res = matchRomajiChar(target.romaji, ch)
    matched = res.matched
    completedPrompt = res.completed
    if (matched) {
      target.romaji = res.next
    }
  } else {
    const expected = prompt.text[target.enTypedCount]?.toLowerCase()
    if (expected === ch) {
      matched = true
      target.enTypedCount += 1
      completedPrompt = target.enTypedCount >= prompt.text.length
    }
  }

  state.totalChars += 1

  if (!matched) {
    state.combo = 0
    target.mistypeShake = 0.22
    callbacks.onMistype?.()
    return { hit: false, killed: false }
  }

  state.correctChars += 1
  state.combo += 1
  if (state.combo > state.bestCombo) state.bestCombo = state.combo
  target.hitFlash = 0.14
  state.muzzleFlash = 0.08

  const { x, y } = projectEnemyToScreen(
    target.lane,
    target.depth,
    target.kind === 'bat' || target.isPowerUp
  )
  state.tracers.push({
    x0: LOGICAL_W / 2 + (Math.random() - 0.5) * 14,
    y0: LOGICAL_H - 10,
    x1: x,
    y1: y - 10,
    life: 0.1,
    maxLife: 0.1,
    color: target.isPowerUp ? '#38bdf8' : '#60a5fa',
  })
  emitBurst(state, x, y - 10, '#93c5fd', 4)
  callbacks.onShot?.()

  if (!completedPrompt) {
    return { hit: true, killed: false }
  }

  // Completed the current phrase!
  if (target.promptIndex + 1 < target.prompts.length) {
    target.promptIndex += 1
    initPromptOnEnemy(target, state.mode)
    target.depth = Math.max(0.18, target.depth - 0.09)
    state.score += 150
    state.screenShake = Math.max(state.screenShake, 3)
    emitBurst(state, x, y - 12, '#f59e0b', 12)
    state.floatingTexts.push({
      x,
      y: y - 24,
      text: 'BREAK! +150',
      color: '#fbbf24',
      life: 0.85,
      maxLife: 0.85,
    })
    callbacks.onBossHit?.()
    return { hit: true, killed: false }
  }

  // Enemy defeated!
  state.enemies = state.enemies.filter((e) => e.id !== target.id)
  state.lockedEnemyId = null

  if (target.kind === 'medkit') {
    state.hp = Math.min(state.maxHp, state.hp + 1)
    state.score += 100
    emitBurst(state, x, y - 8, '#34d399', 14)
    state.floatingTexts.push({
      x,
      y: y - 18,
      text: '+1 HP!',
      color: '#34d399',
      life: 1.0,
      maxLife: 1.0,
    })
    state.banner = {
      text: 'MEDKIT +1 HP',
      tone: 'heal',
      life: 1.2,
      maxLife: 1.2,
    }
    callbacks.onPowerUp?.('medkit')
    return { hit: true, killed: true }
  }

  if (target.kind === 'freeze') {
    state.freezeTimer = 4.5
    state.score += 100
    emitBurst(state, x, y - 8, '#38bdf8', 16)
    state.floatingTexts.push({
      x,
      y: y - 18,
      text: 'FREEZE!',
      color: '#38bdf8',
      life: 1.0,
      maxLife: 1.0,
    })
    state.banner = {
      text: 'TIME FREEZE!',
      tone: 'freeze',
      life: 1.4,
      maxLife: 1.4,
    }
    callbacks.onPowerUp?.('freeze')
    return { hit: true, killed: true }
  }

  state.kills += 1
  const multiplier = Math.min(4, 1 + Math.floor(state.combo / 15) * 0.5)
  const basePoints: Record<EnemyKind, number> = {
    walker: 100,
    runner: 140,
    brute: 220,
    bat: 120,
    boss: 800,
    medkit: 100,
    freeze: 100,
  }
  const gained = Math.round(basePoints[target.kind] * multiplier)
  state.score += gained

  const burstColor =
    target.kind === 'boss'
      ? '#f43f5e'
      : target.kind === 'brute'
        ? '#a78bfa'
        : '#4ade80'
  emitBurst(state, x, y - 10, burstColor, target.kind === 'boss' ? 28 : 14)
  state.screenShake = Math.max(
    state.screenShake,
    target.kind === 'boss' ? 7 : 2.5
  )
  state.floatingTexts.push({
    x,
    y: y - 20,
    text: `+${gained}`,
    color: target.kind === 'boss' ? '#fbbf24' : '#60a5fa',
    life: 0.8,
    maxLife: 0.8,
  })
  callbacks.onKill?.(target.kind)

  return { hit: true, killed: true }
}

export function stepGame(
  state: TypingGameState,
  rawDt: number,
  callbacks: EngineCallbacks = {}
): void {
  if (state.status !== 'playing') return
  const dt = Math.min(0.1, Math.max(0, rawDt))

  state.elapsedSeconds += dt
  if (state.freezeTimer > 0)
    state.freezeTimer = Math.max(0, state.freezeTimer - dt)
  if (state.screenShake > 0)
    state.screenShake = Math.max(0, state.screenShake - dt * 18)
  if (state.damageFlash > 0)
    state.damageFlash = Math.max(0, state.damageFlash - dt * 2.6)
  if (state.muzzleFlash > 0)
    state.muzzleFlash = Math.max(0, state.muzzleFlash - dt)
  if (state.banner) {
    state.banner.life -= dt
    if (state.banner.life <= 0) state.banner = null
  }

  // Update visual FX
  state.tracers = state.tracers.filter((t) => {
    t.life -= dt
    return t.life > 0
  })
  state.particles = state.particles.filter((p) => {
    p.life -= dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 120 * dt
    return p.life > 0
  })
  state.floatingTexts = state.floatingTexts.filter((f) => {
    f.life -= dt
    f.y -= 18 * dt
    return f.life > 0
  })

  // Wave clear transition
  if (state.waveClearDelay > 0) {
    state.waveClearDelay -= dt
    if (state.waveClearDelay <= 0) {
      state.wave += 1
      state.isBossWave = state.wave % 5 === 0
      state.pendingSpawns = buildWaveQueue(state.wave, state.hp, state.maxHp)
      state.spawnTimer = 0.35
      state.banner = {
        text: state.isBossWave
          ? `BOSS WAVE ${state.wave}!`
          : `WAVE ${state.wave}`,
        tone: state.isBossWave ? 'danger' : 'accent',
        life: 2.0,
        maxLife: 2.0,
      }
      callbacks.onWaveChange?.(state.wave, state.isBossWave)
    }
    return
  }

  // Spawn enemies from queue
  const maxOnScreen = state.isBossWave
    ? 4
    : Math.min(6, 3 + Math.floor(state.wave / 2))
  if (state.pendingSpawns.length > 0) {
    state.spawnTimer -= dt
    if (state.spawnTimer <= 0 && state.enemies.length < maxOnScreen) {
      const nextKind = state.pendingSpawns.shift()!
      spawnEnemy(state, nextKind)
      const baseInterval = Math.max(0.85, 2.05 - state.wave * 0.1)
      state.spawnTimer = nextKind === 'boss' ? 3.0 : baseInterval
    }
  }

  const freezeMult = state.freezeTimer > 0 ? 0.25 : 1.0
  const surviving: EnemyEntity[] = []

  for (const enemy of state.enemies) {
    enemy.animPhase += dt * (state.freezeTimer > 0 ? 2 : 7)
    if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt)
    if (enemy.mistypeShake > 0) {
      enemy.mistypeShake = Math.max(0, enemy.mistypeShake - dt)
    }

    enemy.depth += enemy.speed * freezeMult * dt
    if (enemy.driftAmp > 0) {
      enemy.lane = Math.max(
        0.12,
        Math.min(
          0.88,
          enemy.lane +
            Math.sin(enemy.animPhase * enemy.driftFreq) * enemy.driftAmp * dt
        )
      )
    }

    // Boss launches fast projectile bats periodically
    if (enemy.kind === 'boss') {
      enemy.bossAttackTimer -= dt * freezeMult
      if (enemy.bossAttackTimer <= 0 && state.enemies.length < 4) {
        spawnEnemy(state, 'bat', Math.max(0.12, enemy.depth))
        enemy.bossAttackTimer = Math.max(3.6, 6.2 - state.wave * 0.15)
      }
    }

    const breachLine = enemy.kind === 'boss' ? 0.88 : 1.0
    if (enemy.depth >= breachLine) {
      if (enemy.isPowerUp) {
        // Power-up drifted past harmlessly
        if (state.lockedEnemyId === enemy.id) state.lockedEnemyId = null
        continue
      }

      // Enemy breached the barricade!
      state.hp = Math.max(0, state.hp - 1)
      state.combo = 0
      state.damageFlash = 1.0
      state.screenShake = 8
      callbacks.onDamage?.()

      if (state.hp <= 0) {
        state.status = 'gameover'
        state.lockedEnemyId = null
        callbacks.onGameOver?.()
        return
      }

      if (enemy.kind === 'boss') {
        enemy.depth = 0.52
        surviving.push(enemy)
      } else {
        if (state.lockedEnemyId === enemy.id) state.lockedEnemyId = null
      }
      continue
    }

    surviving.push(enemy)
  }

  state.enemies = surviving

  // Check if wave is cleared (ignore leftover floating power-ups)
  const remainingThreats = state.enemies.filter((e) => !e.isPowerUp).length
  if (state.pendingSpawns.length === 0 && remainingThreats === 0) {
    state.waveClearDelay = 1.6
    state.banner = {
      text: `WAVE ${state.wave} CLEARED!`,
      tone: 'accent',
      life: 1.5,
      maxLife: 1.5,
    }
  }
}

export function getHudSnapshot(state: TypingGameState): HudSnapshot {
  const minutes = state.elapsedSeconds / 60
  const wpm = minutes > 0.02 ? Math.round(state.correctChars / 5 / minutes) : 0
  const accuracy =
    state.totalChars > 0
      ? Math.round((state.correctChars / state.totalChars) * 100)
      : 100

  return {
    status: state.status,
    mode: state.mode,
    wave: state.wave,
    isBossWave: state.isBossWave,
    hp: state.hp,
    maxHp: state.maxHp,
    score: state.score,
    combo: state.combo,
    bestCombo: state.bestCombo,
    kills: state.kills,
    wpm,
    accuracy,
    freezeRemaining: Math.ceil(state.freezeTimer),
  }
}
