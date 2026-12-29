import {
  GROUND_Y,
  type BossState,
  type ComradeState,
  type CrateState,
  type EnemyState,
  type EnemyType,
  type Platform,
  type TankState,
} from './types'

export const LEVEL2_WIDTH = 4200
export const LEVEL2_CHECKPOINT_X = 3460
export const LEVEL2_BOSS_TRIGGER_X = 3700
export const LEVEL2_BOSS_LOCK_X = 3660

export const LEVEL2_PLATFORMS: Platform[] = [
  // Zone 1 — Outer Iron Ramparts (tiered vertical fortress walkways!)
  { x: 280, y: 174, w: 108, h: 10, oneWay: true },
  { x: 430, y: 132, w: 96, h: 10, oneWay: true },
  { x: 580, y: 162, w: 112, h: 10, oneWay: true },
  { x: 840, y: 170, w: 112, h: 10, oneWay: true },
  { x: 960, y: 126, w: 96, h: 10, oneWay: true },

  // Zone 2 — Double-Decker Forge Gantry & Tank Bay
  { x: 1210, y: 168, w: 124, h: 10, oneWay: true },
  { x: 1320, y: 122, w: 104, h: 10, oneWay: true },
  { x: 1670, y: 172, w: 112, h: 10, oneWay: true },
  { x: 1840, y: 134, w: 120, h: 10, oneWay: true },
  { x: 2020, y: 166, w: 108, h: 10, oneWay: true },

  // Zone 3 — Crimson Reliquary Multi-Tier Catwalks
  { x: 2340, y: 168, w: 112, h: 10, oneWay: true },
  { x: 2520, y: 128, w: 128, h: 10, oneWay: true },
  { x: 2740, y: 166, w: 110, h: 10, oneWay: true },
  { x: 2940, y: 128, w: 116, h: 10, oneWay: true },
  { x: 3140, y: 162, w: 112, h: 10, oneWay: true },

  // Zone 4 — Iron Abomination Boss Courtyard 2-tier catwalks (for dodging charges & aerial fire)
  { x: 3695, y: 172, w: 96, h: 10, oneWay: true },
  { x: 3855, y: 128, w: 112, h: 10, oneWay: true },
  { x: 4010, y: 172, w: 96, h: 10, oneWay: true },
]

function makeL2Enemy(
  id: number,
  type: EnemyType,
  x: number,
  y: number
): EnemyState {
  // In Level 2:
  // skitterer -> Ash Zealot Charger (melee cultist)
  // spitter   -> Ash Zealot Gunner (ranged cultist)
  // brute     -> Traitor Legionnaire (heavy horned power-armored marine!)
  // pod       -> Warp Brazier Shrine (spawns cultists)
  // Mission 2: Tougher, smarter Chaos troops that take more hits & duck behind cover!
  const specs: Record<EnemyType, { w: number; h: number; hp: number }> = {
    skitterer: { w: 20, h: 24, hp: 3 },
    spitter: { w: 20, h: 24, hp: 5 },
    brute: { w: 34, h: 38, hp: 20 },
    pod: { w: 26, h: 28, hp: 12 },
  }
  const spec = specs[type]
  return {
    id,
    type,
    x,
    y: y - spec.h,
    vx: 0,
    vy: 0,
    width: spec.w,
    height: spec.h,
    hp: spec.hp,
    maxHp: spec.hp,
    facing: -1,
    grounded: true,
    activated: false,
    aiTimer: (id % 5) * 0.25,
    attackCooldown: 0.65 + (id % 4) * 0.28,
    hitFlash: 0,
    animTime: 0,
    alive: true,
  }
}

