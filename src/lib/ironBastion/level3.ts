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

  // Zone 3 — Librarium Sanctum Deck (forced on-foot boarding past x=2560 with Moving Hover-Elevator!)
  { x: 2350, y: 166, w: 116, h: 10, oneWay: true },
  { x: 2590, y: 162, w: 96, h: 10, oneWay: true, moveX: 85, moveSpeed: 1.4, baseX: 2590 },
  { x: 2580, y: 124, w: 124, h: 10, oneWay: true },
  { x: 2840, y: 164, w: 112, h: 10, oneWay: true },
  { x: 3120, y: 128, w: 116, h: 10, oneWay: true },

  // Zone 4 — Arch-Augur Boss Arena: 4 floating energy islands (y=178 & y=128) over plasma-pulsing floor
  { x: 3690, y: 178, w: 84, h: 10, oneWay: true },
  { x: 3810, y: 128, w: 84, h: 10, oneWay: true },
  { x: 3930, y: 128, w: 84, h: 10, oneWay: true },
  { x: 4035, y: 178, w: 84, h: 10, oneWay: true },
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
      x: 700,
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

export function createLevel3Barricades(startId: number): {
  barricades: BarricadeState[]
  nextId: number
} {
  let id = startId
  const barricades: BarricadeState[] = [
    {
      id: id++,
      kind: 'barrel',
      x: 1260,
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
      x: 2980,
      y: GROUND_Y - 34,
      w: 36,
      h: 34,
      hp: 26,
      maxHp: 26,
      destroyed: false,
      hitFlash: 0,
    },
  ]
  return { barricades, nextId: id }
}

export function createLevel3Hazards(startId: number): {
  hazards: HazardZone[]
  nextId: number
} {
  let id = startId
  // 3 electrified plasma-leak deck stretches + pulsing boss floor forcing low-G aerial platforming!
  const hazards: HazardZone[] = [
    {
      id: id++,
      kind: 'plasma_deck',
      x: 440,
      y: GROUND_Y - 8,
      w: 170,
      h: 10,
      cyclePeriod: 4.5,
      telegraphDuration: 1.2,
      activeDuration: 2.0,
      phaseOffset: 0,
      phase: 'idle',
    },
    {
      id: id++,
      kind: 'plasma_deck',
      x: 1560,
      y: GROUND_Y - 8,
      w: 190,
      h: 10,
      cyclePeriod: 4.2,
      telegraphDuration: 1.2,
      activeDuration: 2.0,
      phaseOffset: 1.0,
      phase: 'idle',
    },
    {
      id: id++,
      kind: 'plasma_deck',
      x: 2560,
      y: GROUND_Y - 8,
      w: 200,
      h: 10,
      cyclePeriod: 4.2,
      telegraphDuration: 1.2,
      activeDuration: 2.0,
      phaseOffset: 2.0,
      phase: 'idle',
    },
    // Boss arena pulsing plasma floor
    {
      id: id++,
      kind: 'plasma_deck',
      x: 3720,
      y: GROUND_Y - 8,
      w: 360,
      h: 10,
      cyclePeriod: 5.5,
      telegraphDuration: 1.5,
      activeDuration: 1.8,
      phaseOffset: 2.5,
      phase: 'idle',
    },
  ]
  return { hazards, nextId: id }
}

export function createLevel3Ambushes(): AmbushZone[] {
  return [
    {
      id: 'm3_void_shaft',
      triggerX: 2140,
      lockX: 1980,
      title: 'RIFT SURGE — CLEAR THE VOID-MAGES!',
      currentWave: 0,
      active: false,
      cleared: false,
      waves: [
        {
          spawns: [
            { type: 'brute', x: 2060, y: 120 },
            { type: 'brute', x: 2380, y: GROUND_Y },
            { type: 'spitter', x: 2120, y: 120 },
            { type: 'skitterer', x: 2010, y: GROUND_Y },
          ],
        },
      ],
    },
  ]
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
    hp: 175,
    maxHp: 175,
    phase: 1,
    state: 'dormant',
    stateTimer: 0,
    hitFlash: 0,
    deathTimer: 0,
    animTime: 0,
  }
}
