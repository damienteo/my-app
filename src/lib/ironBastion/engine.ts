import {
  createLevel1Ambushes,
  createLevel1Barricades,
  createLevel1Boss,
  createLevel1Comrades,
  createLevel1Crates,
  createLevel1Enemies,
  createLevel1Hazards,
  createLevel1Tanks,
  LEVEL1_BOSS_LOCK_X,
  LEVEL1_BOSS_TRIGGER_X,
  LEVEL1_CHECKPOINT_X,
  LEVEL1_PLATFORMS,
  LEVEL1_WIDTH,
} from './level1'
import {
  createLevel2Ambushes,
  createLevel2Barricades,
  createLevel2Boss,
  createLevel2Comrades,
  createLevel2Crates,
  createLevel2Enemies,
  createLevel2Hazards,
  createLevel2Tanks,
  LEVEL2_BOSS_LOCK_X,
  LEVEL2_BOSS_TRIGGER_X,
  LEVEL2_CHECKPOINT_X,
  LEVEL2_PLATFORMS,
  LEVEL2_WIDTH,
} from './level2'
import {
  createLevel3Ambushes,
  createLevel3Barricades,
  createLevel3Boss,
  createLevel3Comrades,
  createLevel3Crates,
  createLevel3Enemies,
  createLevel3Hazards,
  createLevel3Tanks,
  LEVEL3_BOSS_LOCK_X,
  LEVEL3_BOSS_TRIGGER_X,
  LEVEL3_CHECKPOINT_X,
  LEVEL3_PLATFORMS,
  LEVEL3_WIDTH,
} from './level3'
import {
  createLevel4Ambushes,
  createLevel4Barricades,
  createLevel4Boss,
  createLevel4Comrades,
  createLevel4Crates,
  createLevel4Enemies,
  createLevel4Hazards,
  createLevel4Tanks,
  LEVEL4_BOSS_LOCK_X,
  LEVEL4_BOSS_TRIGGER_X,
  LEVEL4_CHECKPOINT_X,
  LEVEL4_PLATFORMS,
  LEVEL4_WIDTH,
} from './level4'
import {
  createLevelPlagueAmbushes,
  createLevelPlagueBarricades,
  createLevelPlagueBoss,
  createLevelPlagueComrades,
  createLevelPlagueCrates,
  createLevelPlagueEnemies,
  createLevelPlagueHazards,
  createLevelPlagueTanks,
  LEVEL_PLAGUE_BOSS_LOCK_X,
  LEVEL_PLAGUE_BOSS_TRIGGER_X,
  LEVEL_PLAGUE_CHECKPOINT_X,
  LEVEL_PLAGUE_PLATFORMS,
  LEVEL_PLAGUE_WIDTH,
} from './levelPlague'
import {
  createLevel5Ambushes,
  createLevel5Barricades,
  createLevel5Boss,
  createLevel5Comrades,
  createLevel5Crates,
  createLevel5Enemies,
  createLevel5Hazards,
  createLevel5Tanks,
  LEVEL5_BOSS_LOCK_X,
  LEVEL5_BOSS_TRIGGER_X,
  LEVEL5_CHECKPOINT_X,
  LEVEL5_PLATFORMS,
  LEVEL5_WIDTH,
  makeL5Enemy,
} from './level5'
import {
  FIXED_DT,
  GROUND_Y,
  VIEW_W,
  type AimDirection,
  type AllyKind,
  type BarricadeState,
  type DropType,
  type EnemyState,
  type GameState,
  type InputState,
  type LevelId,
  type ChallengeMutators,
  type LowerBodyState,
  type Platform,
  type PlayerState,
  type SoundEvent,
  type TankState,
  type TransitionState,
  type WeaponType,
} from './types'

const GRAVITY = 780
const PLAYER_SPEED = 128
const PLAYER_CROUCH_SPEED = 56
const PLAYER_JUMP_VY = -318
const TANK_SPEED = 104
const TANK_JUMP_VY = -240

export const EMPTY_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  shoot: false,
  jump: false,
  grenade: false,
  tank: false,
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function pushSound(state: GameState, sound: SoundEvent) {
  state.soundQueue.push(sound)
}

function addScore(state: GameState, basePoints: number): number {
  const mult = state.mutators?.arcade1cc ? 2 : 1
  const total = Math.round(basePoints * mult)
  state.score += total
  return total
}

function addShake(state: GameState, duration: number, intensity: number) {
  state.shakeTimer = Math.max(state.shakeTimer, duration)
  state.shakeIntensity = Math.max(state.shakeIntensity, intensity)
}

function triggerHitstop(state: GameState, duration = 0.032) {
  state.hitstopTimer = Math.max(state.hitstopTimer, duration)
}

function spawnDustPuff(state: GameState, x: number, y: number, count = 4) {
  for (let i = 0; i < count; i++) {
    const spread = (i - (count - 1) / 2) * 18
    state.particles.push({
      x: x + (i - 1) * 3,
      y: y - 2,
      vx: spread,
      vy: -22 - (i % 3) * 12,
      size: 2 + (i % 2),
      color: i % 2 === 0 ? '#a8a29e' : '#78716c',
      life: 0.24 + (i % 2) * 0.08,
      maxLife: 0.32,
      gravity: 40,
    })
  }
}

function addFloatingText(
  state: GameState,
  x: number,
  y: number,
  text: string,
  color = '#fde047'
) {
  let sy = y
  for (let tries = 0; tries < 4; tries++) {
    const overlaps = state.floatingTexts.some(
      (ft) => Math.abs(ft.x - x) < 36 && Math.abs(ft.y - sy) < 13
    )
    if (!overlaps) break
    sy -= 13
  }
  state.floatingTexts.push({ x, y: sy, text, color, life: 1.0 })
}

export function computeMissionRank(state: GameState): 'S' | 'A' | 'B' | 'C' {
  let pts = 0
  if (state.score >= 12000) pts += 3
  else if (state.score >= 8000) pts += 2
  else if (state.score >= 4500) pts += 1

  if (state.deaths === 0 && state.damageTaken <= 3) pts += 3
  else if (state.deaths === 0 && state.damageTaken <= 7) pts += 2
  else if (state.deaths === 0) pts += 1

  if (state.totalComrades > 0 && state.comradesRescued >= state.totalComrades) {
    pts += 2
  } else if (state.comradesRescued >= Math.ceil(state.totalComrades * 0.6)) {
    pts += 1
  }

  if (state.elapsedTime <= 135) pts += 2
  else if (state.elapsedTime <= 200) pts += 1

  if (pts >= 8) return 'S'
  if (pts >= 6) return 'A'
  if (pts >= 4) return 'B'
  return 'C'
}

function spawnExplosion(
  state: GameState,
  x: number,
  y: number,
  size: number,
  kind: 'fireball' | 'spark' | 'ichor' | 'teleport' | 'spore' = 'fireball',
  duration = kind === 'spore'
    ? 1.6
    : kind === 'teleport'
      ? 0.34
      : kind === 'fireball'
        ? 0.36
        : 0.14
) {
  state.explosions.push({ x, y, size, age: 0, duration, kind })
}

function spawnBurst(
  state: GameState,
  x: number,
  y: number,
  count: number,
  colors: string[],
  speedMin: number,
  speedMax: number,
  gravity = 320,
  sizeMin = 2,
  sizeMax = 4
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (((i * 37) % 10) - 5) * 0.08
    const speed = speedMin + (((i * 53) % 100) / 100) * (speedMax - speedMin)
    const size = sizeMin + (i % Math.max(1, sizeMax - sizeMin + 1))
    const life = 0.28 + (((i * 29) % 100) / 100) * 0.34
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      size,
      color: colors[i % colors.length],
      life,
      maxLife: life,
      gravity,
    })
  }
}

function createInitialPlayer(x = 48): PlayerState {
  return {
    x,
    y: GROUND_Y - 26,
    vx: 0,
    vy: 0,
    width: 16,
    height: 26,
    facing: 1,
    aim: 'forward',
    aimElevation: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    crouching: false,
    lowerState: 'idle',
    lowerAnimTime: 0,
    upperState: 'idle',
    upperAnimTime: 0,
    landTimer: 0,
    squashX: 1,
    squashY: 1,
    recoilOffset: 0,
    scarfDrag: 0,
    hp: 5,
    maxHp: 5,
    invulnTimer: 0,
    weapon: 'las',
    ammo: Infinity,
    reserveWeapon: null,
    reserveAmmo: 0,
    grenades: 6,
    maxGrenades: 10,
    fireCooldown: 0,
    grenadeCooldown: 0,
    meleeTimer: 0,
    inTankId: null,
    animTime: 0,
    muzzleFlashTimer: 0,
  }
}

export function getBossName(level: LevelId): string {
  if (level === 6) return 'ARCH-WARLORD OF THE RIFT'
  if (level === 5) return 'THE BLIGHT COLOSSUS'
  if (level === 4) return 'BRASS SIEGE-COLOSSUS'
  if (level === 3) return 'ARCH-AUGUR OF THE RIFT'
  if (level === 2) return 'IRON ABOMINATION'
  return 'DREAD CARAPACE'
}

export function createInitialState(
  status: GameState['status'] = 'title',
  level: LevelId = 1,
  options?: { mutators?: ChallengeMutators; bossRush?: boolean }
): GameState {
  let nextId = 1
  const enemyBundle =
    level === 6
      ? createLevel5Enemies(nextId)
      : level === 5
        ? createLevelPlagueEnemies(nextId)
        : level === 4
          ? createLevel4Enemies(nextId)
          : level === 3
            ? createLevel3Enemies(nextId)
            : level === 2
              ? createLevel2Enemies(nextId)
              : createLevel1Enemies(nextId)
  nextId = enemyBundle.nextId
  const tankBundle =
    level === 6
      ? createLevel5Tanks(nextId)
      : level === 5
        ? createLevelPlagueTanks(nextId)
        : level === 4
          ? createLevel4Tanks(nextId)
          : level === 3
            ? createLevel3Tanks(nextId)
            : level === 2
              ? createLevel2Tanks(nextId)
              : createLevel1Tanks(nextId)
  nextId = tankBundle.nextId
  const comradeBundle =
    level === 6
      ? createLevel5Comrades(nextId)
      : level === 5
        ? createLevelPlagueComrades(nextId)
        : level === 4
          ? createLevel4Comrades(nextId)
          : level === 3
            ? createLevel3Comrades(nextId)
            : level === 2
              ? createLevel2Comrades(nextId)
              : createLevel1Comrades(nextId)
  nextId = comradeBundle.nextId
  const crateBundle =
    level === 6
      ? createLevel5Crates(nextId)
      : level === 5
        ? createLevelPlagueCrates(nextId)
        : level === 4
          ? createLevel4Crates(nextId)
          : level === 3
            ? createLevel3Crates(nextId)
            : level === 2
              ? createLevel2Crates(nextId)
              : createLevel1Crates(nextId)
  nextId = crateBundle.nextId
  const barricadeBundle =
    level === 6
      ? createLevel5Barricades(nextId)
      : level === 5
        ? createLevelPlagueBarricades(nextId)
        : level === 4
          ? createLevel4Barricades(nextId)
          : level === 3
            ? createLevel3Barricades(nextId)
            : level === 2
              ? createLevel2Barricades(nextId)
              : createLevel1Barricades(nextId)
  nextId = barricadeBundle.nextId
  const hazardBundle =
    level === 6
      ? createLevel5Hazards(nextId)
      : level === 5
        ? createLevelPlagueHazards(nextId)
        : level === 4
          ? createLevel4Hazards(nextId)
          : level === 3
            ? createLevel3Hazards(nextId)
            : level === 2
              ? createLevel2Hazards(nextId)
              : createLevel1Hazards(nextId)
  nextId = hazardBundle.nextId
  const ambushes =
    level === 6
      ? createLevel5Ambushes()
      : level === 5
        ? createLevelPlagueAmbushes()
        : level === 4
          ? createLevel4Ambushes()
          : level === 3
            ? createLevel3Ambushes()
            : level === 2
              ? createLevel2Ambushes()
              : createLevel1Ambushes()

  const levelWidth =
    level === 6
      ? LEVEL5_WIDTH
      : level === 5
        ? LEVEL_PLAGUE_WIDTH
        : level === 4
          ? LEVEL4_WIDTH
          : level === 3
            ? LEVEL3_WIDTH
            : level === 2
              ? LEVEL2_WIDTH
              : LEVEL1_WIDTH
  const bossArenaLockX =
    level === 6
      ? LEVEL5_BOSS_LOCK_X
      : level === 5
        ? LEVEL_PLAGUE_BOSS_LOCK_X
        : level === 4
          ? LEVEL4_BOSS_LOCK_X
          : level === 3
            ? LEVEL3_BOSS_LOCK_X
            : level === 2
              ? LEVEL2_BOSS_LOCK_X
              : LEVEL1_BOSS_LOCK_X
  const checkpointX =
    level === 6
      ? LEVEL5_CHECKPOINT_X
      : level === 5
        ? LEVEL_PLAGUE_CHECKPOINT_X
        : level === 4
          ? LEVEL4_CHECKPOINT_X
          : level === 3
            ? LEVEL3_CHECKPOINT_X
            : level === 2
              ? LEVEL2_CHECKPOINT_X
              : LEVEL1_CHECKPOINT_X
  const platforms =
    level === 6
      ? LEVEL5_PLATFORMS
      : level === 5
        ? LEVEL_PLAGUE_PLATFORMS
        : level === 4
          ? LEVEL4_PLATFORMS
          : level === 3
            ? LEVEL3_PLATFORMS
            : level === 2
              ? LEVEL2_PLATFORMS
              : LEVEL1_PLATFORMS
  const boss =
    level === 6
      ? createLevel5Boss()
      : level === 5
        ? createLevelPlagueBoss()
        : level === 4
          ? createLevel4Boss()
          : level === 3
            ? createLevel3Boss()
            : level === 2
              ? createLevel2Boss()
              : createLevel1Boss()

  // Clone platforms so moving Hover-Elevator platforms don't mutate module constants
  const clonedPlatforms = platforms.map((pl) => ({ ...pl }))
  const mutators = options?.mutators
  const player = createInitialPlayer(48)
  if (mutators?.ironman1Hp) {
    player.hp = 1
    player.maxHp = 1
  }
  const initialTanks = mutators?.noVehicles ? [] : tankBundle.tanks

  const state: GameState = {
    status,
    level,
    bossRush: options?.bossRush ?? false,
    mutators,
    transition: null,
    levelWidth,
    cameraX: 0,
    bossArenaLockX,
    bossArenaLocked: false,
    activeAmbushLockX: null,
    checkpointX,
    checkpointReached: false,
    elapsedTime: 0,
    hitstopTimer: 0,
    score: 0,
    kills: 0,
    comradesRescued: 0,
    totalComrades: comradeBundle.comrades.length,
    maxProgressPct: 0,
    comboCount: 0,
    comboTimer: 0,
    comboMultiplier: 1,
    damageTaken: 0,
    deaths: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    bannerText:
      status === 'playing'
        ? level === 6
          ? 'MISSION 6 — THE LAST BASTION'
          : level === 5
            ? 'MISSION 5 — THE BLIGHTED MIRE'
            : level === 4
              ? 'MISSION 4 — THE BLOOD FOUNDRY'
              : level === 3
                ? 'MISSION 3 — VOID BARGE OF FATE'
                : level === 2
                  ? 'MISSION 2 — CITADEL OF ASH'
                  : 'MISSION 1 — SHATTERED BASILICA'
        : null,
    bannerTimer: status === 'playing' ? 2.4 : 0,
    nextId,
    prevInput: { ...EMPTY_INPUT },
    platforms: clonedPlatforms,
    barricades: barricadeBundle.barricades,
    hazards: hazardBundle.hazards,
    ambushes,
    pendingSpawns: [],
    allies: [],
    player,
    tanks: initialTanks,
    enemies: enemyBundle.enemies,
    boss,
    comrades: comradeBundle.comrades,
    crates: crateBundle.crates,
    pickups: [],
    projectiles: [],
    particles: [],
    explosions: [],
    floatingTexts: [],
    soundQueue: [],
  }

  if (options?.bossRush) {
    state.player.x = state.bossArenaLockX + 36
    state.player.weapon = 'heavy'
    state.player.ammo = 140
    state.player.reserveWeapon = 'plasma'
    state.player.reserveAmmo = 36
    state.player.grenades = 6
    state.cameraX = state.bossArenaLockX
    state.bossArenaLocked = true
    state.boss.active = true
    state.boss.state = 'intro'
    state.boss.stateTimer = 1.0
    state.enemies = []
    state.comrades = []
    state.ambushes = []
    state.tanks = []
    state.bannerText = `BOSS RUSH ${level}/6 — ${getBossName(level)}`
    state.bannerTimer = 2.4
  } else if (status === 'missionIntro') {
    initMissionIntro(state)
  }

  return state
}

function getIntroDuration(level: LevelId): number {
  if (level === 1) return 1.6
  if (level === 4 || level === 6) return 2.0
  return 1.8
}

function getOutroDuration(level: LevelId): number {
  if (level === 1 || level === 4) return 3.0
  if (level === 2) return 3.2
  if (level === 3) return 3.5
  if (level === 5) return 3.6
  return 3.8
}

function initMissionIntro(state: GameState) {
  const p = state.player
  const dur = getIntroDuration(state.level)
  const tr: TransitionState = {
    timer: 0,
    duration: dur,
    fadeAlpha: state.level === 1 ? 0 : 1,
    fadeColor: state.level === 4 ? '#fff7ed' : '#000000',
    letterbox: 14,
    soundFlags: 0,
  }
  p.facing = 1
  p.vx = 0
  p.vy = 0
  p.crouching = false
  p.upperState = 'idle'
  p.aim = 'forward'
  p.aimElevation = 0

  if (state.level === 1) {
    p.x = -24
    p.y = GROUND_Y - p.height
    p.grounded = true
    p.lowerState = 'run'
  } else if (state.level === 2) {
    p.x = -16
    p.y = GROUND_Y - p.height
    p.grounded = true
    p.lowerState = 'run'
  } else if (state.level === 3) {
    p.x = 64
    p.y = 36
    p.grounded = false
    p.lowerState = 'fall'
    tr.beamX = 64 + p.width / 2
    tr.beamAlpha = 1
  } else if (state.level === 4) {
    p.x = -16
    p.y = GROUND_Y - p.height
    p.vx = 105
    p.vy = -210
    p.grounded = false
    p.lowerState = 'jump'
  } else if (state.level === 5) {
    p.x = 40
    p.y = 164
    p.vx = 95
    p.vy = -110
    p.grounded = false
    p.lowerState = 'jump'
    tr.portalX = 40
    tr.portalY = 164
    tr.portalScale = 1
  } else {
    // M6: Friendly Dropship insertion
    p.x = 64
    p.y = 96
    p.grounded = false
    p.lowerState = 'fall'
    tr.playerHidden = true
    tr.dropshipX = -90
    tr.dropshipY = 92
    tr.dropshipThrust = 0.8
  }

  state.transition = tr
  state.status = 'missionIntro'
}

