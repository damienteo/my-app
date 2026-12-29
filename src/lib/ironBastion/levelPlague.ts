import {
  GROUND_Y,
  type AmbushZone,
  type BarricadeState,
  type BossState,
  type ComradeState,
  type CrateState,
  type EnemyState,
  type EnemyType,
  type HazardZone,
  type Platform,
  type TankState,
} from './types'

export const LEVEL_PLAGUE_WIDTH = 4300
export const LEVEL_PLAGUE_CHECKPOINT_X = 3540
export const LEVEL_PLAGUE_BOSS_TRIGGER_X = 3780
export const LEVEL_PLAGUE_BOSS_LOCK_X = 3740

export const LEVEL_PLAGUE_PLATFORMS: Platform[] = [
  // Zone 1 — Rotting Timber Duckboards over Toxic Marsh
  { x: 260, y: 170, w: 112, h: 10, oneWay: true },
  { x: 470, y: 128, w: 108, h: 10, oneWay: true },
  { x: 700, y: 170, w: 120, h: 10, oneWay: true },
  { x: 960, y: 132, w: 112, h: 10, oneWay: true },

  // Zone 2 — Sludge Refinery & Chem-Purifier Bay (x=1350)
  { x: 1200, y: 168, w: 116, h: 10, oneWay: true },
  { x: 1640, y: 170, w: 116, h: 10, oneWay: true },
  { x: 1860, y: 126, w: 120, h: 10, oneWay: true },
  { x: 2060, y: 170, w: 116, h: 10, oneWay: true },

  // Zone 3 — Blighted Trenchworks
  { x: 2400, y: 170, w: 116, h: 10, oneWay: true },
  { x: 2650, y: 128, w: 120, h: 10, oneWay: true },
  { x: 2920, y: 168, w: 116, h: 10, oneWay: true },
  { x: 3200, y: 136, w: 116, h: 10, oneWay: true },

  // Zone 4 — Blight Colossus Boss Marsh: Asymmetrical timber walkways over central acid pool
  { x: 3765, y: 168, w: 116, h: 10, oneWay: true },
  { x: 3960, y: 136, w: 132, h: 10, oneWay: true },
]

function makePlagueEnemy(
  id: number,
  type: EnemyType,
  x: number,
  y: number
): EnemyState {
  // Mission 5 (Plague Mire): Disgustingly Resilient — higher HP, slower relentless march
  const specs: Record<EnemyType, { w: number; h: number; hp: number }> = {
    skitterer: { w: 22, h: 24, hp: 4 },
    spitter: { w: 24, h: 28, hp: 8 },
    brute: { w: 36, h: 40, hp: 26 },
    pod: { w: 28, h: 30, hp: 14 },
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
    attackCooldown: 0.7 + (id % 4) * 0.25,
    hitFlash: 0,
    animTime: 0,
    alive: true,
  }
}

export function createLevelPlagueEnemies(startId: number): {
  enemies: EnemyState[]
  nextId: number
} {
  let id = startId
  const list: EnemyState[] = [
    // Zone 1 — Blight-Crawlers & Blight-Guard Troopers
    makePlagueEnemy(id++, 'skitterer', 260, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 315, 170),
    makePlagueEnemy(id++, 'skitterer', 430, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 525, 128),
    makePlagueEnemy(id++, 'skitterer', 660, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 760, 170),
    makePlagueEnemy(id++, 'brute', 920, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 1015, 132),

    // Zone 2 — Sludge Refinery (Chem-Purifier Tank at x=1350)
    makePlagueEnemy(id++, 'skitterer', 1140, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 1255, 168),
    makePlagueEnemy(id++, 'pod', 1300, GROUND_Y),
    makePlagueEnemy(id++, 'skitterer', 1600, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 1695, 170),
    makePlagueEnemy(id++, 'brute', 2220, GROUND_Y),

    // Zone 3 — Blighted Trenchworks
    makePlagueEnemy(id++, 'skitterer', 2360, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 2460, 170),
    makePlagueEnemy(id++, 'spitter', 2705, 128),
    makePlagueEnemy(id++, 'pod', 2780, GROUND_Y),
    makePlagueEnemy(id++, 'brute', 2890, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 2980, 168),
    makePlagueEnemy(id++, 'skitterer', 3080, GROUND_Y),
    makePlagueEnemy(id++, 'spitter', 3255, 136),
    makePlagueEnemy(id++, 'brute', 3360, GROUND_Y),
    makePlagueEnemy(id++, 'pod', 3440, GROUND_Y),
  ]
  return { enemies: list, nextId: id }
}

