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

export const LEVEL3_WIDTH = 4200
export const LEVEL3_CHECKPOINT_X = 3460
export const LEVEL3_BOSS_TRIGGER_X = 3700
export const LEVEL3_BOSS_LOCK_X = 3660

export const LEVEL3_PLATFORMS: Platform[] = [
  // Zone 1 — Astral Hangar Deck (wide low-gravity floating energy catwalks)
  { x: 260, y: 170, w: 112, h: 10, oneWay: true },
  { x: 460, y: 126, w: 104, h: 10, oneWay: true },
  { x: 670, y: 162, w: 116, h: 10, oneWay: true },
  { x: 920, y: 122, w: 108, h: 10, oneWay: true },

  // Zone 2 — Warp Conduit Corridor & Hover-Gunship Bay
  { x: 1220, y: 166, w: 116, h: 10, oneWay: true },
  { x: 1580, y: 130, w: 112, h: 10, oneWay: true },
  { x: 1840, y: 168, w: 116, h: 10, oneWay: true },
  { x: 2060, y: 120, w: 112, h: 10, oneWay: true },

  // Zone 3 — Librarium Sanctum Deck
  { x: 2350, y: 166, w: 116, h: 10, oneWay: true },
  { x: 2580, y: 124, w: 124, h: 10, oneWay: true },
  { x: 2840, y: 164, w: 112, h: 10, oneWay: true },
  { x: 3120, y: 128, w: 116, h: 10, oneWay: true },

  // Zone 4 — Lord of Change Astral Nave (2-tier floating hover-catwalks)
  { x: 3695, y: 170, w: 96, h: 10, oneWay: true },
  { x: 3855, y: 124, w: 116, h: 10, oneWay: true },
  { x: 4010, y: 170, w: 96, h: 10, oneWay: true },
]

function makeL3Enemy(
  id: number,
  type: EnemyType,
  x: number,
  y: number
): EnemyState {
  // Mission 3:
  // skitterer -> Warp Horror Imp (fast bounding pink/blue daemon)
  // spitter   -> Arcane Rubric Marine (cobalt & gold marine firing magenta warp bolts)
  // brute     -> Exalted Warp Sorcerer (floating horned sorcerer that teleport-blinks!)
  // pod       -> Arcane Warp Rift Portal (spawns Warp Horrors)
  const specs: Record<EnemyType, { w: number; h: number; hp: number }> = {
    skitterer: { w: 22, h: 20, hp: 2 },
    spitter: { w: 24, h: 28, hp: 6 },
    brute: { w: 32, h: 38, hp: 16 },
    pod: { w: 28, h: 30, hp: 11 },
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

export function createLevel3Enemies(startId: number): {
  enemies: EnemyState[]
  nextId: number
} {
  let id = startId
  const list: EnemyState[] = [
    // Zone 1 — Astral Hangar Deck
    makeL3Enemy(id++, 'skitterer', 250, GROUND_Y),
    makeL3Enemy(id++, 'spitter', 320, 170),
    makeL3Enemy(id++, 'skitterer', 420, GROUND_Y),
    makeL3Enemy(id++, 'spitter', 510, 126),
    makeL3Enemy(id++, 'skitterer', 620, GROUND_Y),
    makeL3Enemy(id++, 'spitter', 725, 162),
    makeL3Enemy(id++, 'brute', 880, GROUND_Y), // Exalted Warp Sorcerer #1
    makeL3Enemy(id++, 'spitter', 970, 122),

    // Zone 2 — Warp Conduit Corridor (Astro-Slug Hover Gunship at x=1380)
    makeL3Enemy(id++, 'skitterer', 1160, GROUND_Y),
    makeL3Enemy(id++, 'spitter', 1275, 166),
    makeL3Enemy(id++, 'pod', 1320, GROUND_Y),
    makeL3Enemy(id++, 'spitter', 1630, 130),
    makeL3Enemy(id++, 'skitterer', 1720, GROUND_Y),
    makeL3Enemy(id++, 'brute', 1800, GROUND_Y), // Exalted Warp Sorcerer #2
    makeL3Enemy(id++, 'spitter', 1895, 168),
    makeL3Enemy(id++, 'spitter', 2110, 120),
    makeL3Enemy(id++, 'brute', 2180, GROUND_Y), // Exalted Warp Sorcerer #3

    // Zone 3 — Librarium Sanctum Deck
    makeL3Enemy(id++, 'skitterer', 2310, GROUND_Y),
    makeL3Enemy(id++, 'spitter', 2405, 166),
    makeL3Enemy(id++, 'spitter', 2635, 124),
    makeL3Enemy(id++, 'pod', 2710, GROUND_Y),
    makeL3Enemy(id++, 'brute', 2810, GROUND_Y), // Exalted Warp Sorcerer #4
    makeL3Enemy(id++, 'spitter', 2895, 164),
    makeL3Enemy(id++, 'skitterer', 3020, GROUND_Y),
    makeL3Enemy(id++, 'spitter', 3175, 128),
    makeL3Enemy(id++, 'brute', 3280, GROUND_Y), // Exalted Warp Sorcerer #5
    makeL3Enemy(id++, 'pod', 3360, GROUND_Y),
  ]
  return { enemies: list, nextId: id }
}

export function createLevel3Tanks(startId: number): {
  tanks: TankState[]
  nextId: number
} {
  let id = startId
  // Mission 3 features the flying Astro-Slug Hover Gunship (`kind: 'hover'`)!
  const tanks: TankState[] = [
    {
      id: id++,
      kind: 'hover',
      jetTimer: 0,
      x: 1380,
      y: GROUND_Y - 38,
      vx: 0,
      vy: 0,
      width: 48,
      height: 36,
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
      kind: 'hover',
      jetTimer: 0,
      x: 2980,
      y: GROUND_Y - 38,
      vx: 0,
      vy: 0,
      width: 48,
      height: 36,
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

export function createLevel3Comrades(startId: number): {
  comrades: ComradeState[]
  nextId: number
} {
  let id = startId
  const comrades: ComradeState[] = [
    {
      id: id++,
      x: 410,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 1080,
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
      dropType: 'heavy',
    },
    {
      id: id++,
      x: 2630,
      y: 124 - 24,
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

export function createLevel3Crates(startId: number): {
  crates: CrateState[]
  nextId: number
} {
  let id = startId
  const crates: CrateState[] = [
    {
      id: id++,
      x: 690,
      y: 162 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 1520,
      y: GROUND_Y - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'shells',
    },
    {
      id: id++,
      x: 2090,
      y: 120 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'heavy',
    },
    {
      id: id++,
      x: 2860,
      y: 164 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'medkit',
    },
    {
      id: id++,
      x: 3560,
      y: GROUND_Y - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'plasma',
    },
  ]
  return { crates, nextId: id }
}

export function createLevel3Boss(): BossState {
  // Mission 3 Boss: WINGED LORD OF CHANGE / ARCH-FATEWEAVER
  return {
    active: false,
    defeated: false,
    x: 4040,
    y: GROUND_Y - 76,
    vx: 0,
    vy: 0,
    width: 72,
    height: 76,
    facing: -1,
    hp: 105,
    maxHp: 105,
    phase: 1,
    state: 'dormant',
    stateTimer: 0,
    hitFlash: 0,
    deathTimer: 0,
    animTime: 0,
  }
}