function startMissionOutro(state: GameState) {
  const p = state.player
  // Vehicle Auto-Eject Rule: disembark soldier cleanly onto GROUND_Y = 224
  if (p.inTankId !== null) {
    ejectFromTank(state, false, false)
    p.y = GROUND_Y - p.height
    p.vy = 0
    p.grounded = true
  }
  p.vx = 0
  p.crouching = false
  p.upperState = 'idle'
  p.aim = 'forward'
  p.aimElevation = 0
  state.projectiles = []
  state.pendingSpawns = []

  const dur = getOutroDuration(state.level)
  const tr: TransitionState = {
    timer: 0,
    duration: dur,
    fadeAlpha: 0,
    fadeColor: state.level === 3 ? '#fff7ed' : '#000000',
    letterbox: 0,
    soundFlags: 0,
  }
  if (state.level === 1) {
    tr.gateOpen = 0
  } else if (state.level === 2) {
    tr.beamX = p.x + p.width / 2
    tr.beamAlpha = 0
  } else if (state.level === 4) {
    tr.portalX = clamp(
      p.x + 80,
      state.bossArenaLockX + 48,
      state.bossArenaLockX + 432
    )
    tr.portalY = GROUND_Y - 34
    tr.portalScale = 0
  } else if (state.level === 5) {
    tr.dropshipX = state.bossArenaLockX - 80
    tr.dropshipY = 40
    tr.dropshipThrust = 0.9
  } else if (state.level === 6) {
    tr.dropshipX = state.bossArenaLockX - 90
    tr.dropshipY = 78
    tr.dropshipThrust = 0.7
  }

  state.transition = tr
  state.status = 'missionOutro'
}

export function skipMissionTransition(state: GameState): GameState {
  if (state.status === 'missionIntro') {
    const p = state.player
    p.x = 64
    p.y = GROUND_Y - p.height
    p.vx = 0
    p.vy = 0
    p.grounded = true
    p.crouching = false
    p.lowerState = 'idle'
    p.upperState = 'idle'
    p.squashX = 1
    p.squashY = 1
    state.particles = []
    state.projectiles = []
    state.soundQueue = []
    state.shakeTimer = 0
    state.shakeIntensity = 0
    state.transition = null
    state.status = 'playing'
    return state
  }
  if (state.status === 'missionOutro') {
    state.particles = []
    state.projectiles = []
    state.soundQueue = []
    state.shakeTimer = 0
    state.shakeIntensity = 0
    state.transition = null
    if (state.level < 6) {
      const nextLvl = (state.level + 1) as LevelId
      const next = createInitialState('missionIntro', nextLvl, {
        mutators: state.mutators,
      })
      next.score = state.score
      next.kills = state.kills
      next.damageTaken = state.damageTaken
      next.deaths = state.deaths
      Object.assign(state, next)
    } else {
      state.status = 'victory'
      pushSound(state, 'victory')
    }
    return state
  }
  return state
}

function stepMissionTransition(state: GameState, dt: number): GameState {
  const tr = state.transition
  if (!tr) return state
  const p = state.player
  tr.timer += dt
  state.elapsedTime += dt
  state.shakeTimer = Math.max(0, state.shakeTimer - dt)
  if (state.shakeTimer === 0) state.shakeIntensity = 0
  p.squashX += (1 - p.squashX) * Math.min(1, dt * 14)
  p.squashY += (1 - p.squashY) * Math.min(1, dt * 14)

  // Tick ambient transition particles
  const nextPt: GameState['particles'] = []
  for (const pt of state.particles) {
    pt.life -= dt
    if (pt.life <= 0) continue
    pt.vy += pt.gravity * dt
    pt.x += pt.vx * dt
    pt.y += pt.vy * dt
    nextPt.push(pt)
  }
  state.particles =
    nextPt.length > 160 ? nextPt.slice(nextPt.length - 160) : nextPt

  if (state.status === 'missionIntro') {
    // Letterbox eases out in last 0.25s; fade-in clears in first 0.35s
    tr.letterbox = Math.round(
      14 * Math.min(1, Math.max(0, (tr.duration - tr.timer) / 0.25))
    )
    tr.fadeAlpha = Math.max(0, 1 - tr.timer / 0.35)
    if (state.level === 1) tr.fadeAlpha = 0

    if (state.level === 1) {
      // M1 Intro: sprint in x=-24 -> 64 with foot dust puffs, skid to idle
      if (p.x < 64) {
        p.x = Math.min(64, p.x + 115 * dt)
        p.lowerState = 'run'
        p.lowerAnimTime += dt
        if (state.nextId++ % 6 === 0) spawnDustPuff(state, p.x + 6, GROUND_Y, 2)
      } else {
        p.lowerState = 'idle'
        p.lowerAnimTime += dt
      }
    } else if (state.level === 2) {
      // M2 Intro: sprint in x=-16 -> 64 + gate slam shake + drifting embers
      if ((tr.soundFlags & 1) === 0 && tr.timer >= 0.2) {
        tr.soundFlags |= 1
        pushSound(state, 'gate_grind')
        addShake(state, 0.15, 4)
      }
      if (p.x < 64) {
        p.x = Math.min(64, p.x + 108 * dt)
        p.lowerState = 'run'
        p.lowerAnimTime += dt
      } else {
        p.lowerState = 'idle'
      }
      if (state.nextId++ % 5 === 0) {
        state.particles.push({
          x: 20 + (state.nextId % 380),
          y: GROUND_Y - 10 - (state.nextId % 90),
          vx: 16,
          vy: -18,
          size: 2,
          color: '#f97316',
          life: 0.6,
          maxLife: 0.6,
          gravity: -10,
        })
      }
    } else if (state.level === 3) {
      // M3 Intro: purple beam drop under low-G to GROUND_Y=224
      if ((tr.soundFlags & 1) === 0) {
        tr.soundFlags |= 1
        pushSound(state, 'tractor_beam')
      }
      tr.beamX = 64 + p.width / 2
      if (!p.grounded) {
        p.vy += GRAVITY * 0.72 * dt
        p.y += p.vy * dt
        p.lowerState = 'fall'
        if (p.y + p.height >= GROUND_Y) {
          p.y = GROUND_Y - p.height
          p.vy = 0
          p.grounded = true
          p.lowerState = 'land'
          p.squashX = 1.24
          p.squashY = 0.78
          spawnDustPuff(state, p.x + p.width / 2, GROUND_Y, 6)
        }
        tr.beamAlpha = 0.9
      } else {
        tr.beamAlpha = Math.max(0, (tr.beamAlpha ?? 0) - dt * 3.5)
        if (tr.timer > tr.duration - 0.35) p.lowerState = 'idle'
      }
    } else if (state.level === 4) {
      // M4 Intro: thick smoke/embers on left + leap out of wreckage (-16 -> 64)
      if ((tr.soundFlags & 1) === 0) {
        tr.soundFlags |= 1
        pushSound(state, 'explosion')
      }
      if (state.nextId++ % 3 === 0) {
        state.particles.push({
          x: state.nextId % 48,
          y: GROUND_Y - 12 - (state.nextId % 40),
          vx: 22,
          vy: -34,
          size: 4,
          color: state.nextId % 2 === 0 ? '#18181b' : '#f97316',
          life: 0.55,
          maxLife: 0.55,
          gravity: -15,
        })
      }
      if (!p.grounded) {
        p.vy += GRAVITY * dt
        p.x = Math.min(64, p.x + p.vx * dt)
        p.y += p.vy * dt
        p.lowerState = p.vy < 0 ? 'jump' : 'fall'
        if (p.y + p.height >= GROUND_Y) {
          p.y = GROUND_Y - p.height
          p.vy = 0
          p.vx = 0
          p.grounded = true
          p.lowerState = 'land'
          p.squashX = 1.26
          p.squashY = 0.76
          spawnDustPuff(state, p.x + p.width / 2, GROUND_Y, 8)
        }
      } else if (tr.timer > 1.2) {
        p.lowerState = 'idle'
      }
    } else if (state.level === 5) {
      // M5 Intro: portal at (40, 164) ejects player onto GROUND_Y with toxic mud splash
      if ((tr.soundFlags & 1) === 0) {
        tr.soundFlags |= 1
        pushSound(state, 'warp_whoosh')
      }
      tr.portalScale = Math.max(0, 1 - tr.timer / 1.1)
      if (!p.grounded) {
        p.vy += GRAVITY * dt
        p.x = Math.min(72, p.x + p.vx * dt)
        p.y += p.vy * dt
        p.lowerState = p.vy < 0 ? 'jump' : 'fall'
        if (p.y + p.height >= GROUND_Y) {
          p.y = GROUND_Y - p.height
          p.vy = 0
          p.vx = 0
          p.grounded = true
          p.lowerState = 'land'
          p.squashX = 1.24
          p.squashY = 0.78
          spawnBurst(
            state,
            p.x + p.width / 2,
            GROUND_Y - 2,
            8,
            ['#65a30d', '#a3e635', '#365314'],
            35,
            110
          )
        }
      } else if (tr.timer > 1.15) {
        p.lowerState = 'idle'
      }
    } else {
      // M6 Intro: Friendly Dropship flies in at y=92, drops player over x=64, banks off-screen right
      if ((tr.soundFlags & 1) === 0) {
        tr.soundFlags |= 1
        pushSound(state, 'dropship_thrust')
      }
      if (tr.timer < 0.75) {
        const k = tr.timer / 0.75
        tr.dropshipX = -90 + (64 - -90) * k
        tr.dropshipY = 92
        tr.playerHidden = true
      } else {
        if (tr.playerHidden) {
          tr.playerHidden = false
          p.x = 64
          p.y = 104
          p.vy = 20
          p.grounded = false
        }
        tr.dropshipX = (tr.dropshipX ?? 64) + 210 * dt
        tr.dropshipY = (tr.dropshipY ?? 92) - 42 * dt
        if (!p.grounded) {
          p.vy += GRAVITY * dt
          p.y += p.vy * dt
          p.lowerState = 'fall'
          if (p.y + p.height >= GROUND_Y) {
            p.y = GROUND_Y - p.height
            p.vy = 0
            p.grounded = true
            p.lowerState = 'land'
            p.squashX = 1.25
            p.squashY = 0.76
            spawnDustPuff(state, p.x + p.width / 2, GROUND_Y, 7)
          }
        } else if (tr.timer > 1.55) {
          p.lowerState = 'idle'
        }
      }
    }

    if (tr.timer >= tr.duration) {
      return skipMissionTransition(state)
    }
    return state
  }

  // missionOutro
  tr.letterbox = Math.round(14 * Math.min(1, tr.timer / 0.25))
  const fadeStart = tr.duration - 0.35
  tr.fadeAlpha =
    tr.timer >= fadeStart ? Math.min(1, (tr.timer - fadeStart) / 0.35) : 0

  if (state.level === 1) {
    // M1 Outro: Citadel Gate slides open at lockX+440, player sprints through
    if ((tr.soundFlags & 1) === 0) {
      tr.soundFlags |= 1
      pushSound(state, 'gate_grind')
    }
    tr.gateOpen = Math.min(1, tr.timer / 0.9)
    if (tr.timer > 0.65) {
      p.facing = 1
      p.x += 125 * dt
      p.lowerState = 'run'
      p.lowerAnimTime += dt
      if (p.x >= state.bossArenaLockX + 436) tr.playerHidden = true
    }
  } else if (state.level === 2) {
    // M2 Outro: tractor beam descends onto player, lifts them off-screen at vy=-95
    if ((tr.soundFlags & 1) === 0) {
      tr.soundFlags |= 1
      pushSound(state, 'tractor_beam')
    }
    tr.beamX = p.x + p.width / 2
    tr.beamAlpha = Math.min(0.95, tr.timer / 0.5)
    if (tr.timer >= 0.6) {
      p.grounded = false
      p.y -= 95 * dt
      p.lowerState = 'jump'
      if (state.nextId++ % 3 === 0) {
        state.particles.push({
          x: p.x + (state.nextId % 18),
          y: p.y + 18,
          vx: ((state.nextId % 5) - 2) * 12,
          vy: -70,
          size: 2,
          color: state.nextId % 2 === 0 ? '#38bdf8' : '#e879f9',
          life: 0.45,
          maxLife: 0.45,
          gravity: -20,
        })
      }
      if (p.y < 10) tr.playerHidden = true
    }
  } else if (state.level === 3) {
    // M3 Outro: escalating red strobes, hull sparks, 4-6px shake, white-orange washout!
    if (
      (tr.soundFlags & 1) === 0 ||
      (tr.timer > 1.2 && (tr.soundFlags & 2) === 0)
    ) {
      tr.soundFlags |= tr.timer > 1.2 ? 2 : 1
      pushSound(state, 'hull_klaxon')
    }
    addShake(state, 0.12, 3.5 + (tr.timer / tr.duration) * 3)
    if (state.nextId++ % 2 === 0) {
      state.particles.push({
        x: state.cameraX + ((state.nextId * 37) % VIEW_W),
        y: 32,
        vx: ((state.nextId % 7) - 3) * 18,
        vy: 140 + (state.nextId % 70),
        size: 2,
        color: state.nextId % 2 === 0 ? '#fde047' : '#f97316',
        life: 0.6,
        maxLife: 0.6,
        gravity: 220,
      })
    }
    const washStart = tr.duration - 0.85
    tr.fadeAlpha =
      tr.timer >= washStart ? Math.min(1, (tr.timer - washStart) / 0.85) : 0
  } else if (state.level === 4) {
    // M4 Outro: crimson-violet dimensional portal opens 80px ahead; player sprints in & vanishes
    if ((tr.soundFlags & 1) === 0) {
      tr.soundFlags |= 1
      pushSound(state, 'warp_whoosh')
    }
    tr.portalScale = Math.min(1, tr.timer / 0.6)
    const targetX = tr.portalX ?? state.bossArenaLockX + 240
    if (tr.timer > 0.55 && !tr.playerHidden) {
      const dx = targetX - (p.x + p.width / 2)
      p.facing = dx >= 0 ? 1 : -1
      p.x += Math.sign(dx) * 118 * dt
      p.lowerState = 'run'
      p.lowerAnimTime += dt
      if (Math.abs(dx) < 12) {
        tr.playerHidden = true
        spawnBurst(
          state,
          targetX,
          GROUND_Y - 24,
          14,
          ['#e879f9', '#ef4444', '#ffffff'],
          40,
          140
        )
        pushSound(state, 'warp_whoosh')
      }
    }
  } else if (state.level === 5) {
    // M5 Outro: Friendly Dropship descends, player boards, accelerates off-screen right!
    if ((tr.soundFlags & 1) === 0) {
      tr.soundFlags |= 1
      pushSound(state, 'dropship_thrust')
    }
    const hoverX = clamp(
      p.x + 24,
      state.bossArenaLockX + 120,
      state.bossArenaLockX + 360
    )
    if (tr.timer < 1.2) {
      const k = tr.timer / 1.2
      tr.dropshipX =
        state.bossArenaLockX - 80 + (hoverX - (state.bossArenaLockX - 80)) * k
      tr.dropshipY = 40 + (148 - 40) * k
      if (state.nextId++ % 3 === 0)
        spawnDustPuff(state, tr.dropshipX, GROUND_Y, 2)
    } else if (tr.timer < 2.2) {
      tr.dropshipX = hoverX
      tr.dropshipY = 148 + Math.sin(tr.timer * 8) * 2
      if (!tr.playerHidden) {
        const dx = hoverX - (p.x + p.width / 2)
        p.facing = dx >= 0 ? 1 : -1
        p.x += Math.sign(dx) * 110 * dt
        p.lowerState = 'run'
        p.lowerAnimTime += dt
        if (Math.abs(dx) < 16) {
          tr.playerHidden = true
          pushSound(state, 'tank_enter')
        }
      }
    } else {
      if ((tr.soundFlags & 2) === 0) {
        tr.soundFlags |= 2
        pushSound(state, 'dropship_thrust')
      }
      tr.dropshipThrust = 1.4
      tr.dropshipX = (tr.dropshipX ?? hoverX) + 230 * dt
      tr.dropshipY = (tr.dropshipY ?? 148) - 55 * dt
    }
  } else {
    // M6 Outro: Campaign Finale — dropship flyover + victory salute!
    if ((tr.soundFlags & 1) === 0) {
      tr.soundFlags |= 1
      pushSound(state, 'victory')
    }
    tr.dropshipX = (tr.dropshipX ?? state.bossArenaLockX - 90) + 145 * dt
    tr.dropshipY = 78 + Math.sin(tr.timer * 4) * 4
    p.lowerState = 'idle'
    p.facing = 1
  }

  if (tr.timer >= tr.duration) {
    return skipMissionTransition(state)
  }
  return state
}

export function createBossRushState(
  level: LevelId = 1,
  mutators?: ChallengeMutators
): GameState {
  return createInitialState('playing', level, { mutators, bossRush: true })
}

export function respawnAtCheckpoint(state: GameState): GameState {
  if (state.bossRush) {
    return createBossRushState(state.level, state.mutators)
  }
  if (!state.checkpointReached) {
    return createInitialState('playing', state.level, {
      mutators: state.mutators,
    })
  }
  const fresh = createInitialState('playing', state.level, {
    mutators: state.mutators,
  })
  const cpX =
    state.level === 6
      ? LEVEL5_CHECKPOINT_X
      : state.level === 5
        ? LEVEL_PLAGUE_CHECKPOINT_X
        : state.level === 4
          ? LEVEL4_CHECKPOINT_X
          : state.level === 3
            ? LEVEL3_CHECKPOINT_X
            : state.level === 2
              ? LEVEL2_CHECKPOINT_X
              : LEVEL1_CHECKPOINT_X
  const width =
    state.level === 6
      ? LEVEL5_WIDTH
      : state.level === 5
        ? LEVEL_PLAGUE_WIDTH
        : state.level === 4
          ? LEVEL4_WIDTH
          : state.level === 3
            ? LEVEL3_WIDTH
            : state.level === 2
              ? LEVEL2_WIDTH
              : LEVEL1_WIDTH
  fresh.checkpointReached = true
  fresh.score = state.score
  fresh.kills = state.kills
  fresh.comradesRescued = state.comradesRescued
  fresh.damageTaken = state.damageTaken
  fresh.deaths = state.deaths + 1
  fresh.maxProgressPct = Math.max(
    state.maxProgressPct,
    Math.min(100, Math.round((cpX / (width - 180)) * 100))
  )
  fresh.elapsedTime = state.elapsedTime
  fresh.player = createInitialPlayer(cpX)
  fresh.player.weapon = 'heavy'
  fresh.player.ammo = 90
  fresh.player.grenades = 6
  fresh.player.invulnTimer = 1.5
  fresh.cameraX = clamp(cpX - 120, 0, width - VIEW_W)
  fresh.enemies = fresh.enemies.filter((e) => e.x >= cpX - 40)
  fresh.comrades = fresh.comrades.filter((c) => c.x >= cpX)
  fresh.crates = fresh.crates.filter((c) => c.x >= cpX)
  fresh.barricades = fresh.barricades.filter((b) => b.x >= cpX)
  for (const amb of fresh.ambushes) {
    if (amb.triggerX < cpX) amb.cleared = true
  }
  // No free checkpoint vehicles — boss fights are earned on foot unless you kept your mission vehicle alive!
  fresh.tanks = fresh.tanks.filter((t) => t.x >= cpX)
  fresh.bannerText = `CHECKPOINT — FACE ${getBossName(state.level)}`
  fresh.bannerTimer = 2.0
  return fresh
}