export function createLevelPlagueTanks(startId: number): {
  tanks: TankState[]
  nextId: number
} {
  let id = startId
  const tanks: TankState[] = [
    {
      id: id++,
      kind: 'chem_tank',
      x: 1350,
      y: GROUND_Y - 36,
      vx: 0,
      vy: 0,
      width: 54,
      height: 36,
      facing: 1,
      grounded: true,
      hp: 10,
      maxHp: 10,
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
      kind: 'chem_tank',
      x: 3120,
      y: GROUND_Y - 36,
      vx: 0,
      vy: 0,
      width: 54,
      height: 36,
      facing: 1,
      grounded: true,
      hp: 10,
      maxHp: 10,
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
  ]
  return { tanks, nextId: id }
}

export function createLevelPlagueComrades(startId: number): {
  comrades: ComradeState[]
  nextId: number
} {
  let id = startId
  const comrades: ComradeState[] = [
    {
      id: id++,
      x: 505,
      y: 128 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'melta',
    },
    {
      id: id++,
      x: 1900,
      y: 126 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 2690,
      y: 128 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'heavy',
    },
    {
      id: id++,
      x: 3600,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'medkit',
    },
  ]
  return { comrades, nextId: id }
}

export function createLevelPlagueCrates(startId: number): {
  crates: CrateState[]
  nextId: number
} {
  let id = startId
  const crates: CrateState[] = [
    {
      id: id++,
      x: 295,
      y: 170 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'melta',
    },
    {
      id: id++,
      x: 995,
      y: 132 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 2095,
      y: 170 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'shells',
    },
    {
      id: id++,
      x: 2955,
      y: 168 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'medkit',
    },
    {
      id: id++,
      x: 3640,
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

export function createLevelPlagueBarricades(startId: number): {
  barricades: BarricadeState[]
  nextId: number
} {
  let id = startId
  const barricades: BarricadeState[] = [
    {
      id: id++,
      kind: 'sandbag',
      x: 840,
      y: GROUND_Y - 28,
      w: 32,
      h: 28,
      hp: 20,
      maxHp: 20,
      destroyed: false,
      hitFlash: 0,
    },
    {
      id: id++,
      kind: 'barrel',
      x: 1680,
      y: GROUND_Y - 26,
      w: 24,
      h: 26,
      hp: 6,
      maxHp: 6,
      destroyed: false,
      hitFlash: 0,
    },
    {
      id: id++,
      kind: 'bunker',
      x: 2820,
      y: GROUND_Y - 34,
      w: 36,
      h: 34,
      hp: 28,
      maxHp: 28,
      destroyed: false,
      hitFlash: 0,
    },
  ]
  return { barricades, nextId: id }
}

export function createLevelPlagueHazards(startId: number): {
  hazards: HazardZone[]
  nextId: number
} {
  let id = startId
  const hazards: HazardZone[] = [
    {
      id: id++,
      kind: 'acid_pool',
      x: 470,
      y: GROUND_Y - 6,
      w: 110,
      h: 8,
      cyclePeriod: 4.2,
      telegraphDuration: 1.2,
      activeDuration: 2.0,
      phaseOffset: 0,
      phase: 'idle',
    },
    {
      id: id++,
      kind: 'acid_pool',
      x: 1720,
      y: GROUND_Y - 6,
      w: 120,
      h: 8,
      cyclePeriod: 4.2,
      telegraphDuration: 1.2,
      activeDuration: 2.0,
      phaseOffset: 1.2,
      phase: 'idle',
    },
    {
      id: id++,
      kind: 'acid_pool',
      x: 2620,
      y: GROUND_Y - 6,
      w: 120,
      h: 8,
      cyclePeriod: 4.0,
      telegraphDuration: 1.2,
      activeDuration: 2.0,
      phaseOffset: 0.5,
      phase: 'idle',
    },
    // Boss Arena Central Bubbling Acid Marsh!
    {
      id: id++,
      kind: 'acid_pool',
      x: 3890,
      y: GROUND_Y - 6,
      w: 140,
      h: 8,
      cyclePeriod: 4.8,
      telegraphDuration: 1.3,
      activeDuration: 2.0,
      phaseOffset: 1.8,
      phase: 'idle',
    },
  ]
  return { hazards, nextId: id }
}

export function createLevelPlagueAmbushes(): AmbushZone[] {
  return [
    {
      id: 'm5_blight_vat_breach',
      triggerX: 1920,
      lockX: 1760,
      title: 'BLIGHT VAT BREACH — PURGE THE VATS!',
      currentWave: 0,
      active: false,
      cleared: false,
      waves: [
        {
          spawns: [
            { type: 'pod', x: 1805, y: GROUND_Y },
            { type: 'pod', x: 2170, y: GROUND_Y },
            { type: 'brute', x: 2130, y: GROUND_Y },
            { type: 'spitter', x: 1900, y: 126 },
          ],
        },
      ],
    },
  ]
}

export function createLevelPlagueBoss(): BossState {
  // Mission 5 Boss: THE BLIGHT COLOSSUS
  return {
    active: false,
    defeated: false,
    x: 4120,
    y: GROUND_Y - 82,
    vx: 0,
    vy: 0,
    width: 78,
    height: 82,
    facing: -1,
    hp: 130,
    maxHp: 130,
    phase: 1,
    state: 'dormant',
    stateTimer: 0,
    hitFlash: 0,
    deathTimer: 0,
    animTime: 0,
  }
}