export function createLevel2Enemies(startId: number): {
  enemies: EnemyState[]
  nextId: number
} {
  let id = startId
  const list: EnemyState[] = [
    // Zone 1 — Cultist Vanguard + First Traitor Legionnaire
    makeL2Enemy(id++, 'skitterer', 270, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 350, 174),
    makeL2Enemy(id++, 'skitterer', 480, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 610, 152),
    makeL2Enemy(id++, 'skitterer', 700, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 910, 170),
    makeL2Enemy(id++, 'brute', 980, GROUND_Y), // Traitor Legionnaire #1

    // Zone 2 — Forge Gantry (Tankette at x=1420)
    makeL2Enemy(id++, 'skitterer', 1160, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 1270, 162),
    makeL2Enemy(id++, 'pod', 1340, GROUND_Y),
    makeL2Enemy(id++, 'skitterer', 1640, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 1730, 172),
    makeL2Enemy(id++, 'brute', 1840, GROUND_Y), // Traitor Legionnaire #2
    makeL2Enemy(id++, 'spitter', 2010, 144),
    makeL2Enemy(id++, 'skitterer', 2100, GROUND_Y),
    makeL2Enemy(id++, 'brute', 2180, GROUND_Y), // Traitor Legionnaire #3

    // Zone 3 — Crimson Reliquary Gauntlet
    makeL2Enemy(id++, 'skitterer', 2340, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 2410, 168),
    makeL2Enemy(id++, 'spitter', 2630, 136),
    makeL2Enemy(id++, 'pod', 2700, GROUND_Y),
    makeL2Enemy(id++, 'brute', 2810, GROUND_Y), // Traitor Legionnaire #4
    makeL2Enemy(id++, 'spitter', 2915, 166),
    makeL2Enemy(id++, 'skitterer', 3020, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 3190, 148),
    makeL2Enemy(id++, 'brute', 3280, GROUND_Y), // Traitor Legionnaire #5
    makeL2Enemy(id++, 'pod', 3360, GROUND_Y),
  ]
  return { enemies: list, nextId: id }
}

export function createLevel2Tanks(startId: number): {
  tanks: TankState[]
  nextId: number
} {
  let id = startId
  // Mission 2 features the Rocket-Jumping Sentinel Assault Walker (`kind: 'walker'`)!
  const tanks: TankState[] = [
    {
      id: id++,
      kind: 'walker',
      jetTimer: 0,
      x: 1420,
      y: GROUND_Y - 40,
      vx: 0,
      vy: 0,
      width: 44,
      height: 40,
      facing: 1,
      grounded: true,
      hp: 8,
      maxHp: 8,
      shells: 10,
      maxShells: 12,
      occupied: false,
      turretAim: 'forward',
      turretElevation: 0,
      fireCooldown: 0,
      cannonCooldown: 0,
      recoil: 0,
      treadPhase: 0,
      hitFlash: 0,
      destroyed: false,
    },
    {
      id: id++,
      kind: 'walker',
      jetTimer: 0,
      x: 3000,
      y: GROUND_Y - 40,
      vx: 0,
      vy: 0,
      width: 44,
      height: 40,
      facing: 1,
      grounded: true,
      hp: 8,
      maxHp: 8,
      shells: 8,
      maxShells: 12,
      occupied: false,
      turretAim: 'forward',
      turretElevation: 0,
      fireCooldown: 0,
      cannonCooldown: 0,
      recoil: 0,
      treadPhase: 0,
      hitFlash: 0,
      destroyed: false,
    },
  ]
  return { tanks, nextId: id }
}

export function createLevel2Comrades(startId: number): {
  comrades: ComradeState[]
  nextId: number
} {
  let id = startId
  const comrades: ComradeState[] = [
    {
      id: id++,
      x: 430,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 1110,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'medkit',
    },
    {
      id: id++,
      x: 1920,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 2620,
      y: 136 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'rocket',
    },
    {
      id: id++,
      x: 3410,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'medkit',
    },
  ]
  return { comrades, nextId: id }
}

export function createLevel2Crates(startId: number): {
  crates: CrateState[]
  nextId: number
} {
  let id = startId
  const crates: CrateState[] = [
    {
      id: id++,
      x: 600,
      y: 152 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'ammo',
    },
    {
      id: id++,
      x: 1560,
      y: GROUND_Y - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'shells',
    },
    {
      id: id++,
      x: 2240,
      y: GROUND_Y - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'heavy',
    },
    {
      id: id++,
      x: 2900,
      y: 166 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'medkit',
    },
    {
      id: id++,
      x: 3520,
      y: GROUND_Y - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'rocket',
    },
  ]
  return { crates, nextId: id }
}

export function createLevel2Boss(): BossState {
  return {
    active: false,
    defeated: false,
    x: 4040,
    y: GROUND_Y - 82,
    vx: 0,
    vy: 0,
    width: 72,
    height: 82,
    facing: -1,
    hp: 115,
    maxHp: 115,
    phase: 1,
    state: 'dormant',
    stateTimer: 0,
    hitFlash: 0,
    deathTimer: 0,
    animTime: 0,
  }
}