function getActiveTank(state: GameState): TankState | null {
  if (state.player.inTankId === null) return null
  return (
    state.tanks.find((t) => t.id === state.player.inTankId && !t.destroyed) ??
    null
  )
}

/**
 * Returns the forgiving core-torso hurtbox for the player (or active vehicle hull).
 * When the player is crouching on foot, the hurtbox drops and shrinks vertically so
 * head-height horizontal enemy shots pass cleanly overhead.
 */
export function getPlayerHurtbox(state: GameState): {
  x: number
  y: number
  width: number
  height: number
} {
  const activeTank = getActiveTank(state)
  if (activeTank) {
    return {
      x: activeTank.x + 2,
      y: activeTank.y + 2,
      width: activeTank.width - 4,
      height: activeTank.height - 2,
    }
  }
  const p = state.player
  if (p.crouching) {
    return {
      x: p.x + 3,
      y: p.y + 11,
      width: p.width - 6,
      height: p.height - 12,
    }
  }
  return {
    x: p.x + 3,
    y: p.y + 4,
    width: p.width - 6,
    height: p.height - 5,
  }
}

function resolveVerticalPlatforms(
  entity: {
    x: number
    y: number
    vy: number
    width: number
    height: number
    grounded: boolean
  },
  prevBottom: number,
  platforms: Platform[],
  allowDropThrough = false
) {
  entity.grounded = false
  const bottom = entity.y + entity.height

  if (entity.vy >= 0 && !allowDropThrough) {
    for (const p of platforms) {
      if (entity.x + entity.width > p.x + 2 && entity.x < p.x + p.w - 2) {
        if (prevBottom <= p.y + 4 && bottom >= p.y) {
          entity.y = p.y - entity.height
          entity.vy = 0
          entity.grounded = true
          return
        }
      }
    }
  }

  if (entity.y + entity.height >= GROUND_Y) {
    entity.y = GROUND_Y - entity.height
    entity.vy = 0
    entity.grounded = true
  }
}

function spawnPickup(state: GameState, x: number, y: number, type: DropType) {
  let safeX = x
  let safeY = y
  // Enforce >= 32px safe padding outside any floor HazardZone across M1–M6
  if (safeY >= GROUND_Y - 38) {
    const pad = 32
    const overlapHz = state.hazards.find(
      (hz) =>
        hz.kind !== 'orbital_strike' &&
        safeX + 16 > hz.x - pad &&
        safeX < hz.x + hz.w + pad
    )
    if (overlapHz) {
      const overheadPlat = state.platforms.find(
        (p) => !p.moveX && safeX >= p.x + 8 && safeX <= p.x + p.w - 24
      )
      if (overheadPlat) {
        safeY = overheadPlat.y - 18
      } else {
        const leftEdge = overlapHz.x - pad - 18
        const rightEdge = overlapHz.x + overlapHz.w + pad
        const distLeft = Math.abs(safeX - leftEdge)
        const distRight = Math.abs(safeX - rightEdge)
        const nudged = distLeft <= distRight ? leftEdge : rightEdge
        safeX = clamp(nudged, 24, state.levelWidth - 36)
      }
    }
  }
  state.pickups.push({
    id: state.nextId++,
    x: safeX,
    y: safeY,
    vy: -130,
    type,
    life: 24,
  })
}

function stashCurrentWeapon(p: PlayerState, incoming: WeaponType) {
  if (p.weapon !== 'las' && p.weapon !== incoming && p.ammo > 0) {
    p.reserveWeapon = p.weapon
    p.reserveAmmo = p.ammo
  }
}

const WEAPON_PICKUP_SPEC: Record<
  Exclude<WeaponType, 'las'>,
  { ammo: number; cap: number; label: string; color: string; burst: string[] }
> = {
  heavy: {
    ammo: 120,
    cap: 240,
    label: 'HEAVY AUTOCANNON!',
    color: '#facc15',
    burst: ['#fde047', '#ffffff'],
  },
  thermic: {
    ammo: 28,
    cap: 56,
    label: 'THERMAL SCATTER!',
    color: '#fb923c',
    burst: ['#fb923c', '#fde047'],
  },
  rocket: {
    ammo: 18,
    cap: 36,
    label: 'SIEGE ROCKET!',
    color: '#f87171',
    burst: ['#f87171', '#fde047'],
  },
  plasma: {
    ammo: 36,
    cap: 72,
    label: 'PLASMA RIFLE!',
    color: '#38bdf8',
    burst: ['#38bdf8', '#ffffff'],
  },
}

function applyPickup(state: GameState, type: DropType, x: number, y: number) {
  const p = state.player
  const tank = getActiveTank(state)
  pushSound(state, 'pickup')
  addScore(state, 150)

  if (
    type === 'heavy' ||
    type === 'thermic' ||
    type === 'rocket' ||
    type === 'plasma'
  ) {
    const spec = WEAPON_PICKUP_SPEC[type]
    p.squashX = 1.22
    p.squashY = 0.84
    spawnBurst(state, x, y, 6, spec.burst, 35, 95, 160)

    // 1. Duplicate primary weapon -> add ammo cleanly up to cap
    if (p.weapon === type) {
      p.ammo = Math.min(spec.cap, p.ammo + spec.ammo)
      addFloatingText(state, x, y - 10, `+${spec.ammo} AMMO!`, spec.color)
      return
    }
    // 2. Duplicate reserve weapon -> add ammo to reserve cleanly without overwriting primary
    if (p.reserveWeapon === type) {
      p.reserveAmmo = Math.min(spec.cap, (p.reserveAmmo ?? 0) + spec.ammo)
      addFloatingText(state, x, y - 10, '+RESERVE AMMO!', spec.color)
      return
    }
    // 3. Driving a vehicle: never silently overwrite an existing on-foot special weapon!
    if (tank) {
      if (p.weapon === 'las') {
        p.weapon = type
        p.ammo = spec.ammo
        addFloatingText(state, x, y - 10, `ON-FOOT: ${spec.label}`, spec.color)
      } else if (!p.reserveWeapon || (p.reserveAmmo ?? 0) <= 0) {
        p.reserveWeapon = type
        p.reserveAmmo = spec.ammo
        addFloatingText(
          state,
          x,
          y - 10,
          `STORED [Q]: ${spec.label}`,
          spec.color
        )
      } else {
        tank.shells = Math.min(tank.maxShells, tank.shells + 2)
        const curSpec = WEAPON_PICKUP_SPEC[p.weapon]
        p.ammo = Math.min(curSpec.cap, p.ammo + Math.ceil(curSpec.ammo * 0.35))
        addFloatingText(state, x, y - 10, '+SHELLS & AMMO!', '#93c5fd')
      }
      return
    }
    // 4. On foot with a new weapon -> stash previous special into Reserve [Q] and equip
    stashCurrentWeapon(p, type)
    p.weapon = type
    p.ammo = spec.ammo
    addFloatingText(state, x, y - 10, spec.label, spec.color)
  } else if (type === 'medkit') {
    p.hp = Math.min(p.maxHp, p.hp + 2)
    if (tank) tank.hp = Math.min(tank.maxHp, tank.hp + 2)
    addFloatingText(state, x, y - 10, '+2 HP', '#4ade80')
  } else if (type === 'shells') {
    p.grenades = Math.min(p.maxGrenades, p.grenades + 4)
    for (const t of state.tanks) {
      if (!t.destroyed) t.shells = Math.min(t.maxShells, t.shells + 5)
    }
    addFloatingText(state, x, y - 10, '+SHELLS & GRENADES', '#93c5fd')
  } else {
    p.grenades = Math.min(p.maxGrenades, p.grenades + 3)
    if (p.weapon !== 'las') {
      p.ammo += 40
    }
    addFloatingText(state, x, y - 10, '+AMMO', '#93c5fd')
  }
}

function damagePlayer(state: GameState, amount: number) {
  const p = state.player
  // Never kill the player once the boss is already defeated / mid-death explosion
  if (
    p.invulnTimer > 0 ||
    state.status !== 'playing' ||
    state.boss.state === 'dying' ||
    state.boss.defeated
  ) {
    return
  }

  const tank = getActiveTank(state)
  if (tank) {
    tank.hp -= amount
    tank.hitFlash = 0.14
    p.invulnTimer = 0.45
    pushSound(state, 'hit')
    addShake(state, 0.16, 4)
    if (tank.hp <= 0) {
      ejectFromTank(state, true)
    }
    return
  }

  p.hp -= amount
  p.invulnTimer = 1.15
  state.damageTaken += amount
  // Taking damage resets Kill-Chain Multiplier
  state.comboCount = 0
  state.comboTimer = 0
  state.comboMultiplier = 1
  pushSound(state, 'player_hurt')
  addShake(state, 0.2, 5)
  spawnBurst(
    state,
    p.x + p.width / 2,
    p.y + 12,
    8,
    ['#ef4444', '#fca5a5'],
    40,
    120
  )

  if (p.hp <= 0) {
    p.hp = 0
    state.status = 'gameover'
    pushSound(state, 'explosion')
  }
}

function ejectFromTank(
  state: GameState,
  destroyTank: boolean,
  slugAttack = false
) {
  const tank = getActiveTank(state)
  if (!tank) return
  const p = state.player
  tank.occupied = false
  if (slugAttack && !destroyTank) {
    tank.kamikaze = true
    tank.kamikazeTimer = 1.0
    tank.vx = tank.facing * 230
    addFloatingText(state, tank.x, tank.y - 16, 'SLUG ATTACK!', '#fb923c')
    pushSound(state, 'rocket')
  }
  p.inTankId = null
  p.x = tank.x + tank.width / 2 - p.width / 2
  p.y = tank.y - 8
  p.vy = -260
  p.grounded = false
  p.invulnTimer = 1.4
  pushSound(state, 'tank_eject')

  if (destroyTank) {
    tank.destroyed = true
    tank.vy = Math.max(0, tank.vy)
    pushSound(state, 'explosion')
    addShake(state, 0.4, 8)
    spawnExplosion(
      state,
      tank.x + tank.width / 2,
      tank.y + tank.height / 2,
      36,
      'fireball'
    )
    spawnBurst(
      state,
      tank.x + tank.width / 2,
      tank.y + tank.height / 2,
      24,
      ['#f97316', '#facc15', '#ef4444', '#6b7280'],
      60,
      210,
      240,
      3,
      6
    )
    addFloatingText(state, tank.x + 12, tank.y - 8, 'BAIL OUT!', '#f97316')
    // Tank explosion damages nearby enemies!
    dealSplashDamage(
      state,
      tank.x + tank.width / 2,
      tank.y + tank.height / 2,
      76,
      8
    )
  } else if (!slugAttack && tank.hp <= 1 && !tank.grounded) {
    // Airborne bailout at critical HP (<=1): detonate cleanly while dropping to ground
    tank.destroyed = true
    tank.vy = Math.max(0, tank.vy)
    pushSound(state, 'explosion')
    addShake(state, 0.3, 6)
    spawnExplosion(
      state,
      tank.x + tank.width / 2,
      tank.y + tank.height / 2,
      34,
      'fireball'
    )
    addFloatingText(state, tank.x + 12, tank.y - 8, 'BAIL OUT!', '#f97316')
  }
}

function dealSplashDamage(
  state: GameState,
  cx: number,
  cy: number,
  radius: number,
  damage: number,
  isRocket = false
) {
  for (const e of state.enemies) {
    if (!e.alive) continue
    const dx = e.x + e.width / 2 - cx
    const dy = e.y + e.height / 2 - cy
    if (dx * dx + dy * dy <= (radius + e.width * 0.5) ** 2) {
      damageEnemy(state, e, damage)
      // Siege Rockets briefly stagger heavy brutes on impact!
      if (isRocket && e.alive && e.type === 'brute') {
        e.staggerTimer = Math.max(e.staggerTimer ?? 0, 0.45)
        e.vx = 0
        e.attackCooldown = Math.max(e.attackCooldown, 0.5)
        addFloatingText(state, e.x, e.y - 10, 'STAGGERED!', '#fde047')
      }
    }
  }
  const boss = state.boss
  if (boss.active && !boss.defeated && boss.state !== 'dying') {
    const dx = boss.x + boss.width / 2 - cx
    const dy = boss.y + boss.height / 2 - cy
    if (dx * dx + dy * dy <= (radius + 42) ** 2) {
      damageBoss(state, damage)
    }
  }
  const propDmg = isRocket ? damage * 2 : damage
  for (const c of state.crates) {
    if (c.broken) continue
    const dx = c.x + c.w / 2 - cx
    const dy = c.y + c.h / 2 - cy
    if (dx * dx + dy * dy <= (radius + 16) ** 2) {
      damageCrate(state, c, propDmg)
    }
  }
  for (const b of state.barricades) {
    if (b.destroyed) continue
    const dx = b.x + b.w / 2 - cx
    const dy = b.y + b.h / 2 - cy
    if (dx * dx + dy * dy <= (radius + b.w * 0.5) ** 2) {
      damageBarricade(state, b, propDmg)
    }
  }
}

function damageBarricade(
  state: GameState,
  barricade: BarricadeState,
  dmg: number
) {
  if (barricade.destroyed) return
  barricade.hp -= dmg
  barricade.hitFlash = 0.1
  if (barricade.hp <= 0) {
    barricade.destroyed = true
    pushSound(state, 'explosion')
    addShake(state, 0.22, barricade.kind === 'barrel' ? 6 : 3.5)
    spawnExplosion(
      state,
      barricade.x + barricade.w / 2,
      barricade.y + barricade.h / 2,
      barricade.kind === 'barrel' ? 58 : 42,
      'fireball'
    )
    spawnBurst(
      state,
      barricade.x + barricade.w / 2,
      barricade.y + barricade.h / 2,
      14,
      barricade.kind === 'barrel'
        ? ['#f97316', '#facc15', '#ef4444']
        : ['#a8a29e', '#78716c', '#52525b'],
      50,
      165
    )
    if (barricade.kind === 'barrel') {
      addFloatingText(
        state,
        barricade.x - 10,
        barricade.y - 10,
        'BOOM!',
        '#f97316'
      )
      dealSplashDamage(
        state,
        barricade.x + barricade.w / 2,
        barricade.y + barricade.h / 2,
        74,
        14
      )
    }
  } else {
    pushSound(state, 'hit')
  }
}

function damageCrate(
  state: GameState,
  crate: GameState['crates'][number],
  dmg: number
) {
  if (crate.broken) return
  crate.hp -= dmg
  crate.hitFlash = 0.14
  if (crate.hp <= 0) {
    crate.broken = true
    pushSound(state, 'hit')
    spawnBurst(
      state,
      crate.x + crate.w / 2,
      crate.y + crate.h / 2,
      10,
      ['#92400e', '#b45309', '#d97706'],
      40,
      130
    )
    spawnPickup(state, crate.x + 4, crate.y, crate.dropType)
  }
}

function damageEnemy(
  state: GameState,
  enemy: EnemyState,
  dmg: number,
  ignoreCover = false
) {
  if (!enemy.alive) return
  const effectiveDmg = enemy.inCover && !ignoreCover ? dmg * 0.5 : dmg
  enemy.hp -= effectiveDmg
  enemy.hitFlash = 0.1
  if (enemy.hp <= 0) {
    enemy.alive = false
    enemy.deathTimer = 0.9
    state.kills += 1
    // Kill-Chain Multiplier (1x -> 4x, refreshes 2.5s window)
    state.comboCount += 1
    state.comboTimer = 2.5
    state.comboMultiplier =
      state.comboCount >= 10
        ? 4
        : state.comboCount >= 6
          ? 3
          : state.comboCount >= 3
            ? 2
            : 1
    const basePoints =
      enemy.type === 'brute'
        ? 400
        : enemy.type === 'pod'
          ? 300
          : enemy.type === 'spitter'
            ? 200
            : 100
    const points = addScore(state, basePoints * state.comboMultiplier)
    pushSound(
      state,
      enemy.type === 'brute' || enemy.type === 'pod' ? 'explosion' : 'enemy_die'
    )
    spawnBurst(
      state,
      enemy.x + enemy.width / 2,
      enemy.y + enemy.height / 2,
      enemy.type === 'brute' ? 10 : 5,
      state.level === 3
        ? ['#c084fc', '#38bdf8', '#f0abfc']
        : ['#a855f7', '#84cc16', '#facc15', '#4c1d95'],
      45,
      115
    )
    // Compact death VFX so Col 7 collapse sprites remain crisp & never obscure projectiles!
    spawnExplosion(
      state,
      enemy.x + enemy.width / 2,
      enemy.y + enemy.height / 2,
      enemy.type === 'brute' || enemy.type === 'pod'
        ? 16
        : state.level === 1 || state.level === 5
          ? 8
          : 7,
      enemy.type === 'brute' || enemy.type === 'pod'
        ? 'fireball'
        : state.level === 1 || state.level === 5
          ? 'ichor'
          : 'spark'
    )
    // Mission 5 Plague Mire: lingering 2.5s damaging toxic death cloud!
    if (state.level === 5) {
      spawnExplosion(
        state,
        enemy.x + enemy.width / 2,
        enemy.y + enemy.height - 10,
        48,
        'spore',
        2.5
      )
    }
    addFloatingText(state, enemy.x, enemy.y - 6, `+${points}`, '#e2e8f0')
    if (enemy.type === 'brute') {
      addShake(state, 0.16, 4)
      triggerHitstop(state, 0.045)
      spawnPickup(state, enemy.x + 8, enemy.y + 8, 'ammo')
    } else if (enemy.type === 'pod') {
      triggerHitstop(state, 0.035)
    }
  } else {
    pushSound(state, 'hit')
    spawnExplosion(
      state,
      enemy.x + enemy.width / 2,
      enemy.y + enemy.height / 2,
      6,
      state.level === 1 ? 'ichor' : 'spark'
    )
  }
}

function damageBoss(state: GameState, dmg: number) {
  const boss = state.boss
  if (!boss.active || boss.defeated || boss.state === 'dying') return
  boss.hp -= dmg
  boss.hitFlash = 0.08
  pushSound(state, 'hit')

  if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5 && boss.hp > 0) {
    boss.phase = 2
    boss.state = 'intro'
    boss.stateTimer = 0.65
    pushSound(state, 'boss_roar')
    addShake(state, 0.4, 7)
    spawnBurst(
      state,
      boss.x + boss.width / 2,
      boss.y + boss.height / 2,
      22,
      ['#f97316', '#fde047', '#ef4444', '#e879f9'],
      80,
      210,
      120
    )
    state.bannerText = `${getBossName(state.level)} ENRAGED!`
    state.bannerTimer = 1.8
  }

  if (boss.hp <= 0) {
    boss.hp = 0
    boss.state = 'dying'
    boss.deathTimer = 2.4
    boss.vx = 0
    boss.vy = 0
    addScore(state, 3000)
    // Simultaneous death/victory grace: prevent lingering hazards/shots from triggering Game Over
    state.player.invulnTimer = Math.max(state.player.invulnTimer, 3.0)
    if (state.status === 'gameover') {
      state.status = 'playing'
      state.player.hp = Math.max(1, state.player.hp)
    }
    pushSound(state, 'boss_roar')
    addShake(state, 0.6, 8)
    // Clear remaining minions, lethal orbital strikes, toxic spore clouds & enemy shots cleanly
    for (const e of state.enemies) {
      if (e.x >= state.bossArenaLockX - 60) e.alive = false
    }
    state.projectiles = state.projectiles.filter((pr) => pr.fromPlayer)
    state.hazards = state.hazards.filter((h) => h.kind !== 'orbital_strike')
    state.explosions = state.explosions.filter((ex) => ex.kind !== 'spore')
  }
}

