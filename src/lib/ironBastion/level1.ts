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

export const LEVEL1_WIDTH = 4100
export const LEVEL1_CHECKPOINT_X = 3380
export const LEVEL1_BOSS_TRIGGER_X = 3620
export const LEVEL1_BOSS_LOCK_X = 3580

export const LEVEL1_PLATFORMS: Platform[] = [
  // Zone 1 — Ruined trench bunkers & broken viaduct
  { x: 340, y: 176, w: 92, h: 10, oneWay: true },
  { x: 640, y: 168, w: 112, h: 10, oneWay: true },
  { x: 890, y: 148, w: 96, h: 10, oneWay: true },

  // Zone 2 — Bombed motor pool gantry
  { x: 1240, y: 172, w: 104, h: 10, oneWay: true },
  { x: 1760, y: 162, w: 110, h: 10, oneWay: true },
  { x: 2020, y: 146, w: 100, h: 10, oneWay: true },

  // Zone 3 — Shattered choir loft & elevated arches
  { x: 2380, y: 174, w: 100, h: 10, oneWay: true },
  { x: 2540, y: 138, w: 116, h: 10, oneWay: true },
  { x: 2820, y: 168, w: 110, h: 10, oneWay: true },
  { x: 3080, y: 152, w: 104, h: 10, oneWay: true },

  // Zone 4 — Cathedral courtyard boss arena 2-tier catwalks (for dodging charges & aerial fire)
  { x: 3615, y: 172, w: 96, h: 10, oneWay: true },
  { x: 3775, y: 128, w: 112, h: 10, oneWay: true },
  { x: 3930, y: 172, w: 96, h: 10, oneWay: true },
]

function makeEnemy(
  id: number,
  type: EnemyType,
  x: number,
  y: number
): EnemyState {
  const specs: Record<EnemyType, { w: number; h: number; hp: number }> = {
    skitterer: { w: 22, h: 18, hp: 2 },
    spitter: { w: 22, h: 24, hp: 4 },
    brute: { w: 34, h: 36, hp: 14 },
    pod: { w: 26, h: 28, hp: 10 },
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
    attackCooldown: 0.7 + (id % 4) * 0.3,
    hitFlash: 0,
    animTime: 0,
    alive: true,
  }
}

export function createLevel1Enemies(startId: number): {
  enemies: EnemyState[]
  nextId: number
} {
  let id = startId
  const list: EnemyState[] = [
    // Zone 1 — Outer Trenches
    makeEnemy(id++, 'skitterer', 280, GROUND_Y),
    makeEnemy(id++, 'skitterer', 360, GROUND_Y),
    makeEnemy(id++, 'spitter', 390, 176),
    makeEnemy(id++, 'skitterer', 520, GROUND_Y),
    makeEnemy(id++, 'skitterer', 580, GROUND_Y),
    makeEnemy(id++, 'spitter', 690, 168),
    makeEnemy(id++, 'skitterer', 780, GROUND_Y),
    makeEnemy(id++, 'spitter', 935, 148),
    makeEnemy(id++, 'brute', 990, GROUND_Y),

    // Zone 2 — Bombed Motor Pool (Tankette at x=1450)
    makeEnemy(id++, 'skitterer', 1180, GROUND_Y),
    makeEnemy(id++, 'spitter', 1290, 172),
    makeEnemy(id++, 'pod', 1350, GROUND_Y),
    makeEnemy(id++, 'skitterer', 1680, GROUND_Y),
    makeEnemy(id++, 'skitterer', 1730, GROUND_Y),
    makeEnemy(id++, 'spitter', 1810, 162),
    makeEnemy(id++, 'brute', 1890, GROUND_Y),
    makeEnemy(id++, 'spitter', 2060, 146),
    makeEnemy(id++, 'brute', 2130, GROUND_Y),

    // Zone 3 — Ruined Viaduct & Choir Loft
    makeEnemy(id++, 'skitterer', 2320, GROUND_Y),
    makeEnemy(id++, 'spitter', 2430, 174),
    makeEnemy(id++, 'spitter', 2595, 138),
    makeEnemy(id++, 'pod', 2650, GROUND_Y),
    makeEnemy(id++, 'brute', 2740, GROUND_Y),
    makeEnemy(id++, 'spitter', 2875, 168),
    makeEnemy(id++, 'skitterer', 2960, GROUND_Y),
    makeEnemy(id++, 'skitterer', 3020, GROUND_Y),
    makeEnemy(id++, 'spitter', 3130, 152),
    makeEnemy(id++, 'brute', 3220, GROUND_Y),
    makeEnemy(id++, 'pod', 3290, GROUND_Y),
  ]

  return { enemies: list, nextId: id }
}

export function createLevel1Tanks(startId: number): {
  tanks: TankState[]
  nextId: number
} {
  let id = startId
  const tanks: TankState[] = [
    {
      id: id++,
      x: 1450,
      y: GROUND_Y - 34,
      vx: 0,
      vy: 0,
      width: 52,
      height: 34,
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
    // Second reserve tankette near the late viaduct if the first was lost
    {
      id: id++,
      x: 2940,
      y: GROUND_Y - 34,
      vx: 0,
      vy: 0,
      width: 52,
      height: 34,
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

export function createLevel1Comrades(startId: number): {
  comrades: ComradeState[]
  nextId: number
} {
  let id = startId
  const comrades: ComradeState[] = [
    {
      id: id++,
      x: 470,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'heavy',
    },
    {
      id: id++,
      x: 1120,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'medkit',
    },
    {
      id: id++,
      x: 1960,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'melta',
    },
    {
      id: id++,
      x: 2580,
      y: 138 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'rocket',
    },
    {
      id: id++,
      x: 3340,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'medkit',
    },
  ]
  return { comrades, nextId: id }
}

export function createLevel1Crates(startId: number): {
  crates: CrateState[]
  nextId: number
} {
  let id = startId
  const crates: CrateState[] = [
    {
      id: id++,
      x: 675,
      y: 168 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'ammo',
    },
    {
      id: id++,
      x: 1580,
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
      x: 2855,
      y: 168 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'medkit',
    },
    {
      id: id++,
      x: 3440,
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

export function createLevel1Boss(): BossState {
  return {
    active: false,
    defeated: false,
    x: 3960,
    y: GROUND_Y - 78,
    vx: 0,
    vy: 0,
    width: 68,
    height: 78,
    facing: -1,
    hp: 95,
    maxHp: 95,
    phase: 1,
    state: 'dormant',
    stateTimer: 0,
    hitFlash: 0,
    deathTimer: 0,
    animTime: 0,
  }
}