function moveTowardsAngle(
  current: number,
  target: number,
  maxDelta: number
): number {
  const diff = target - current
  if (Math.abs(diff) <= maxDelta) return target
  return current + Math.sign(diff) * maxDelta
}

function elevationToAim(elev: number): AimDirection {
  if (elev <= -1.15) return 'up'
  if (elev <= -0.32) return 'up-diag'
  if (elev >= 1.15) return 'down'
  if (elev >= 0.32) return 'down-diag'
  return 'forward'
}

function elevationToWorldAngle(facing: 1 | -1, elev: number): number {
  return facing === 1 ? elev : Math.PI - elev
}

export type PlayerMuzzleStance =
  'idle_shoot' | 'run_shoot' | 'crouch_shoot' | 'jump_shoot'

/**
 * Pixel-measured per-stance & per-aim barrel tip offsets `(dx, dy)` relative to
 * `(player.x + player.width / 2, player.y)`, with `dx` mirrored by `player.facing`.
 * Projected directly from sliced 64x64 cell barrel-tip pixels through `drawSize = 46`,
 * `scale = 46/64 = 0.71875`, and `SHEET_BASELINE_Y = 62` (`player.y + 26 = GROUND_Y`).
 */
export const PLAYER_BARREL_OFFSETS: Record<
  PlayerMuzzleStance,
  Record<AimDirection, { dx: number; dy: number }>
> = {
  idle_shoot: {
    forward: { dx: 22, dy: 0 },
    'up-diag': { dx: 20, dy: -15 },
    up: { dx: 9, dy: -25 },
    'down-diag': { dx: 12, dy: 9 },
    down: { dx: 5, dy: 11 },
  },
  run_shoot: {
    forward: { dx: 22, dy: -1 },
    'up-diag': { dx: 20, dy: -16 },
    up: { dx: 9, dy: -26 },
    'down-diag': { dx: 12, dy: 8 },
    down: { dx: 5, dy: 10 },
  },
  crouch_shoot: {
    forward: { dx: 18, dy: 4 },
    'up-diag': { dx: 16, dy: -10 },
    up: { dx: 8, dy: -20 },
    'down-diag': { dx: 12, dy: 14 },
    down: { dx: 5, dy: 16 },
  },
  jump_shoot: {
    forward: { dx: 17, dy: 0 },
    'up-diag': { dx: 18, dy: -15 },
    up: { dx: 9, dy: -25 },
    'down-diag': { dx: 14, dy: 14 },
    down: { dx: 15, dy: 18 },
  },
}

const WEAPON_BARREL_DELTA: Record<
  PlayerState['weapon'],
  { dx: number; dy: number }
> = {
  las: { dx: 0, dy: 0 },
  heavy: { dx: 1, dy: 3 },
  thermic: { dx: -2, dy: 1 },
  rocket: { dx: -4, dy: -3 },
  plasma: { dx: -5, dy: 1 },
}

export function getPlayerMuzzle(p: PlayerState): {
  shoulderX: number
  shoulderY: number
  muzzleX: number
  muzzleY: number
  dirX: number
  dirY: number
  worldAngle: number
} {
  const facing = p.facing
  const worldAngle = elevationToWorldAngle(facing, p.aimElevation)
  const dirX = Math.cos(worldAngle)
  const dirY = Math.sin(worldAngle)
  const stance: PlayerMuzzleStance = p.crouching
    ? 'crouch_shoot'
    : !p.grounded
      ? 'jump_shoot'
      : p.lowerState === 'run'
        ? 'run_shoot'
        : 'idle_shoot'

  const base = PLAYER_BARREL_OFFSETS[stance][p.aim]
  const wDelta = WEAPON_BARREL_DELTA[p.weapon]
  const isVerticalAim = p.aim === 'up' || p.aim === 'down'
  const dx = base.dx + (isVerticalAim ? 0 : wDelta.dx)
  const dy = base.dy + (p.aim === 'up' ? -wDelta.dx * 0.5 : wDelta.dy)

  const shoulderX = p.x + p.width / 2 + facing * (isVerticalAim ? 0 : 3)
  const shoulderY = p.y + (p.crouching ? 15 : 11) + wDelta.dy

  return {
    shoulderX,
    shoulderY,
    muzzleX: p.x + p.width / 2 + facing * dx,
    muzzleY: p.y + dy,
    dirX,
    dirY,
    worldAngle,
  }
}

export function getPlayerShellEject(p: PlayerState): { x: number; y: number } {
  const m = getPlayerMuzzle(p)
  return {
    x: m.shoulderX + p.facing * 2,
    y: m.shoulderY + 2,
  }
}

export function getTankMuzzle(tank: TankState): {
  x: number
  y: number
  angle: number
} {
  const angle = elevationToWorldAngle(tank.facing, tank.turretElevation)
  if (tank.kind === 'walker') {
    // Strider Mech upper vulcan weapon mount (drawSize=66, aligned with cockpit gun across flips)
    return {
      x: tank.x + tank.width / 2 + Math.cos(angle) * 20,
      y: tank.y - 5 + Math.sin(angle) * 14,
      angle,
    }
  }
  if (tank.kind === 'hover') {
    return {
      x: tank.x + tank.width / 2 + Math.cos(angle) * 20,
      y: tank.y + 16 + Math.sin(angle) * 14,
      angle,
    }
  }
  if (tank.kind === 'flame_tank' || tank.kind === 'chem_tank') {
    return {
      x: tank.x + tank.width / 2 + Math.cos(angle) * 18,
      y: tank.y + 6 + Math.sin(angle) * 12,
      angle,
    }
  }
  // Bastion Tankette roof vulcan turret (upper barrel tip aligned across all aim angles)
  return {
    x: tank.x + tank.width / 2 + Math.cos(angle) * 16,
    y: tank.y + 1 + Math.sin(angle) * 14,
    angle,
  }
}

export function getTankCannonMuzzle(tank: TankState): { x: number; y: number } {
  if (tank.kind === 'walker') {
    return { x: tank.x + tank.width / 2 + tank.facing * 12, y: tank.y - 12 }
  }
  if (tank.kind === 'hover') {
    return { x: tank.x + tank.width / 2 + tank.facing * 20, y: tank.y + 15 }
  }
  if (tank.kind === 'flame_tank' || tank.kind === 'chem_tank') {
    return { x: tank.x + tank.width / 2 + tank.facing * 20, y: tank.y + 7 }
  }
  return { x: tank.x + tank.width / 2 + tank.facing * 20, y: tank.y + 2 }
}

function firePlayerWeapon(state: GameState) {
  const p = state.player
  const facing = p.facing
  const { muzzleX, muzzleY, dirX, dirY, worldAngle } = getPlayerMuzzle(p)

  // Classic Metal Slug auto-bayonet when an enemy or tied comrade is right in front
  const meleeX = facing === 1 ? p.x + p.width - 2 : p.x - 24
  const meleeY = p.y + 2
  const meleeW = 26
  const meleeH = p.height - 2

  let meleeHit = false
  for (const comrade of state.comrades) {
    if (
      !comrade.freed &&
      rectsOverlap(meleeX, meleeY, meleeW, meleeH, comrade.x, comrade.y, 16, 24)
    ) {
      freeComrade(state, comrade)
      meleeHit = true
    }
  }
  for (const enemy of state.enemies) {
    if (
      enemy.alive &&
      rectsOverlap(
        meleeX,
        meleeY,
        meleeW,
        meleeH,
        enemy.x,
        enemy.y,
        enemy.width,
        enemy.height
      )
    ) {
      damageEnemy(state, enemy, 3)
      meleeHit = true
    }
  }
  if (meleeHit) {
    p.meleeTimer = 0.18
    p.fireCooldown = 0.2
    p.upperState = 'melee'
    p.upperAnimTime = 0
    triggerHitstop(state, 0.03)
    pushSound(state, 'melee')
    return
  }

  const speed = 340
  const vx = dirX * speed
  const vy = dirY * speed

  const weapon: WeaponType = p.weapon
  p.muzzleFlashTimer = 0.06
  p.upperState = 'shoot'
  p.upperAnimTime = 0
  p.recoilOffset =
    weapon === 'rocket' || weapon === 'plasma' || weapon === 'thermic'
      ? 4.2
      : weapon === 'heavy'
        ? 2.4
        : 1.2

  if (weapon === 'las') {
    p.fireCooldown = 0.17
    pushSound(state, 'las')
    state.projectiles.push({
      id: state.nextId++,
      fromPlayer: true,
      kind: 'las',
      x: muzzleX,
      y: muzzleY,
      vx: vx * 1.15,
      vy: vy * 1.15,
      damage: 1.5,
      radius: 3,
      gravity: 0,
      life: 1.1,
    })
  } else if (weapon === 'heavy') {
    p.fireCooldown = 0.08
    p.ammo -= 1
    pushSound(state, 'heavy')
    const spreadAngle = ((state.nextId % 5) - 2) * 0.035
    const shotAngle = worldAngle + spreadAngle
    state.projectiles.push({
      id: state.nextId++,
      fromPlayer: true,
      kind: 'heavy',
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(shotAngle) * speed,
      vy: Math.sin(shotAngle) * speed,
      damage: 1.6,
      radius: 3,
      gravity: 0,
      life: 1.0,
    })
    // Eject bouncing brass shell casing particle from actual weapon breech
    const shell = getPlayerShellEject(p)
    state.particles.push({
      x: shell.x,
      y: shell.y,
      vx: -facing * (42 + (state.nextId % 28)),
      vy: -88 - (state.nextId % 30),
      size: 2,
      color: '#facc15',
      life: 0.9,
      maxLife: 0.9,
      gravity: 420,
      bounce: true,
    })
  } else if (weapon === 'thermic') {
    p.fireCooldown = 0.34
    p.ammo -= 1
    pushSound(state, 'thermic')
    // Role differentiation: Thermal Scatter burns away M5 toxic death clouds AND vaporizes enemy projectiles in its cone!
    if (state.level === 5) {
      state.explosions = state.explosions.filter(
        (ex) =>
          ex.kind !== 'spore' || Math.hypot(ex.x - muzzleX, ex.y - muzzleY) > 76
      )
    }
    const survivedProj: GameState['projectiles'] = []
    for (const epr of state.projectiles) {
      if (!epr.fromPlayer) {
        const pdx = epr.x - muzzleX
        const pdy = epr.y - muzzleY
        const dist = Math.hypot(pdx, pdy)
        const dot = dist > 0 ? (pdx * dirX + pdy * dirY) / dist : 1
        if (dist <= 78 && dot >= 0.55) {
          spawnBurst(state, epr.x, epr.y, 3, ['#fb923c', '#fde047'], 20, 75)
          continue
        }
      }
      survivedProj.push(epr)
    }
    state.projectiles = survivedProj
    addShake(state, 0.08, 2.5)
    const angles = [-0.26, -0.13, 0, 0.13, 0.26]
    for (const offset of angles) {
      const a = worldAngle + offset
      state.projectiles.push({
        id: state.nextId++,
        fromPlayer: true,
        kind: 'thermic',
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * 320,
        vy: Math.sin(a) * 320,
        damage: 1.8,
        radius: 4,
        gravity: 0,
        life: 0.36,
      })
    }
  } else if (weapon === 'rocket') {
    p.fireCooldown = 0.38
    p.ammo -= 1
    pushSound(state, 'rocket')
    addShake(state, 0.1, 3)
    state.projectiles.push({
      id: state.nextId++,
      fromPlayer: true,
      kind: 'rocket',
      x: muzzleX,
      y: muzzleY,
      vx: vx * 0.88,
      vy: vy * 0.88,
      damage: 5,
      radius: 5,
      gravity: 0,
      life: 1.4,
      explosive: true,
    })
  } else if (weapon === 'plasma') {
    // Piercing anti-armor Plasma Rifle: punches straight through Apostate cover & lines of enemies!
    p.fireCooldown = 0.24
    p.ammo -= 1
    pushSound(state, 'thermic')
    addShake(state, 0.06, 2)
    state.projectiles.push({
      id: state.nextId++,
      fromPlayer: true,
      kind: 'plasma',
      x: muzzleX,
      y: muzzleY,
      vx: vx * 1.35,
      vy: vy * 1.35,
      damage: 4,
      radius: 5,
      gravity: 0,
      life: 1.2,
      piercing: true,
      hitIds: [],
    })
  }

  if (p.weapon !== 'las' && p.ammo <= 0) {
    const reserveAmmo = p.reserveAmmo ?? 0
    if (p.reserveWeapon && reserveAmmo > 0) {
      p.weapon = p.reserveWeapon
      p.ammo = reserveAmmo
      p.reserveWeapon = null
      p.reserveAmmo = 0
      pushSound(state, 'pickup')
      const swapLabels: Record<string, string> = {
        heavy: 'HEAVY AUTOCANNON!',
        thermic: 'THERMAL SCATTER!',
        rocket: 'SIEGE ROCKET!',
        plasma: 'PLASMA RIFLE!',
      }
      addFloatingText(
        state,
        p.x,
        p.y - 10,
        swapLabels[p.weapon] ?? 'RESERVE EQUIPPED!',
        '#fde047'
      )
    } else {
      p.weapon = 'las'
      p.ammo = Infinity
      addFloatingText(state, p.x, p.y - 10, 'PULSE CARBINE', '#fca5a5')
    }
  }
}

function throwGrenade(state: GameState) {
  const p = state.player
  if (p.grenades <= 0 || p.grenadeCooldown > 0) return
  p.grenades -= 1
  p.grenadeCooldown = 0.35
  p.upperState = 'grenade'
  p.upperAnimTime = 0
  pushSound(state, 'grenade')
  state.projectiles.push({
    id: state.nextId++,
    fromPlayer: true,
    kind: 'grenade',
    x: p.x + p.width / 2,
    y: p.y + 6,
    vx: p.facing * 175,
    vy: -225,
    damage: 6,
    radius: 4,
    gravity: 640,
    life: 1.8,
    explosive: true,
  })
}

function fireTankWeapons(
  state: GameState,
  tank: TankState,
  shoot: boolean,
  cannonPressed: boolean,
  aimDown = false
) {
  if (shoot && tank.fireCooldown <= 0) {
    tank.fireCooldown = 0.08
    pushSound(state, 'tank_fire')
    const { x: muzzleX, y: muzzleY, angle: baseAngle } = getTankMuzzle(tank)
    const spread = ((state.nextId % 3) - 1) * 0.03
    const shotAngle = baseAngle + spread
    const isFlame = tank.kind === 'flame_tank' || tank.kind === 'chem_tank'
    const isChem = tank.kind === 'chem_tank'
    state.projectiles.push({
      id: state.nextId++,
      fromPlayer: true,
      kind: isFlame ? 'thermic' : 'tank_bullet',
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(shotAngle) * (isFlame ? 300 : 380),
      vy: Math.sin(shotAngle) * (isFlame ? 300 : 380),
      // Chem-Purifier Tank trades raw DPS (22.0) for cleansing toxic clouds & acid pools!
      damage: isChem ? 1.76 : isFlame ? 2.4 : 1.7,
      radius: isFlame ? 5 : 3,
      gravity: 0,
      life: isFlame ? 0.55 : 1.1,
    })
    // Chem-Purifier flame erases nearby toxic death clouds!
    if (isChem) {
      state.explosions = state.explosions.filter(
        (ex) =>
          ex.kind !== 'spore' || Math.hypot(ex.x - muzzleX, ex.y - muzzleY) > 95
      )
    }
  }

  if (cannonPressed && tank.cannonCooldown <= 0 && tank.shells > 0) {
    tank.shells -= 1
    tank.cannonCooldown = 0.55
    tank.recoil = 5
    pushSound(state, 'tank_cannon')
    addShake(state, 0.16, 4.5)
    const { x: muzzleX, y: muzzleY } = getTankCannonMuzzle(tank)
    state.projectiles.push({
      id: state.nextId++,
      fromPlayer: true,
      kind: 'tank_shell',
      x: muzzleX,
      y: muzzleY,
      vx: tank.facing * 275,
      vy: aimDown ? 28 : -32,
      damage: 9,
      radius: 6,
      gravity: 240,
      life: 2.0,
      explosive: true,
    })
  }
}

function freeComrade(state: GameState, comrade: GameState['comrades'][number]) {
  if (comrade.freed) return
  comrade.freed = true
  comrade.saluteTimer = 0.75
  state.comradesRescued += 1
  addScore(state, 500)
  pushSound(state, 'rescue')
  addFloatingText(
    state,
    comrade.x - 10,
    comrade.y - 12,
    'RESCUED! +500',
    '#38bdf8'
  )
  spawnPickup(state, comrade.x + 8, comrade.y + 2, comrade.dropType)
}

function updateEnemies(state: GameState, dt: number) {
  const playerCenterX =
    state.player.inTankId !== null
      ? (getActiveTank(state)?.x ?? state.player.x) + 26
      : state.player.x + state.player.width / 2
  const playerCenterY =
    state.player.inTankId !== null
      ? (getActiveTank(state)?.y ?? state.player.y) + 17
      : state.player.y + state.player.height / 2

  for (const e of state.enemies) {
    if (!e.alive) {
      if ((e.deathTimer ?? 0) > 0) {
        e.deathTimer = Math.max(0, (e.deathTimer ?? 0) - dt)
      }
      continue
    }
    e.hitFlash = Math.max(0, e.hitFlash - dt)
    e.animTime += dt

    // Wake up when near camera
    if (!e.activated && e.x < state.cameraX + VIEW_W + 60) {
      e.activated = true
    }
    if (!e.activated) continue

    const dx = playerCenterX - (e.x + e.width / 2)
    e.facing = dx >= 0 ? 1 : -1

    if (e.type === 'skitterer') {
      // Mission 4 Blood Frenzy: wounded Foundry Reavers surge 35% faster + emit rage sparks & dust!
      const frenzy = state.level === 4 && e.hp < e.maxHp ? 1.35 : 1
      const speed =
        (state.level === 1 ? 94 : state.level === 4 ? 86 : 74) * frenzy
      e.vx = e.facing * speed
      if (frenzy > 1 && state.nextId++ % 5 === 0) {
        state.particles.push({
          x: e.x + e.width * 0.5,
          y: e.y + e.height - 2,
          vx: -Math.sign(e.vx) * 24,
          vy: -22 - (state.nextId % 14),
          size: 2,
          color: state.nextId % 2 === 0 ? '#ef4444' : '#fca5a5',
          life: 0.24,
          maxLife: 0.24,
          gravity: 40,
        })
      }
      e.aiTimer += dt
      const playerAbove = playerCenterY < e.y - 8
      if (e.grounded && playerAbove && Math.abs(dx) < 145 && e.aiTimer > 0.65) {
        // Actively jump up onto elevated platforms to chase the player
        e.vy = -305
        e.grounded = false
        e.aiTimer = 0
      } else if (e.grounded && e.aiTimer > 1.4 && Math.abs(dx) < 150) {
        e.vy = -215
        e.grounded = false
        e.aiTimer = 0
      }
      const prevBottom = e.y + e.height
      e.vy += GRAVITY * dt
      e.x += e.vx * dt
      e.y += e.vy * dt
      resolveVerticalPlatforms(e, prevBottom, state.platforms)
    } else if (e.type === 'spitter') {
      // Mission 2 Ash Zealot Gunners use tactical cover (ducking between bursts!)
      if (state.level === 2 && Math.abs(dx) < 340) {
        e.coverTimer = (e.coverTimer ?? 0) + dt
        e.inCover = e.coverTimer % 3.2 > 2.0
        // Step back slightly if player rushes too close on the same level
        if (
          !e.inCover &&
          Math.abs(dx) < 85 &&
          Math.abs(playerCenterY - (e.y + e.height / 2)) < 26
        ) {
          e.x -= e.facing * 26 * dt
        }
      } else {
        e.inCover = false
      }
      e.attackCooldown -= dt
      if (!e.inCover && e.attackCooldown <= 0 && Math.abs(dx) < 320) {
        // Ease early M6 (0-35%, x < 1700) ranged fire overlap: stagger cooldowns & cap 2 active enemy shots
        const m6Early = state.level === 6 && e.x < 1700
        const activeEnemyShots = m6Early
          ? state.projectiles.filter((pr) => !pr.fromPlayer).length
          : 0
        if (m6Early && activeEnemyShots >= 2) {
          e.attackCooldown = 0.45
        } else if (
          (state.level === 3 || state.level === 6) &&
          Math.abs(e.y + e.height - (state.player.y + state.player.height)) <
            20 &&
          (e.duckSweepTimer ?? 0) <= 0 &&
          state.nextId % 2 === 0
        ) {
          // Telegraphed head-height horizontal beam/bolt sweep (M3/M6) forcing intentional crouch-ducking!
          e.duckSweepTimer = 0.65
          e.duckSweepY = e.y + e.height - 22
          e.attackCooldown = 1.9 + (m6Early ? 0.3 : 0)
        } else {
          e.attackCooldown =
            (state.level === 3 ? 1.45 : state.level === 2 ? 1.55 : 1.9) +
            (m6Early ? 0.35 : 0)
          const muzzleX = e.x + e.width / 2 + e.facing * 15
          const muzzleY = e.y + 7
          const angle = Math.atan2(
            playerCenterY - muzzleY,
            playerCenterX - muzzleX
          )
          const isL3 = state.level === 3
          const isL2 = state.level === 2 || state.level === 4
          state.projectiles.push({
            id: state.nextId++,
            fromPlayer: false,
            kind: isL3 ? 'warp_bolt' : isL2 ? 'heretic_bolt' : 'acid',
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(angle) * (isL3 ? 225 : isL2 ? 215 : 165),
            vy: Math.sin(angle) * (isL3 ? 225 : isL2 ? 215 : 165),
            damage: 1,
            radius: 4,
            gravity: isL2 || isL3 ? 0 : 35,
            life: 2.6,
          })
        }
      }
      // Fire the telegraphed head-height horizontal bolt sweep once the 0.65s telegraph completes!
      if ((e.duckSweepTimer ?? 0) > 0) {
        e.duckSweepTimer = Math.max(0, (e.duckSweepTimer ?? 0) - dt)
        if (e.duckSweepTimer <= 0) {
          const sweepY = e.duckSweepY ?? e.y + e.height - 22
          const muzzleX = e.x + e.width / 2 + e.facing * 16
          state.projectiles.push({
            id: state.nextId++,
            fromPlayer: false,
            kind: 'warp_bolt',
            x: muzzleX,
            y: sweepY,
            vx: e.facing * 285,
            vy: 0,
            damage: 1,
            radius: 3,
            gravity: 0,
            life: 2.0,
          })
        }
      }
    } else if (e.type === 'brute') {
      if ((e.staggerTimer ?? 0) > 0) {
        e.staggerTimer = Math.max(0, (e.staggerTimer ?? 0) - dt)
        e.vx = 0
        continue
      }
      e.aiTimer += dt
      if (state.level === 3 && Math.abs(dx) < 300) {
        // Exalted Warp Sorcerer teleport-blinks every ~3.4s with cyan-magenta sparks!
        e.coverTimer = (e.coverTimer ?? 0) + dt
        if (e.coverTimer > 3.4) {
          e.coverTimer = 0
          spawnExplosion(state, e.x + e.width / 2, e.y + 18, 42, 'teleport')
          const blinkOffset = dx > 0 ? 70 : -70
          e.x = clamp(
            e.x + blinkOffset,
            state.cameraX + 24,
            state.levelWidth - 60
          )
          spawnExplosion(state, e.x + e.width / 2, e.y + 18, 42, 'teleport')
        }
        e.inCover = false
      } else if (state.level === 2 && Math.abs(dx) < 300) {
        // Traitor Legionnaires brace in tactical cover periodically while advancing
        e.coverTimer = (e.coverTimer ?? 0) + dt
        e.inCover = e.coverTimer % 3.8 > 2.8
      } else {
        e.inCover = false
      }
      const charging = !e.inCover && Math.abs(dx) < 190 && e.aiTimer > 1.2
      e.vx = e.inCover
        ? 0
        : e.facing *
          (charging
            ? state.level === 3
              ? 56
              : state.level === 2
                ? 64
                : 88
            : 42)
      if ((state.level === 2 || state.level === 3) && !e.inCover) {
        // Traitor Legionnaire / Exalted Warp Sorcerer fires ranged bolts while advancing!
        e.attackCooldown -= dt
        if (e.attackCooldown <= 0 && Math.abs(dx) < 300) {
          e.attackCooldown = state.level === 3 ? 1.5 : 1.65
          const muzzleX = e.x + e.width / 2 + e.facing * 18
          const muzzleY = e.y + 13
          const angle = Math.atan2(
            playerCenterY - muzzleY,
            playerCenterX - muzzleX
          )
          state.projectiles.push({
            id: state.nextId++,
            fromPlayer: false,
            kind: state.level === 3 ? 'warp_bolt' : 'heretic_bolt',
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(angle) * 235,
            vy: Math.sin(angle) * 235,
            damage: 1,
            radius: 4,
            gravity: 0,
            life: 2.2,
          })
        }
      }
      const prevBottom = e.y + e.height
      if (
        e.grounded &&
        playerCenterY < e.y - 12 &&
        Math.abs(dx) < 135 &&
        e.aiTimer > 1.5
      ) {
        e.vy = -280
        e.grounded = false
        e.aiTimer = 0
      }
      e.vy += GRAVITY * dt
      e.x += e.vx * dt
      e.y += e.vy * dt
      resolveVerticalPlatforms(e, prevBottom, state.platforms)
    } else if (e.type === 'pod') {
      e.attackCooldown -= dt
      if (e.attackCooldown <= 0 && Math.abs(dx) < 300) {
        e.attackCooldown = 3.8
        const activeSkitterers = state.enemies.filter(
          (other) =>
            other.alive && other.type === 'skitterer' && other.activated
        ).length
        if (activeSkitterers < 7) {
          state.enemies.push({
            id: state.nextId++,
            type: 'skitterer',
            x: e.x + 2,
            y: e.y + 6,
            vx: -50,
            vy: -160,
            width: 22,
            height: 18,
            hp: 2,
            maxHp: 2,
            facing: -1,
            grounded: false,
            activated: true,
            aiTimer: 0,
            attackCooldown: 1,
            hitFlash: 0,
            animTime: 0,
            alive: true,
          })
          spawnBurst(
            state,
            e.x + 13,
            e.y + 8,
            6,
            ['#84cc16', '#a855f7'],
            30,
            80
          )
        }
      }
    }

    // Contact damage with player / tank (+ Metal Slug Tankette tread crush & bumper pushback!)
    const activeTank = getActiveTank(state)
    const hurtbox = getPlayerHurtbox(state)
    if (
      rectsOverlap(
        e.x + 2,
        e.y + 2,
        e.width - 4,
        e.height - 2,
        hurtbox.x,
        hurtbox.y,
        hurtbox.width,
        hurtbox.height
      )
    ) {
      if (activeTank) {
        const pushRight =
          e.x + e.width / 2 >= activeTank.x + activeTank.width / 2
        const canCrush =
          Math.abs(activeTank.vx) > 20 &&
          (e.type === 'skitterer' ||
            (activeTank.kind === 'flame_tank' && e.type === 'spitter'))
        if (canCrush) {
          damageEnemy(state, e, activeTank.kind === 'flame_tank' ? 5 : 3)
          addShake(state, 0.08, 2.5)
        } else {
          damagePlayer(state, 1)
        }
        if (e.alive && e.type !== 'pod') {
          e.x = pushRight
            ? activeTank.x + activeTank.width + 2
            : activeTank.x - e.width - 2
          e.vy = -125
          e.grounded = false
        }
      } else {
        damagePlayer(state, 1)
      }
    }
  }
}

function updateBoss(state: GameState, dt: number) {
  const boss = state.boss
  if (!boss.active || boss.defeated) return

  boss.hitFlash = Math.max(0, boss.hitFlash - dt)
  boss.animTime += dt

  if (boss.state === 'dying') {
    boss.deathTimer -= dt
    if (
      Math.floor(boss.deathTimer * 10) !==
      Math.floor((boss.deathTimer + dt) * 10)
    ) {
      const rx = boss.x + ((state.nextId++ * 23) % boss.width)
      const ry = boss.y + ((state.nextId++ * 31) % boss.height)
      pushSound(state, 'explosion')
      addShake(state, 0.14, 5)
      spawnExplosion(state, rx, ry, 46, 'fireball')
      spawnBurst(
        state,
        rx,
        ry,
        12,
        ['#f97316', '#facc15', '#a855f7', '#84cc16'],
        50,
        175
      )
    }
    if (boss.deathTimer <= 0) {
      boss.defeated = true
      // Classic Metal Slug POW Streak Bonus (if zero deaths!) + Vehicle Preservation Bonus
      state.powStreakBonus = 0
      state.vehiclePreservedBonus = 0
      if (state.deaths === 0 && state.comradesRescued > 0) {
        state.powStreakBonus = addScore(state, state.comradesRescued * 1000)
      }
      if (
        state.tanks.some(
          (t) => !t.destroyed && (t.occupied || t.hp === t.maxHp)
        )
      ) {
        state.vehiclePreservedBonus = addScore(state, 2000)
      }
      if (state.bossRush && state.level < 6) {
        // Boss Rush: seamlessly advance to next boss with +2 HP & ammo refill!
        const nextLvl = (state.level + 1) as LevelId
        const nextRush = createBossRushState(nextLvl, state.mutators)
        nextRush.score = state.score + 2500
        nextRush.kills = state.kills
        nextRush.elapsedTime = state.elapsedTime
        nextRush.damageTaken = state.damageTaken
        nextRush.deaths = state.deaths
        nextRush.player.hp = Math.min(
          nextRush.player.maxHp,
          state.player.hp + (state.mutators?.ironman1Hp ? 0 : 2)
        )
        Object.assign(state, nextRush)
        pushSound(state, 'checkpoint')
        return
      }
      if (state.bossRush) {
        state.status = 'victory'
        pushSound(state, 'victory')
      } else {
        startMissionOutro(state)
      }
    }
    return
  }

  const targetBox = getActiveTank(state) ?? state.player
  const targetCx = targetBox.x + targetBox.width / 2
  const bossCx = boss.x + boss.width / 2
  const arenaMinX = state.bossArenaLockX + 10
  const arenaMaxX = state.bossArenaLockX + VIEW_W - boss.width - 10

  boss.stateTimer -= dt

  // M3 Boss Phase 2 (< 50% HP): falling ceiling sparks & light structural micro-shakes (1.5px)
  if (state.level === 3 && boss.phase === 2) {
    if (state.nextId++ % 14 === 0) {
      state.particles.push({
        x: state.bossArenaLockX + ((state.nextId * 47) % VIEW_W),
        y: 32,
        vx: ((state.nextId % 5) - 2) * 10,
        vy: 110 + (state.nextId % 50),
        size: 2,
        color: state.nextId % 2 === 0 ? '#fde047' : '#f97316',
        life: 0.55,
        maxLife: 0.55,
        gravity: 190,
      })
    }
    if (
      Math.floor(state.elapsedTime * 10) % 24 === 0 &&
      state.shakeTimer <= 0
    ) {
      addShake(state, 0.14, 1.5)
    }
  }

  if (boss.state === 'intro') {
    if (boss.stateTimer <= 0) {
      boss.state = 'idle'
      boss.stateTimer = 0.8
    }
  } else if (boss.state === 'idle') {
    // Mission 5 Blight Colossus spawns 2 skitterers at 75% and 40% HP!
    if (state.level === 5) {
      if (!boss.summonTriggered75 && boss.hp <= boss.maxHp * 0.75) {
        boss.summonTriggered75 = true
        for (const ox of [
          state.bossArenaLockX + 40,
          state.bossArenaLockX + VIEW_W - 70,
        ]) {
          state.enemies.push({
            id: state.nextId++,
            type: 'skitterer',
            x: ox,
            y: GROUND_Y - 24,
            vx: 0,
            vy: 0,
            width: 22,
            height: 24,
            hp: 4,
            maxHp: 4,
            facing: -1,
            grounded: true,
            activated: true,
            aiTimer: 0.2,
            attackCooldown: 0.8,
            hitFlash: 0,
            animTime: 0,
            alive: true,
          })
        }
      } else if (!boss.summonTriggered40 && boss.hp <= boss.maxHp * 0.4) {
        boss.summonTriggered40 = true
        for (const ox of [
          state.bossArenaLockX + 50,
          state.bossArenaLockX + VIEW_W - 80,
        ]) {
          state.enemies.push({
            id: state.nextId++,
            type: 'skitterer',
            x: ox,
            y: GROUND_Y - 24,
            vx: 0,
            vy: 0,
            width: 22,
            height: 24,
            hp: 4,
            maxHp: 4,
            facing: -1,
            grounded: true,
            activated: true,
            aiTimer: 0.2,
            attackCooldown: 0.8,
            hitFlash: 0,
            animTime: 0,
            alive: true,
          })
        }
      }
    }
    // Mission 6 Arch-Warlord drops a Pod onto the center y=122 rampart in Phase 2!
    if (state.level === 6 && boss.phase === 2 && !boss.summonTriggeredP2) {
      boss.summonTriggeredP2 = true
      state.enemies.push(
        makeL5Enemy(state.nextId++, 'pod', 4045, 122, 'default')
      )
      state.enemies[state.enemies.length - 1].activated = true
    }

    // Mission 3 Arch-Augur hovers aloft (y=75..125) and teleport-blinks instead of walking on the floor!
    if (state.level === 3) {
      boss.facing = targetCx < bossCx ? -1 : 1
      boss.y = 92 + Math.sin(state.elapsedTime * 3.2) * 18
      if (boss.stateTimer <= 0) {
        const roll = state.nextId++ % 2
        if (roll === 0) {
          boss.state = 'acid_barrage'
          boss.stateTimer = boss.phase === 2 ? 1.15 : 1.35
        } else {
          // Teleport-blink to left / center / right aerial perch with arcane sigil!
          spawnExplosion(state, bossCx, boss.y + 38, 56, 'teleport')
          const slots = [
            state.bossArenaLockX + 36,
            state.bossArenaLockX + 204,
            state.bossArenaLockX + VIEW_W - boss.width - 36,
          ]
          boss.x = slots[state.nextId++ % slots.length]
          spawnExplosion(
            state,
            boss.x + boss.width / 2,
            boss.y + 38,
            56,
            'teleport'
          )
          boss.state = 'acid_barrage'
          boss.stateTimer = 0.95
        }
      }
    } else {
      boss.facing = targetCx < bossCx ? -1 : 1
      boss.vx = boss.facing * (boss.phase === 2 ? 38 : 24)
      boss.x = clamp(boss.x + boss.vx * dt, arenaMinX, arenaMaxX)

      if (boss.stateTimer <= 0) {
        const roll = state.nextId++ % 3
        if (roll === 0) {
          boss.state = 'acid_barrage'
          boss.stateTimer = boss.phase === 2 ? 1.1 : 1.35
        } else if (roll === 1 && state.level !== 5) {
          boss.state = 'charge_windup'
          boss.stateTimer = boss.phase === 2 ? 0.55 : 0.75
          boss.vx = 0
          pushSound(state, 'boss_roar')
        } else if (state.level === 2) {
          // M2 Iron Abomination: horizontal vulcan sweep at y=172 & y=224 (forces climbing to y=132!)
          boss.state = 'acid_barrage'
          boss.stateTimer = 1.25
        } else {
          boss.state = 'leap_slam'
          boss.stateTimer = 1.25
          boss.vy = -335
          // M4 Brass Colossus leaps directly toward the player's current outer ledge!
          const toPlayer = clamp((targetCx - bossCx) * 1.1, -180, 180)
          boss.vx =
            state.level === 4
              ? toPlayer
              : boss.facing * (boss.phase === 2 ? 150 : 115)
        }
      }
    }
  } else if (boss.state === 'acid_barrage') {
    boss.vx = 0
    boss.facing = targetCx < bossCx ? -1 : 1
    const fireInterval = boss.phase === 2 ? 0.28 : 0.4
    if (
      Math.floor(boss.stateTimer / fireInterval) !==
      Math.floor((boss.stateTimer + dt) / fireInterval)
    ) {
      if (state.level === 6) {
        // M6 Arch-Warlord: targeted warp-lightning strike on the player's current X!
        state.hazards.push({
          id: state.nextId++,
          kind: 'orbital_strike',
          x: clamp(
            targetCx - 24,
            state.bossArenaLockX + 12,
            state.bossArenaLockX + VIEW_W - 60
          ),
          y: GROUND_Y - 72,
          w: 48,
          h: 72,
          cyclePeriod: 9.0,
          telegraphDuration: 1.0,
          activeDuration: 0.55,
          phaseOffset: 7.45,
          phase: 'telegraph',
        })
        if (state.hazards.length > 8) {
          state.hazards = state.hazards.filter(
            (h) => h.kind !== 'orbital_strike' || h.phase !== 'idle'
          )
        }
      } else if (state.level === 4) {
        // M4 Brass Siege-Colossus: ground-skimming flame-plow crescent sweep along y=210!
        state.projectiles.push({
          id: state.nextId++,
          fromPlayer: false,
          kind: 'boss_mortar',
          x: bossCx + boss.facing * 32,
          y: GROUND_Y - 14,
          vx: boss.facing * 230,
          vy: 0,
          damage: 1,
          radius: 7,
          gravity: 0,
          life: 2.2,
        })
      } else if (state.level === 2) {
        // M2 Iron Abomination: dual-height vulcan fan at y=168 & y=210 (forces climbing to y=132!)
        for (const fy of [168, 210]) {
          state.projectiles.push({
            id: state.nextId++,
            fromPlayer: false,
            kind: 'heretic_bolt',
            x: bossCx + boss.facing * 34,
            y: fy,
            vx: boss.facing * 220,
            vy: 0,
            damage: 1,
            radius: 4,
            gravity: 0,
            life: 2.2,
          })
        }
      } else {
        const muzzleX = bossCx + boss.facing * 30
        const muzzleY = boss.y + 18
        const aimX = targetCx - muzzleX
        const aimY = targetBox.y + 10 - muzzleY
        const base = Math.atan2(aimY, aimX)
        const spread = boss.phase === 2 ? [-0.22, 0, 0.22] : [-0.14, 0.14]
        for (const s of spread) {
          state.projectiles.push({
            id: state.nextId++,
            fromPlayer: false,
            kind: state.level === 3 ? 'warp_bolt' : 'boss_mortar',
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(base + s) * (state.level === 3 ? 215 : 185),
            vy:
              Math.sin(base + s) * (state.level === 3 ? 215 : 185) -
              (state.level === 3 ? 0 : 30),
            damage: 1,
            radius: 5,
            gravity: state.level === 3 ? 0 : 110,
            life: 2.8,
          })
        }
      }
    }
    if (boss.stateTimer <= 0) {
      boss.state = 'idle'
      boss.stateTimer = boss.phase === 2 ? 0.75 : 1.05
    }
  } else if (boss.state === 'charge_windup') {
    boss.facing = targetCx < bossCx ? -1 : 1
    if (boss.stateTimer <= 0) {
      boss.state = 'charging'
      boss.stateTimer = 0.95
      boss.vx = boss.facing * (boss.phase === 2 ? 235 : 185)
    }
  } else if (boss.state === 'charging') {
    boss.x += boss.vx * dt
    if (boss.x <= arenaMinX || boss.x >= arenaMaxX) {
      boss.x = clamp(boss.x, arenaMinX, arenaMaxX)
      boss.vx = 0
      addShake(state, 0.22, 5)
      boss.state = 'idle'
      boss.stateTimer = 0.9
    } else if (boss.stateTimer <= 0) {
      boss.vx = 0
      boss.state = 'idle'
      boss.stateTimer = 0.85
    }
  } else if (boss.state === 'leap_slam') {
    boss.vy += GRAVITY * dt
    boss.x = clamp(boss.x + boss.vx * dt, arenaMinX, arenaMaxX)
    boss.y += boss.vy * dt
    if (boss.y + boss.height >= GROUND_Y) {
      boss.y = GROUND_Y - boss.height
      boss.vy = 0
      boss.vx = 0
      addShake(state, 0.28, 6)
      pushSound(state, 'explosion')
      // Ground shockwave acid sparks left & right
      for (const dir of [-1, 1] as const) {
        state.projectiles.push({
          id: state.nextId++,
          fromPlayer: false,
          kind: 'acid',
          x: bossCx + dir * 24,
          y: GROUND_Y - 8,
          vx: dir * 170,
          vy: -35,
          damage: 1,
          radius: 5,
          gravity: 90,
          life: 1.5,
        })
      }
      boss.state = 'idle'
      boss.stateTimer = 1.0
    }
  }

  // Contact damage
  const bossHurtbox = getPlayerHurtbox(state)
  if (
    rectsOverlap(
      boss.x + 8,
      boss.y + 8,
      boss.width - 16,
      boss.height - 10,
      bossHurtbox.x,
      bossHurtbox.y,
      bossHurtbox.width,
      bossHurtbox.height
    )
  ) {
    damagePlayer(state, 1)
  }
}

function updateProjectiles(state: GameState, dt: number) {
  const remaining: GameState['projectiles'] = []

  for (const pr of state.projectiles) {
    pr.life -= dt
    if (pr.life <= 0) continue

    const speedScale = !pr.fromPlayer && state.mutators?.arcade1cc ? 1.2 : 1
    pr.vy += pr.gravity * dt * speedScale
    pr.x += pr.vx * dt * speedScale
    pr.y += pr.vy * dt * speedScale

    // Cull off-screen projectiles promptly so peak M4/M6 battles never accumulate stale shots
    if (
      pr.x < state.cameraX - 80 ||
      pr.x > state.cameraX + VIEW_W + 80 ||
      pr.y < -48 ||
      pr.y > GROUND_Y + 96
    ) {
      continue
    }

    let hit = false

    // Ground impact
    if (pr.y >= GROUND_Y - 2) {
      hit = true
    }

    // Off-screen cull
    if (
      pr.x < state.cameraX - 60 ||
      pr.x > state.cameraX + VIEW_W + 60 ||
      pr.y < -40
    ) {
      continue
    }

    if (!hit && pr.fromPlayer) {
      // Generous visual-sprite hurtbox padding so bullets that visibly hit a
      // comrade, crate, enemy head, or boss crown always register cleanly.
      const prPad = Math.max(4, pr.radius)

      // Comrades can be freed by shooting their ropes
      for (const comrade of state.comrades) {
        if (
          !comrade.freed &&
          rectsOverlap(
            pr.x - prPad,
            pr.y - prPad,
            prPad * 2,
            prPad * 2,
            comrade.x - 4,
            comrade.y - 10,
            24,
            34
          )
        ) {
          freeComrade(state, comrade)
          hit = true
          break
        }
      }

      // Destructible Barricades / Bunkers / Explosive Barrels
      if (!hit) {
        for (const bar of state.barricades) {
          const barHitKey = -bar.id
          if (
            !bar.destroyed &&
            !(pr.piercing && pr.hitIds?.includes(barHitKey)) &&
            rectsOverlap(
              pr.x - prPad,
              pr.y - prPad,
              prPad * 2,
              prPad * 2,
              bar.x,
              bar.y,
              bar.w,
              bar.h
            )
          ) {
            if (!pr.explosive) damageBarricade(state, bar, pr.damage)
            // PLASMA pierces thin cover/sandbags instead of stopping!
            if (pr.piercing && bar.kind !== 'bunker') {
              pr.hitIds?.push(barHitKey)
            } else {
              hit = true
              break
            }
          }
        }
      }

      // Crates
      if (!hit) {
        for (const crate of state.crates) {
          if (
            !crate.broken &&
            rectsOverlap(
              pr.x - prPad,
              pr.y - prPad,
              prPad * 2,
              prPad * 2,
              crate.x - 3,
              crate.y - 4,
              crate.w + 6,
              crate.h + 4
            )
          ) {
            damageCrate(state, crate, pr.damage)
            hit = true
            break
          }
        }
      }

      // Enemies (match visible sprite head & torso height above the physics box)
      if (!hit) {
        for (const enemy of state.enemies) {
          if (
            enemy.alive &&
            !(pr.piercing && pr.hitIds?.includes(enemy.id)) &&
            rectsOverlap(
              pr.x - prPad,
              pr.y - prPad,
              prPad * 2,
              prPad * 2,
              enemy.x - 4,
              enemy.y - 8,
              enemy.width + 8,
              enemy.height + 8
            )
          ) {
            // Frontal-shielded troopers (M2/M6) deflect straight horizontal non-piercing bullets from the front!
            const hittingFront =
              (pr.vx > 0 && enemy.facing === -1) ||
              (pr.vx < 0 && enemy.facing === 1)
            const isFlatHorizontal = Math.abs(pr.vy) < 40
            if (
              enemy.shielded &&
              hittingFront &&
              isFlatHorizontal &&
              !pr.piercing &&
              !pr.explosive
            ) {
              enemy.hitFlash = 0.16
              pushSound(state, 'hit')
              spawnBurst(
                state,
                pr.x,
                pr.y,
                4,
                ['#38bdf8', '#ffffff', '#e2e8f0'],
                45,
                125
              )
              if (state.nextId++ % 3 === 0) {
                addFloatingText(
                  state,
                  enemy.x,
                  enemy.y - 8,
                  'DEFLECT!',
                  '#38bdf8'
                )
              }
              hit = true
              break
            }
            if (!pr.explosive) {
              damageEnemy(state, enemy, pr.damage, Boolean(pr.piercing))
            }
            if (pr.piercing) {
              pr.hitIds?.push(enemy.id)
            } else {
              hit = true
              break
            }
          }
        }
      }

      // Boss (include upper horned crown / dreadnought shoulders)
      const boss = state.boss
      if (
        !hit &&
        boss.active &&
        !boss.defeated &&
        boss.state !== 'dying' &&
        rectsOverlap(
          pr.x - prPad,
          pr.y - prPad,
          prPad * 2,
          prPad * 2,
          boss.x + 2,
          boss.y - 10,
          boss.width - 4,
          boss.height + 10
        )
      ) {
        if (!pr.explosive) {
          // Bosses resist 50% of vehicle primary fire so cannons & on-foot heavy weapons matter!
          const isVehiclePrimary =
            pr.kind === 'tank_bullet' ||
            (pr.kind === 'thermic' && state.player.inTankId !== null)
          damageBoss(state, isVehiclePrimary ? pr.damage * 0.5 : pr.damage)
        }
        hit = true
      }
    } else if (!hit && !pr.fromPlayer) {
      // Enemy projectiles can also hit Allied Bastion Troopers / Officers / Support APCs!
      for (const ally of state.allies) {
        if (
          ally.alive &&
          rectsOverlap(
            pr.x - pr.radius,
            pr.y - pr.radius,
            pr.radius * 2,
            pr.radius * 2,
            ally.x,
            ally.y,
            ally.width,
            ally.height
          )
        ) {
          ally.hp -= pr.damage
          ally.hitFlash = 0.12
          if (ally.hp <= 0) {
            ally.alive = false
            ally.deathTimer = 1.6
            pushSound(state, ally.kind === 'apc' ? 'explosion' : 'enemy_die')
            spawnPickup(state, ally.x + 6, ally.y + 4, ally.dropType)
            addFloatingText(
              state,
              ally.x - 10,
              ally.y - 8,
              ally.kind === 'apc' ? 'APC LOST!' : 'ALLY DOWN!',
              '#fca5a5'
            )
          }
          hit = true
          break
        }
      }
      if (!hit) {
        const hurtbox = getPlayerHurtbox(state)
        if (
          rectsOverlap(
            pr.x - pr.radius,
            pr.y - pr.radius,
            pr.radius * 2,
            pr.radius * 2,
            hurtbox.x,
            hurtbox.y,
            hurtbox.width,
            hurtbox.height
          )
        ) {
          damagePlayer(state, pr.damage)
          hit = true
        }
      }
    }

    if (hit) {
      if (pr.explosive) {
        const radius = pr.kind === 'tank_shell' ? 56 : 44
        pushSound(state, 'explosion')
        addShake(state, 0.16, pr.kind === 'tank_shell' ? 5 : 3.5)
        triggerHitstop(state, pr.kind === 'tank_shell' ? 0.04 : 0.025)
        spawnExplosion(
          state,
          pr.x,
          pr.y,
          pr.kind === 'tank_shell' ? 56 : 44,
          'fireball'
        )
        spawnBurst(
          state,
          pr.x,
          pr.y,
          16,
          ['#f97316', '#facc15', '#ef4444', '#d1d5db'],
          45,
          160,
          200,
          2,
          5
        )
        dealSplashDamage(
          state,
          pr.x,
          pr.y,
          radius,
          pr.damage,
          pr.kind === 'rocket'
        )
      } else {
        spawnBurst(
          state,
          pr.x,
          pr.y,
          4,
          pr.fromPlayer ? ['#fde047', '#fb923c'] : ['#84cc16', '#bef264'],
          25,
          75
        )
      }
      continue
    }

    remaining.push(pr)
  }

  state.projectiles = remaining
}

function spawnAllyUnit(state: GameState, kind: AllyKind, x: number) {
  const isApc = kind === 'apc'
  const isOfficer = kind === 'officer'
  const w = isApc ? 54 : 22
  const h = isApc ? 36 : 30
  const hp = isApc ? 28 : isOfficer ? 14 : 9
  state.allies.push({
    id: state.nextId++,
    kind,
    x,
    y: GROUND_Y - h,
    vx: 0,
    vy: 0,
    width: w,
    height: h,
    hp,
    maxHp: hp,
    facing: 1,
    grounded: true,
    fireCooldown: 0.4,
    hitFlash: 0,
    animTime: 0,
    alive: true,
    deathTimer: 0,
    dropType: isApc ? 'medkit' : isOfficer ? 'medkit' : 'ammo',
  })
}

function updateBarricadesAndHazards(state: GameState, dt: number) {
  const activeTank = getActiveTank(state)
  const p = state.player

  // 1. Barricades: hitFlash decay, boss smashing through them, solid horizontal block for ground units
  for (const bar of state.barricades) {
    if (bar.destroyed) continue
    bar.hitFlash = Math.max(0, bar.hitFlash - dt)

    if (
      state.boss.active &&
      !state.boss.defeated &&
      rectsOverlap(
        state.boss.x,
        state.boss.y,
        state.boss.width,
        state.boss.height,
        bar.x,
        bar.y,
        bar.w,
        bar.h
      )
    ) {
      damageBarricade(state, bar, 999)
      continue
    }

    const mover = activeTank ?? p
    if (
      mover.y + mover.height > bar.y + 6 &&
      mover.y < bar.y + bar.h &&
      mover.x + mover.width > bar.x &&
      mover.x < bar.x + bar.w
    ) {
      if (mover.x + mover.width / 2 < bar.x + bar.w / 2) {
        mover.x = bar.x - mover.width
      } else {
        mover.x = bar.x + bar.w
      }
    }
  }

  // 2. Telegraphed Floor Hazards (lava_vent, acid_pool, plasma_deck, orbital_strike)
  const targetBox = activeTank ?? p
  const onFoot = !activeTank
  for (const hz of state.hazards) {
    if (hz.bossPhase2Only) {
      if (!state.boss.active || state.boss.phase < 2 || state.boss.defeated) {
        hz.phase = 'idle'
        continue
      }
    }
    const cycleT = (state.elapsedTime + hz.phaseOffset) % hz.cyclePeriod
    const idleDur = Math.max(
      0.4,
      hz.cyclePeriod - hz.telegraphDuration - hz.activeDuration
    )
    if (cycleT < idleDur) {
      hz.phase = 'idle'
    } else if (cycleT < idleDur + hz.telegraphDuration) {
      hz.phase = 'telegraph'
    } else {
      hz.phase = 'active'
    }

    if (
      hz.phase === 'active' &&
      (onFoot ||
        hz.kind === 'orbital_strike' ||
        hz.kind === 'lava_vent' ||
        hz.kind === 'plasma_deck') &&
      rectsOverlap(
        targetBox.x + 2,
        targetBox.y + 4,
        targetBox.width - 4,
        targetBox.height - 4,
        hz.x,
        hz.y,
        hz.w,
        hz.h
      )
    ) {
      damagePlayer(state, 1)
    }
  }

  // 3. Mission 5 Damaging Toxic Death Clouds (0.45s arming grace period before dealing 1 dmg!)
  if (onFoot) {
    for (const ex of state.explosions) {
      if (
        ex.kind === 'spore' &&
        ex.age >= 0.45 &&
        rectsOverlap(
          p.x + 2,
          p.y + 4,
          p.width - 4,
          p.height - 4,
          ex.x - ex.size * 0.35,
          ex.y - ex.size * 0.35,
          ex.size * 0.7,
          ex.size * 0.7
        )
      ) {
        damagePlayer(state, 1)
        break
      }
    }
  }
}

function updateAmbushes(state: GameState, anchorX: number) {
  state.activeAmbushLockX = null
  for (const amb of state.ambushes) {
    if (amb.cleared) continue

    if (
      !amb.active &&
      anchorX >= amb.triggerX &&
      anchorX <= amb.lockX + VIEW_W
    ) {
      amb.active = true
      amb.currentWave = 0
      triggerAmbushWave(state, amb, 0)
    }

    if (amb.active) {
      state.activeAmbushLockX = amb.lockX
      // M1 Breach Ambush: as soon as 1 of the 2 pods dies, spawn Wave 2 (1 brute + 2 skitterers)
      // from the opposite flank so a parked Tankette must reposition & sweep angles!
      if (
        amb.id === 'm1_breach' &&
        amb.currentWave === 0 &&
        amb.waves.length > 1
      ) {
        const alivePods = state.enemies.filter(
          (e) =>
            e.alive &&
            e.type === 'pod' &&
            e.x >= amb.lockX - 60 &&
            e.x <= amb.lockX + VIEW_W + 60
        )
        if (alivePods.length === 1) {
          amb.currentWave = 1
          const midX = amb.lockX + VIEW_W / 2
          // Spawn reinforcements on the side of the surviving pod (opposite the pod that just died!)
          const rightFlank = alivePods[0].x >= midX
          const baseSpawnX = rightFlank
            ? amb.lockX + VIEW_W - 44
            : amb.lockX + 36
          const dir = rightFlank ? -1 : 1
          amb.waves[1] = {
            banner: 'FLANK REINFORCEMENTS — BRUTE INBOUND!',
            spawns: [
              { type: 'brute', x: baseSpawnX, y: GROUND_Y },
              { type: 'skitterer', x: baseSpawnX + dir * 28, y: GROUND_Y },
              { type: 'skitterer', x: baseSpawnX + dir * 56, y: GROUND_Y },
            ],
          }
          triggerAmbushWave(state, amb, 1)
        }
      }
      const aliveInZone =
        state.pendingSpawns.length > 0 ||
        state.enemies.some(
          (e) =>
            e.alive && e.x >= amb.lockX - 60 && e.x <= amb.lockX + VIEW_W + 60
        )
      if (!aliveInZone) {
        const nextWave = amb.currentWave + 1
        if (nextWave < amb.waves.length) {
          amb.currentWave = nextWave
          triggerAmbushWave(state, amb, nextWave)
        } else {
          amb.active = false
          amb.cleared = true
          state.activeAmbushLockX = null
          state.bannerText = 'SECTOR CLEAR — MOVE OUT!'
          state.bannerTimer = 2.0
          pushSound(state, 'checkpoint')
          state.hazards = state.hazards.filter(
            (h) => h.kind !== 'orbital_strike'
          )
          // Low-HP recovery drop after M2 Forge Lockdown so on-foot survivors aren't walled
          if (state.level === 2 && state.player.hp <= 2) {
            const dropX = clamp(
              state.player.x + 28,
              amb.lockX + 48,
              amb.lockX + VIEW_W - 48
            )
            spawnPickup(state, dropX, GROUND_Y - 22, 'medkit')
            addFloatingText(
              state,
              dropX - 16,
              GROUND_Y - 34,
              'MEDKIT DROP!',
              '#4ade80'
            )
          }
        }
      }
      break
    }
  }
}

function triggerAmbushWave(
  state: GameState,
  amb: GameState['ambushes'][number],
  waveIdx: number
) {
  const wave = amb.waves[waveIdx]
  if (!wave) return
  state.bannerText = wave.banner ?? amb.title
  state.bannerTimer = 2.4
  pushSound(state, 'boss_roar')
  addShake(state, 0.22, 3.5)

  for (const sp of wave.spawns) {
    // M6 Siege Wave 2/3 portals & drop-pods show a 0.85s warning telegraph before materializing!
    if (
      state.level === 6 &&
      waveIdx >= 1 &&
      (sp.type === 'pod' || sp.y < GROUND_Y)
    ) {
      state.pendingSpawns.push({
        id: state.nextId++,
        type: sp.type,
        x: sp.x,
        y: sp.y,
        timer: 0.85,
        maxTimer: 0.85,
        variant: sp.variant,
      })
      continue
    }
    const enemy =
      state.level === 6
        ? makeL5Enemy(
            state.nextId++,
            sp.type,
            sp.x,
            sp.y,
            sp.variant ?? 'default'
          )
        : {
            id: state.nextId++,
            type: sp.type,
            x: sp.x,
            y: sp.y - (sp.type === 'brute' ? 38 : sp.type === 'pod' ? 28 : 24),
            vx: 0,
            vy: 0,
            width: sp.type === 'brute' ? 34 : sp.type === 'pod' ? 26 : 22,
            height: sp.type === 'brute' ? 38 : sp.type === 'pod' ? 28 : 24,
            hp:
              sp.type === 'brute'
                ? 18
                : sp.type === 'pod'
                  ? 14
                  : sp.type === 'spitter'
                    ? 5
                    : 2.5,
            maxHp:
              sp.type === 'brute'
                ? 18
                : sp.type === 'pod'
                  ? 14
                  : sp.type === 'spitter'
                    ? 5
                    : 2.5,
            facing: -1 as const,
            grounded: true,
            activated: true,
            aiTimer: 0.2,
            attackCooldown: 0.9,
            hitFlash: 0,
            animTime: 0,
            alive: true,
            variant: sp.variant,
          }
    enemy.activated = true
    state.enemies.push(enemy)
    spawnBurst(state, sp.x, sp.y - 16, 8, ['#f97316', '#fde047'], 40, 120)
  }

  if (wave.allies) {
    for (const a of wave.allies) {
      spawnAllyUnit(state, a.kind, a.x)
    }
  }

  if (wave.orbitalHazards) {
    for (let i = 0; i < wave.orbitalHazards.length; i++) {
      const ox = wave.orbitalHazards[i]
      state.hazards.push({
        id: state.nextId++,
        kind: 'orbital_strike',
        x: ox - 28,
        y: GROUND_Y - 72,
        w: 56,
        h: 72,
        cyclePeriod: 4.0,
        telegraphDuration: 1.4,
        activeDuration: 0.7,
        phaseOffset: i * 1.9,
        phase: 'idle',
      })
    }
  }
}

function updateAllies(state: GameState, dt: number) {
  const hasOfficer = state.allies.some((a) => a.alive && a.kind === 'officer')
  const fireRateBonus = hasOfficer ? 0.8 : 1.0

  for (const ally of state.allies) {
    if (!ally.alive) {
      if (ally.deathTimer > 0)
        ally.deathTimer = Math.max(0, ally.deathTimer - dt)
      continue
    }
    ally.animTime += dt
    ally.hitFlash = Math.max(0, ally.hitFlash - dt)
    ally.fireCooldown = Math.max(0, ally.fireCooldown - dt)

    let targetX: number | null = null
    let targetY: number | null = null
    let bestDist = 360
    for (const e of state.enemies) {
      if (!e.alive) continue
      const d = Math.abs(e.x - ally.x)
      if (d < bestDist) {
        bestDist = d
        targetX = e.x + e.width / 2
        targetY = e.y + e.height / 2
      }
    }
    if (
      targetX === null &&
      state.boss.active &&
      !state.boss.defeated &&
      Math.abs(state.boss.x - ally.x) < 420
    ) {
      targetX = state.boss.x + state.boss.width / 2
      targetY = state.boss.y + state.boss.height / 2
    }

    const desiredX =
      state.activeAmbushLockX !== null
        ? state.activeAmbushLockX + (ally.kind === 'apc' ? 88 : 135)
        : Math.max(state.cameraX + 55, state.player.x - 45)
    const diffX = desiredX - ally.x
    if (Math.abs(diffX) > 22) {
      const spd = ally.kind === 'apc' ? 56 : 78
      ally.vx = Math.sign(diffX) * spd
      ally.x += ally.vx * dt
      ally.facing = ally.vx >= 0 ? 1 : -1
    } else {
      ally.vx = 0
      if (targetX !== null) {
        ally.facing = targetX >= ally.x ? 1 : -1
      }
    }

    if (targetX !== null && targetY !== null && ally.fireCooldown <= 0) {
      ally.fireCooldown =
        (ally.kind === 'apc' ? 0.45 : ally.kind === 'officer' ? 0.65 : 0.85) *
        fireRateBonus
      const mx =
        ally.x + ally.width / 2 + ally.facing * (ally.kind === 'apc' ? 20 : 12)
      const my = ally.y + (ally.kind === 'apc' ? 10 : 12)
      const ang = Math.atan2(targetY - my, targetX - mx)
      state.projectiles.push({
        id: state.nextId++,
        fromPlayer: true,
        kind: 'ally_tracer',
        x: mx,
        y: my,
        vx: Math.cos(ang) * 320,
        vy: Math.sin(ang) * 320,
        damage: ally.kind === 'apc' ? 1.2 : 0.75,
        radius: 3,
        gravity: 0,
        life: 1.0,
      })
    }

    for (const e of state.enemies) {
      if (
        e.alive &&
        e.type !== 'pod' &&
        ally.hitFlash <= 0 &&
        rectsOverlap(
          ally.x,
          ally.y,
          ally.width,
          ally.height,
          e.x,
          e.y,
          e.width,
          e.height
        )
      ) {
        ally.hp -= 1
        ally.hitFlash = 0.45
        if (ally.hp <= 0) {
          ally.alive = false
          ally.deathTimer = 1.6
          pushSound(state, ally.kind === 'apc' ? 'explosion' : 'enemy_die')
          spawnPickup(state, ally.x + 6, ally.y + 4, ally.dropType)
          addFloatingText(
            state,
            ally.x - 10,
            ally.y - 8,
            ally.kind === 'apc' ? 'APC LOST!' : 'ALLY DOWN!',
            '#fca5a5'
          )
        }
        break
      }
    }
  }
}

export function stepGame(
  state: GameState,
  input: InputState,
  rawDt: number = FIXED_DT
): GameState {
  const dt = Math.min(0.05, Math.max(0, rawDt))
  if (state.status === 'missionIntro' || state.status === 'missionOutro') {
    return stepMissionTransition(state, dt)
  }
  if (state.status !== 'playing') {
    state.prevInput = { ...input }
    return state
  }

  // Brief 1–3 frame hitstop freeze on heavy impacts/kills for punchy arcade feel
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt)
    state.shakeTimer = Math.max(0, state.shakeTimer - dt)
    state.prevInput = { ...input }
    return state
  }

  const jumpPressed = input.jump && !state.prevInput.jump
  const grenadePressed = input.grenade && !state.prevInput.grenade
  const tankPressed = input.tank && !state.prevInput.tank
  const swapPressed = Boolean(input.swapWeapon && !state.prevInput.swapWeapon)

  state.elapsedTime += dt
  state.shakeTimer = Math.max(0, state.shakeTimer - dt)
  if (state.shakeTimer === 0) state.shakeIntensity = 0
  if (state.bannerTimer > 0) {
    state.bannerTimer = Math.max(0, state.bannerTimer - dt)
    if (state.bannerTimer === 0) state.bannerText = null
  }

  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt)
    if (state.comboTimer === 0) {
      state.comboCount = 0
      state.comboMultiplier = 1
    }
  }

  // Tick telegraphed M6 Siege portals / drop-pods (0.85s warning before spawning!)
  if (state.pendingSpawns.length > 0) {
    const remainingPending: GameState['pendingSpawns'] = []
    for (const ps of state.pendingSpawns) {
      ps.timer -= dt
      if (ps.timer <= 0) {
        const enemy = makeL5Enemy(
          state.nextId++,
          ps.type,
          ps.x,
          ps.y,
          ps.variant ?? 'default'
        )
        enemy.activated = true
        enemy.attackCooldown = 0.9
        state.enemies.push(enemy)
        spawnExplosion(state, ps.x + 14, ps.y - 16, 26, 'teleport')
      } else {
        remainingPending.push(ps)
      }
    }
    state.pendingSpawns = remainingPending
  }

  // Tick kamikaze "Slug Attack" vehicles rocketing forward to detonate!
  for (const t of state.tanks) {
    if (!t.kamikaze || t.destroyed) continue
    t.kamikazeTimer = Math.max(0, (t.kamikazeTimer ?? 0) - dt)
    t.x += t.vx * dt
    t.treadPhase += dt * 22
    // Blazing flame trail while rocketing forward
    if (state.nextId++ % 2 === 0) {
      state.particles.push({
        x: t.x + (t.facing === 1 ? 4 : t.width - 4),
        y: t.y + t.height * 0.55,
        vx: -t.facing * 75,
        vy: -18 - (state.nextId % 24),
        size: 3,
        color: state.nextId % 3 === 0 ? '#fde047' : '#f97316',
        life: 0.22,
        maxLife: 0.22,
        gravity: -20,
      })
    }
    const hitEnemy = state.enemies.some(
      (e) =>
        e.alive &&
        rectsOverlap(t.x, t.y, t.width, t.height, e.x, e.y, e.width, e.height)
    )
    const hitBoss =
      state.boss.active &&
      !state.boss.defeated &&
      rectsOverlap(
        t.x,
        t.y,
        t.width,
        t.height,
        state.boss.x,
        state.boss.y,
        state.boss.width,
        state.boss.height
      )
    const hitBar = state.barricades.some(
      (b) =>
        !b.destroyed &&
        rectsOverlap(t.x, t.y, t.width, t.height, b.x, b.y, b.w, b.h)
    )
    if (
      hitEnemy ||
      hitBoss ||
      hitBar ||
      t.kamikazeTimer <= 0 ||
      t.x > state.cameraX + VIEW_W + 20
    ) {
      t.destroyed = true
      t.kamikaze = false
      const cx = t.x + t.width / 2
      const cy = t.y + t.height / 2
      pushSound(state, 'explosion')
      addShake(state, 0.3, 7)
      triggerHitstop(state, 0.05)
      spawnExplosion(state, cx, cy, 58, 'fireball')
      spawnBurst(state, cx, cy, 18, ['#fde047', '#f97316', '#ef4444'], 60, 210)
      dealSplashDamage(state, cx, cy, 78, 28)
    }
  }

  // Apply standard gravity to ALL unpiloted / destroyed vehicles (including ejected/destroyed Hover Gunship!)
  const unpilotedGravity =
    state.level === 3 || state.mutators?.lowGravity ? GRAVITY * 0.72 : GRAVITY
  for (const t of state.tanks) {
    if (t.occupied || t.kamikaze) continue
    // Keep an undamaged parked Hover Gunship hovering cleanly at its launchpad floor,
    // while any mid-air ejected or destroyed Hover Gunship drops to GROUND_Y!
    if (t.kind === 'hover' && !t.destroyed && t.y + t.height >= GROUND_Y - 6) {
      continue
    }
    if (!t.grounded || t.y + t.height < GROUND_Y) {
      const prevBottom = t.y + t.height
      t.vy += unpilotedGravity * dt
      t.vx *= Math.max(0, 1 - 4 * dt)
      t.x = clamp(t.x + t.vx * dt, 0, state.levelWidth - t.width)
      t.y += t.vy * dt
      if (t.destroyed) {
        // Destroyed wrecks fall all the way to GROUND_Y with a touchdown explosion/spark burst
        if (t.y + t.height >= GROUND_Y) {
          t.y = GROUND_Y - t.height
          t.vy = 0
          t.vx = 0
          t.grounded = true
          spawnExplosion(
            state,
            t.x + t.width / 2,
            GROUND_Y - 12,
            28,
            'fireball'
          )
          spawnBurst(
            state,
            t.x + t.width / 2,
            GROUND_Y - 3,
            10,
            ['#a8a29e', '#78716c', '#f97316', '#fde047'],
            35,
            105,
            160
          )
        }
      } else {
        resolveVerticalPlatforms(t, prevBottom, state.platforms)
        if (t.grounded) {
          t.vx = 0
        }
      }
    }
  }

  const p = state.player
  p.invulnTimer = Math.max(0, p.invulnTimer - dt)
  p.fireCooldown = Math.max(0, p.fireCooldown - dt)
  p.grenadeCooldown = Math.max(0, p.grenadeCooldown - dt)
  p.meleeTimer = Math.max(0, p.meleeTimer - dt)
  p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt)

  // 1-Slot Weapon Reserve Swap ([Q] / SWAP button)
  if (swapPressed && p.reserveWeapon && (p.reserveAmmo ?? 0) > 0) {
    const prevW = p.weapon
    const prevA = p.ammo
    p.weapon = p.reserveWeapon
    p.ammo = p.reserveAmmo ?? 0
    if (prevW !== 'las' && prevA > 0) {
      p.reserveWeapon = prevW
      p.reserveAmmo = prevA
    } else {
      p.reserveWeapon = null
      p.reserveAmmo = 0
    }
    pushSound(state, 'pickup')
    addFloatingText(
      state,
      p.x,
      p.y - 12,
      `SWAP: ${p.weapon.toUpperCase()}`,
      '#38bdf8'
    )
  }

  const activeTank = getActiveTank(state)
  const lockLeft = state.bossArenaLocked
    ? state.bossArenaLockX
    : state.activeAmbushLockX !== null
      ? state.activeAmbushLockX
      : state.cameraX
  const minX = lockLeft + 4
  const maxX =
    state.bossArenaLocked || state.activeAmbushLockX !== null
      ? lockLeft + VIEW_W - (activeTank ? activeTank.width : p.width) - 4
      : state.levelWidth - (activeTank ? activeTank.width : p.width) - 4

  if (activeTank) {
    // Driving the Bastion Tankette
    activeTank.fireCooldown = Math.max(0, activeTank.fireCooldown - dt)
    activeTank.cannonCooldown = Math.max(0, activeTank.cannonCooldown - dt)
    activeTank.recoil = Math.max(0, activeTank.recoil - dt * 28)
    activeTank.hitFlash = Math.max(0, activeTank.hitFlash - dt)

    if (tankPressed) {
      // Kamikaze "Slug Attack" if ejecting while holding forward OR when armor <= 2 HP!
      const holdingForward =
        (activeTank.facing === 1 && input.right) ||
        (activeTank.facing === -1 && input.left)
      ejectFromTank(state, false, holdingForward || activeTank.hp <= 2)
    } else {
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
      activeTank.vx = moveDir * TANK_SPEED
      if (moveDir !== 0) {
        activeTank.facing = moveDir as 1 | -1
        activeTank.treadPhase += dt * 14
      }
      const targetTurretElev = input.up
        ? moveDir !== 0
          ? -Math.PI / 4
          : -Math.PI / 2
        : input.down
          ? activeTank.grounded
            ? Math.PI / 6
            : Math.PI / 3
          : 0
      activeTank.turretElevation = moveTowardsAngle(
        activeTank.turretElevation,
        targetTurretElev,
        7.0 * dt
      )
      activeTank.turretAim = elevationToAim(activeTank.turretElevation)

      const isWalker = activeTank.kind === 'walker'
      const isHover = activeTank.kind === 'hover'
      activeTank.jetTimer = Math.max(0, (activeTank.jetTimer ?? 0) - dt)
      activeTank.landSquash = Math.max(0, (activeTank.landSquash ?? 0) - dt)

      if (isHover) {
        // Mission 3 Astro-Slug Hover Gunship: true mid-air anti-grav flight!
        const lift = input.jump || input.up
        if (lift) {
          activeTank.vy = clamp(activeTank.vy - 680 * dt, -155, 140)
          activeTank.grounded = false
          activeTank.jetTimer = 0.12
        } else if (input.down) {
          activeTank.vy = clamp(activeTank.vy + 460 * dt, -155, 175)
        } else {
          // Gentle anti-grav hover damping
          activeTank.vy *= Math.pow(0.08, dt)
        }
        activeTank.x = clamp(activeTank.x + activeTank.vx * dt, minX, maxX)
        activeTank.y = clamp(
          activeTank.y + activeTank.vy * dt,
          44,
          GROUND_Y - activeTank.height
        )
        activeTank.grounded = activeTank.y >= GROUND_Y - activeTank.height - 1
        // Mission 3 Forced On-Foot Boarding Bulkhead at x=2560 (prevents Hover Gunship from cheesing Boss 3!)
        if (state.level === 3 && activeTank.x + activeTank.width >= 2560) {
          activeTank.x = 2560 - activeTank.width
          ejectFromTank(state, false)
          addFloatingText(
            state,
            2520,
            GROUND_Y - 56,
            'LOW BULKHEAD — ON FOOT!',
            '#38bdf8'
          )
        }
      } else {
        if (jumpPressed && activeTank.grounded) {
          // Mission 2 Strider Mech rocket-jumps high onto double-decker forge platforms!
          activeTank.vy = isWalker ? -385 : TANK_JUMP_VY
          activeTank.grounded = false
          if (isWalker) {
            activeTank.jetTimer = 0.38
            pushSound(state, 'rocket')
            // Initial downward ignition blast burst
            for (let i = 0; i < 6; i++) {
              state.particles.push({
                x: activeTank.x + activeTank.width * 0.5 + (i - 2.5) * 4,
                y: activeTank.y + activeTank.height - 6,
                vx: (i - 2.5) * 22,
                vy: 90 + (i % 3) * 35,
                size: i % 2 === 0 ? 3 : 2,
                color: i % 2 === 0 ? '#fde047' : '#f97316',
                life: 0.24,
                maxLife: 0.24,
                gravity: 60,
              })
            }
          }
        }

        // Continuous rocket-jump thruster sparks & exhaust smoke while Strider is boosting upward
        if (
          isWalker &&
          ((activeTank.jetTimer ?? 0) > 0 ||
            (!activeTank.grounded && activeTank.vy < -25))
        ) {
          const jx =
            activeTank.x + activeTank.width * 0.5 - activeTank.facing * 7
          const jy = activeTank.y + 22
          state.particles.push({
            x: jx + ((state.nextId++ % 5) - 2) * 2,
            y: jy,
            vx: -activeTank.facing * 18 + ((state.nextId++ % 5) - 2) * 14,
            vy: 120 + (state.nextId++ % 4) * 24,
            size: 3,
            color: state.nextId % 2 === 0 ? '#fde047' : '#fb923c',
            life: 0.22,
            maxLife: 0.22,
            gravity: 40,
          })
          state.particles.push({
            x: jx + ((state.nextId++ % 7) - 3) * 2,
            y: jy + 4,
            vx: -activeTank.facing * 10 + ((state.nextId++ % 5) - 2) * 10,
            vy: 55 + (state.nextId++ % 3) * 18,
            size: 3,
            color: '#71717a',
            life: 0.32,
            maxLife: 0.32,
            gravity: -20,
          })
        }

        const prevBottom = activeTank.y + activeTank.height
        const wasGrounded = activeTank.grounded
        const effGravity =
          state.level === 3 || state.mutators?.lowGravity
            ? GRAVITY * 0.72
            : GRAVITY
        activeTank.vy += effGravity * dt
        activeTank.x = clamp(activeTank.x + activeTank.vx * dt, minX, maxX)
        activeTank.y += activeTank.vy * dt
        resolveVerticalPlatforms(activeTank, prevBottom, state.platforms)

        // Heavy landing dust puff + suspension squash on touchdown
        if (!wasGrounded && activeTank.grounded) {
          activeTank.landSquash = isWalker ? 0.16 : 0.12
          addShake(state, 0.08, isWalker ? 2.4 : 1.4)
          spawnBurst(
            state,
            activeTank.x + activeTank.width * 0.5,
            activeTank.y + activeTank.height - 2,
            isWalker ? 8 : 5,
            ['#a8a29e', '#78716c', '#d6d3d1'],
            35,
            105,
            160
          )
        }

        // Tread dust puffs while rolling & subtle exhaust puffs on tracked tanks
        if (!isWalker && activeTank.grounded) {
          if (Math.abs(activeTank.vx) > 25 && state.nextId++ % 4 === 0) {
            state.particles.push({
              x: activeTank.x + (activeTank.vx > 0 ? 4 : activeTank.width - 4),
              y: activeTank.y + activeTank.height - 3,
              vx: -Math.sign(activeTank.vx) * 28,
              vy: -18 - (state.nextId % 14),
              size: 2,
              color: '#a8a29e',
              life: 0.28,
              maxLife: 0.28,
              gravity: 40,
            })
          }
          if (state.nextId++ % 18 === 0) {
            state.particles.push({
              x: activeTank.x + activeTank.width * 0.5 - activeTank.facing * 18,
              y: activeTank.y + 8,
              vx: -activeTank.facing * 12,
              vy: -26,
              size: 3,
              color: '#52525b',
              life: 0.36,
              maxLife: 0.36,
              gravity: -18,
            })
          }
        }
      }

      if ((isWalker || isHover) && (activeTank.jetTimer ?? 0) > 0) {
        state.particles.push({
          x: activeTank.x + activeTank.width / 2 + (state.nextId % 5) - 2,
          y: activeTank.y + activeTank.height - 4,
          vx: ((state.nextId % 7) - 3) * 14,
          vy: 140 + (state.nextId % 4) * 25,
          size: 3,
          color: isHover
            ? '#38bdf8'
            : state.nextId % 2 === 0
              ? '#38bdf8'
              : '#f97316',
          life: 0.16,
          maxLife: 0.16,
          gravity: 40,
        })
      }

      // Keep player synced to tank position
      p.x = activeTank.x + activeTank.width / 2 - p.width / 2
      p.y = activeTank.y + 4
      p.facing = activeTank.facing

      fireTankWeapons(
        state,
        activeTank,
        input.shoot,
        grenadePressed,
        input.down
      )
    }
  } else {
    // On-foot Trooper controls
    if (tankPressed) {
      const nearbyTank = state.tanks.find(
        (t) =>
          !t.destroyed &&
          !t.occupied &&
          Math.abs(t.x + t.width / 2 - (p.x + p.width / 2)) < 48 &&
          Math.abs(t.y + t.height - (p.y + p.height)) < 36
      )
      if (nearbyTank) {
        nearbyTank.occupied = true
        p.inTankId = nearbyTank.id
        pushSound(state, 'tank_enter')
        addFloatingText(
          state,
          nearbyTank.x + 6,
          nearbyTank.y - 10,
          nearbyTank.kind === 'chem_tank'
            ? 'CHEM-PURIFIER TANK!'
            : nearbyTank.kind === 'flame_tank'
              ? 'FLAME-SIEGE TANK!'
              : nearbyTank.kind === 'hover'
                ? 'ASTRO-SLUG GUNSHIP!'
                : nearbyTank.kind === 'walker'
                  ? 'STRIDER MECH!'
                  : 'BASTION TANKETTE!',
          '#60a5fa'
        )
      }
    }

    if (p.inTankId === null) {
      const prevFacing = p.facing
      const wasGrounded = p.grounded
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
      p.crouching = input.down && p.grounded
      const speed = p.crouching ? PLAYER_CROUCH_SPEED : PLAYER_SPEED
      p.vx = moveDir * speed
      if (moveDir !== 0) {
        p.facing = moveDir as 1 | -1
        if (p.grounded && prevFacing !== p.facing) {
          spawnDustPuff(state, p.x + p.width / 2, p.y + p.height, 4)
        }
        p.animTime += dt * (p.crouching ? 7 : 12)
      } else {
        p.animTime += dt * 3
      }

      // Secondary-drag scarf/ribbon lags smoothly behind velocity
      const targetDrag = clamp(-p.vx * 0.045, -6, 6)
      p.scarfDrag += (targetDrag - p.scarfDrag) * Math.min(1, dt * 10)
      p.recoilOffset = Math.max(0, p.recoilOffset - dt * 28)
      // Spring-damp squash & stretch back to (1, 1)
      p.squashX += (1 - p.squashX) * Math.min(1, dt * 14)
      p.squashY += (1 - p.squashY) * Math.min(1, dt * 14)
      p.landTimer = Math.max(0, p.landTimer - dt)

      // Smooth Metal Slug aiming sweep (8-way + instant downward aim on elevated one-way platforms!)
      const onElevatedPlatform = p.grounded && p.y + p.height < GROUND_Y - 4
      const aimDownOnPlatform = input.down && input.shoot && onElevatedPlatform
      if (aimDownOnPlatform) {
        p.crouching = false
      }
      let targetElev = 0
      if (input.up) {
        targetElev = moveDir !== 0 ? -Math.PI / 4 : -Math.PI / 2
      } else if (input.down && (!p.grounded || aimDownOnPlatform)) {
        targetElev = moveDir !== 0 ? Math.PI / 4 : Math.PI / 2
        if (aimDownOnPlatform && p.aimElevation < Math.PI / 3) {
          p.aimElevation = targetElev
        }
      }
      p.aimElevation = moveTowardsAngle(p.aimElevation, targetElev, 9.5 * dt)
      p.aim = elevationToAim(p.aimElevation)

      // Jump buffering (0.11s) + Coyote time (0.10s) for snappy arcade controls
      if (jumpPressed) {
        p.jumpBufferTimer = 0.11
      } else {
        p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt)
      }

      if (p.grounded) {
        p.coyoteTimer = 0.1
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt)
      }

      const dropThrough =
        input.down && jumpPressed && p.y + p.height < GROUND_Y - 2
      if (
        p.jumpBufferTimer > 0 &&
        !dropThrough &&
        (p.grounded || p.coyoteTimer > 0)
      ) {
        p.vy = PLAYER_JUMP_VY
        p.grounded = false
        p.coyoteTimer = 0
        p.jumpBufferTimer = 0
        p.squashX = 0.84
        p.squashY = 1.2
        spawnDustPuff(state, p.x + p.width / 2, p.y + p.height, 5)
      }

      const prevBottom = p.y + p.height
      // Mission 3 Astral Voidship features low-gravity spaceship physics (floatier high jumps!)
      p.vy += (state.level === 3 ? GRAVITY * 0.72 : GRAVITY) * dt
      p.x = clamp(p.x + p.vx * dt, minX, maxX)
      p.y += p.vy * dt
      resolveVerticalPlatforms(p, prevBottom, state.platforms, dropThrough)

      // Landing squash + dust puff
      if (!wasGrounded && p.grounded) {
        p.landTimer = 0.11
        p.squashX = 1.22
        p.squashY = 0.78
        spawnDustPuff(state, p.x + p.width / 2, p.y + p.height, 6)
      }

      // Turnaround dust puff when reversing direction sharply on the ground
      if (
        p.grounded &&
        moveDir !== 0 &&
        p.vx !== 0 &&
        Math.sign(p.vx) !== moveDir
      ) {
        spawnDustPuff(state, p.x + p.width / 2, p.y + p.height, 4)
      }
      // Independent Lower-Body State Machine (preserves phase across compatible transitions
      // and scales run stride playback proportionally to actual velocity to prevent ice skating!)
      let nextLower: LowerBodyState = 'idle'
      if (!p.grounded) {
        nextLower = p.vy < 0 ? 'jump' : 'fall'
      } else if (p.landTimer > 0 && Math.abs(p.vx) <= 20) {
        // Intentional arcade cancel: moving immediately cancels landing squat into run
        nextLower = 'land'
      } else if (p.crouching) {
        nextLower = Math.abs(p.vx) > 4 ? 'crouch_walk' : 'crouch'
      } else if (Math.abs(p.vx) > 4) {
        nextLower = 'run'
      }
      if (nextLower !== p.lowerState) {
        const preservePhase =
          (p.lowerState === 'run' && nextLower === 'crouch_walk') ||
          (p.lowerState === 'crouch_walk' && nextLower === 'run')
        p.lowerState = nextLower
        if (!preservePhase) p.lowerAnimTime = 0
      } else if (nextLower === 'run') {
        const velRatio = clamp(Math.abs(p.vx) / PLAYER_SPEED, 0.75, 1.25)
        p.lowerAnimTime += dt * velRatio
      } else {
        p.lowerAnimTime += dt
      }

      // Independent Upper-Body State Machine (advances & returns to idle after action)
      p.upperAnimTime += dt
      if (
        (p.upperState === 'shoot' && p.upperAnimTime >= 0.17) ||
        (p.upperState === 'melee' && p.upperAnimTime >= 0.18) ||
        (p.upperState === 'grenade' && p.upperAnimTime >= 0.19)
      ) {
        p.upperState = 'idle'
        p.upperAnimTime = 0
      }

      if (input.shoot && p.fireCooldown <= 0) {
        firePlayerWeapon(state)
      }
      if (grenadePressed) {
        throwGrenade(state)
      }
    }
  }

  // Update Moving Hover-Elevator Platforms (M3 x=2590 over plasma_deck)
  for (const plat of state.platforms) {
    if (plat.moveX && plat.moveSpeed && plat.baseX !== undefined) {
      const prevX = plat.x
      plat.x =
        plat.baseX + Math.sin(state.elapsedTime * plat.moveSpeed) * plat.moveX
      const deltaX = plat.x - prevX
      // Carry grounded on-foot player smoothly with the moving platform
      if (
        p.inTankId === null &&
        p.grounded &&
        Math.abs(p.y + p.height - plat.y) <= 3 &&
        p.x + p.width > prevX &&
        p.x < prevX + plat.w
      ) {
        p.x = clamp(p.x + deltaX, minX, maxX)
      }
    }
  }

  // Camera-lock ambushes, destructible barricades, hazards & allied reinforcements
  const anchorX = activeTank ? activeTank.x : p.x
  updateAmbushes(state, anchorX)
  updateBarricadesAndHazards(state, dt)
  updateAllies(state, dt)

  // Checkpoint activation
  if (!state.checkpointReached && anchorX >= state.checkpointX) {
    state.checkpointReached = true
    p.hp = Math.min(p.maxHp, p.hp + 2)
    p.grenades = Math.max(p.grenades, 5)
    pushSound(state, 'checkpoint')
    state.bannerText = 'CHECKPOINT REACHED — +2 HP'
    state.bannerTimer = 2.0
    addFloatingText(
      state,
      state.checkpointX,
      GROUND_Y - 50,
      'CHECKPOINT!',
      '#4ade80'
    )
  }

  // Boss arena trigger
  const bossTriggerX =
    state.level === 6
      ? LEVEL5_BOSS_TRIGGER_X
      : state.level === 5
        ? LEVEL_PLAGUE_BOSS_TRIGGER_X
        : state.level === 4
          ? LEVEL4_BOSS_TRIGGER_X
          : state.level === 3
            ? LEVEL3_BOSS_TRIGGER_X
            : state.level === 2
              ? LEVEL2_BOSS_TRIGGER_X
              : LEVEL1_BOSS_TRIGGER_X
  if (!state.bossArenaLocked && anchorX >= bossTriggerX) {
    state.bossArenaLocked = true
    state.boss.active = true
    state.boss.state = 'intro'
    state.boss.stateTimer = 1.2
    pushSound(state, 'boss_roar')
    addShake(state, 0.4, 6)
    state.bannerText = `WARNING — ${getBossName(state.level)}`
    state.bannerTimer = 2.4
  }

  // Smooth forward camera scroll (classic Metal Slug — never scrolls backward)
  if (state.bossArenaLocked) {
    state.cameraX +=
      (state.bossArenaLockX - state.cameraX) * Math.min(1, dt * 6)
  } else if (state.activeAmbushLockX !== null) {
    state.cameraX +=
      (state.activeAmbushLockX - state.cameraX) * Math.min(1, dt * 6)
  } else {
    const desiredCamera = clamp(anchorX - 150, 0, state.levelWidth - VIEW_W)
    if (desiredCamera > state.cameraX) {
      state.cameraX = desiredCamera
    }
  }

  // Comrades: touch to rescue + run off after salute
  const targetBox = getActiveTank(state) ?? p
  for (const comrade of state.comrades) {
    if (comrade.gone) continue
    if (!comrade.freed) {
      if (
        rectsOverlap(
          targetBox.x,
          targetBox.y,
          targetBox.width,
          targetBox.height,
          comrade.x,
          comrade.y,
          16,
          24
        )
      ) {
        freeComrade(state, comrade)
      }
    } else if (comrade.saluteTimer > 0) {
      comrade.saluteTimer -= dt
    } else {
      // Freed comrade sprints off-screen WITH proper gravity, platform/ground landing, & hazard hops!
      comrade.landTimer = Math.max(0, (comrade.landTimer ?? 0) - dt)
      if (comrade.landTimer <= 0.08) {
        comrade.x -= 95 * dt
      }
      const prevBottom = comrade.y + 24
      const wasGrounded = comrade.grounded !== false
      if (wasGrounded && prevBottom >= GROUND_Y - 2) {
        const hazardAhead = state.hazards.some(
          (hz) =>
            (hz.phase === 'active' || hz.phase === 'telegraph') &&
            comrade.x - 16 < hz.x + hz.w &&
            comrade.x + 14 > hz.x
        )
        if (hazardAhead) {
          comrade.vy = -180
          comrade.grounded = false
          spawnBurst(
            state,
            comrade.x + 8,
            comrade.y + 23,
            3,
            ['#d6d3d1', '#a8a29e'],
            18,
            45,
            100
          )
        }
      }
      const effGravity = state.level === 3 ? GRAVITY * 0.72 : GRAVITY
      comrade.vy = (comrade.vy ?? 0) + effGravity * dt
      comrade.y += comrade.vy * dt

      let landed = false
      if (comrade.vy >= 0) {
        for (const plat of state.platforms) {
          if (
            comrade.x + 14 > plat.x &&
            comrade.x + 2 < plat.x + plat.w &&
            prevBottom <= plat.y + 6 &&
            comrade.y + 24 >= plat.y
          ) {
            comrade.y = plat.y - 24
            comrade.vy = 0
            landed = true
            break
          }
        }
      }
      if (!landed && comrade.y + 24 >= GROUND_Y) {
        comrade.y = GROUND_Y - 24
        comrade.vy = 0
        landed = true
      }
      if (!wasGrounded && landed) {
        comrade.landTimer = 0.24
        spawnBurst(
          state,
          comrade.x + 8,
          comrade.y + 23,
          4,
          ['#d6d3d1', '#a8a29e'],
          20,
          55,
          120
        )
      }
      comrade.grounded = landed

      if (comrade.x < state.cameraX - 40) {
        comrade.gone = true
      }
    }
  }

  // Pickups physics + collection
  const remainingPickups: GameState['pickups'] = []
  for (const pk of state.pickups) {
    pk.life -= dt
    if (pk.life <= 0) continue
    const prevBottom = pk.y + 14
    pk.vy += GRAVITY * 0.7 * dt
    pk.y += pk.vy * dt
    // Settle on platforms or ground
    let landed = false
    if (pk.vy >= 0) {
      for (const plat of state.platforms) {
        if (
          pk.x + 14 > plat.x &&
          pk.x < plat.x + plat.w &&
          prevBottom <= plat.y + 4 &&
          pk.y + 14 >= plat.y
        ) {
          pk.y = plat.y - 14
          pk.vy = 0
          landed = true
          break
        }
      }
    }
    if (!landed && pk.y + 14 >= GROUND_Y) {
      pk.y = GROUND_Y - 14
      pk.vy = 0
    }

    if (
      rectsOverlap(
        targetBox.x,
        targetBox.y,
        targetBox.width,
        targetBox.height,
        pk.x,
        pk.y,
        16,
        14
      )
    ) {
      applyPickup(state, pk.type, pk.x, pk.y)
      continue
    }
    remainingPickups.push(pk)
  }
  state.pickups = remainingPickups

  updateEnemies(state, dt)
  // Soft-lock guard: keep active ambush enemies inside the locked camera arena
  if (state.activeAmbushLockX !== null) {
    const minEx = state.activeAmbushLockX + 8
    for (const e of state.enemies) {
      if (e.alive && e.activated) {
        const maxEx = state.activeAmbushLockX + VIEW_W - e.width - 8
        e.x = clamp(e.x, minEx, maxEx)
      }
    }
  }
  // Prune fully faded dead enemies & fallen allies to prevent unbounded array growth
  state.enemies = state.enemies.filter(
    (e) => e.alive || (e.deathTimer ?? 0) > 0
  )
  state.allies = state.allies.filter((a) => a.alive || a.deathTimer > 0)

  updateBoss(state, dt)
  updateProjectiles(state, dt)

  // Crate hit-flinch decay & low-HP vehicle smoke/sparks
  for (const cr of state.crates) {
    if ((cr.hitFlash ?? 0) > 0) {
      cr.hitFlash = Math.max(0, (cr.hitFlash ?? 0) - dt)
    }
  }
  for (const t of state.tanks) {
    if (
      !t.destroyed &&
      t.hp <= t.maxHp * 0.4 &&
      Math.floor(state.elapsedTime * 8) !==
        Math.floor((state.elapsedTime - dt) * 8)
    ) {
      state.particles.push({
        x: t.x + t.width * 0.5 + ((state.nextId++ % 9) - 4) * 3,
        y: t.y + 4,
        vx: -t.facing * 12,
        vy: -36 - (state.nextId % 18),
        size: 3,
        color: state.nextId % 4 === 0 ? '#f97316' : '#52525b',
        life: 0.42,
        maxLife: 0.42,
        gravity: -15,
      })
    }
  }

  // Particles (with ground-bouncing brass shell casings & hard 160-particle cap)
  const nextParticles: GameState['particles'] = []
  for (const pt of state.particles) {
    pt.life -= dt
    if (pt.life <= 0) continue
    pt.vy += pt.gravity * dt
    pt.x += pt.vx * dt
    pt.y += pt.vy * dt
    if (pt.bounce && pt.y >= GROUND_Y - pt.size) {
      pt.y = GROUND_Y - pt.size
      pt.vy = -Math.abs(pt.vy) * 0.45
      pt.vx *= 0.72
    }
    nextParticles.push(pt)
  }
  state.particles =
    nextParticles.length > 160
      ? nextParticles.slice(nextParticles.length - 160)
      : nextParticles

  const nextExplosions: GameState['explosions'] = []
  for (const ex of state.explosions) {
    ex.age += dt
    if (ex.age < ex.duration) nextExplosions.push(ex)
  }
  state.explosions =
    nextExplosions.length > 48
      ? nextExplosions.slice(nextExplosions.length - 48)
      : nextExplosions

  const nextTexts: GameState['floatingTexts'] = []
  for (const ft of state.floatingTexts) {
    ft.life -= dt
    if (ft.life <= 0) continue
    ft.y -= 22 * dt
    nextTexts.push(ft)
  }
  state.floatingTexts =
    nextTexts.length > 24 ? nextTexts.slice(nextTexts.length - 24) : nextTexts

  if (state.projectiles.length > 120) {
    state.projectiles = state.projectiles.slice(state.projectiles.length - 120)
  }

  // High-water mark mission progress so backing up in ambushes/boss arenas never ticks HUD % backward
  const currentPct = Math.min(
    100,
    Math.round((state.player.x / (state.levelWidth - 180)) * 100)
  )
  if (currentPct > state.maxProgressPct) {
    state.maxProgressPct = currentPct
  }

  state.prevInput = { ...input }
  return state
}
