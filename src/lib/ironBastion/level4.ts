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

export const LEVEL4_WIDTH = 4300
export const LEVEL4_CHECKPOINT_X = 3540
export const LEVEL4_BOSS_TRIGGER_X = 3780
export const LEVEL4_BOSS_LOCK_X = 3740

export const LEVEL4_PLATFORMS: Platform[] = [
  // Zone 1 — Obsidian Lava Fields & Brass Chain-Bridges
  { x: 280, y: 172, w: 108, h: 10, oneWay: true },
  { x: 540, y: 144, w: 112, h: 10, oneWay: true },
  { x: 820, y: 170, w: 112, h: 10, oneWay: true },

  // Zone 2 — Skull-Altar Causeway (Flame-Siege Tank at x=1400)
  { x: 1180, y: 162, w: 116, h: 10, oneWay: true },
  { x: 1660, y: 170, w: 112, h: 10, oneWay: true },
  { x: 1940, y: 138, w: 116, h: 10, oneWay: true },

  // Zone 3 — Molten Foundry Gauntlet
  { x: 2320, y: 168, w: 112, h: 10, oneWay: true },
  { x: 2560, y: 132, w: 120, h: 10, oneWay: true },
  { x: 2840, y: 168, w: 112, h: 10, oneWay: true },
  { x: 3140, y: 144, w: 116, h: 10, oneWay: true },

  // Zone 4 — Brass Siege-Colossus Arena: Single long elevated bridge (y=168) with destructible cover bunkers
  { x: 3790, y: 168, w: 360, h: 10, oneWay: true },
]

function makeL4Enemy(
  id: number,
  type: EnemyType,
  x: number,
  y: number
): EnemyState {
  // Mission 4: Khorne Blood Legion — Blood Frenzy (enrage & sprint faster when wounded!)
  // skitterer -> Blood-Jakhal Reaver (rabid dual chain-cleaver sprinter)
  // spitter   -> Blood Berserker Marine (horned crimson marine with bolt pistol & chainaxe)
  // brute     -> Exalted Blood-Champion (hulking mutated juggernaut with fiery chain-eviscerator)
  // pod       -> Skull-Altar Blood Forge
  const specs: Record<EnemyType, { w: number; h: number; hp: number }> = {
    skitterer: { w: 22, h: 24, hp: 3 },
    spitter: { w: 24, h: 28, hp: 6 },
    brute: { w: 36, h: 38, hp: 22 },
    pod: { w: 28, h: 28, hp: 12 },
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
    attackCooldown: 0.65 + (id % 4) * 0.25,
    hitFlash: 0,
    animTime: 0,
    alive: true,
  }
}

export function createLevel4Enemies(startId: number): {
  enemies: EnemyState[]
  nextId: number
} {
  let id = startId
  const list: EnemyState[] = [
    // Zone 1 — Blood-Jakhal & Berserker Vanguard
    makeL4Enemy(id++, 'skitterer', 250, GROUND_Y),
    makeL4Enemy(id++, 'skitterer', 310, GROUND_Y),
    makeL4Enemy(id++, 'spitter', 340, 172),
    makeL4Enemy(id++, 'skitterer', 480, GROUND_Y),
    makeL4Enemy(id++, 'spitter', 590, 144),
    makeL4Enemy(id++, 'skitterer', 700, GROUND_Y),
    makeL4Enemy(id++, 'spitter', 875, 170),
    makeL4Enemy(id++, 'brute', 960, GROUND_Y), // Exalted Blood-Champion #1

    // Zone 2 — Skull-Altar Causeway (Flame-Siege Tank at x=1400)
    makeL4Enemy(id++, 'skitterer', 1140, GROUND_Y),
    makeL4Enemy(id++, 'spitter', 1235, 162),
    makeL4Enemy(id++, 'pod', 1310, GROUND_Y),
    makeL4Enemy(id++, 'skitterer', 1610, GROUND_Y),
    makeL4Enemy(id++, 'skitterer', 1660, GROUND_Y),
    makeL4Enemy(id++, 'spitter', 1715, 170),
    makeL4Enemy(id++, 'brute', 1820, GROUND_Y), // Exalted Blood-Champion #2
    makeL4Enemy(id++, 'spitter', 1995, 138),
    makeL4Enemy(id++, 'skitterer', 2080, GROUND_Y),
    makeL4Enemy(id++, 'brute', 2160, GROUND_Y), // Exalted Blood-Champion #3

    // Zone 3 — Molten Foundry Gauntlet
    makeL4Enemy(id++, 'skitterer', 2290, GROUND_Y),
    makeL4Enemy(id++, 'skitterer', 2350, GROUND_Y),
    makeL4Enemy(id++, 'spitter', 2380, 168),
    makeL4Enemy(id++, 'spitter', 2615, 132),
    makeL4Enemy(id++, 'pod', 2700, GROUND_Y),
    makeL4Enemy(id++, 'brute', 2810, GROUND_Y), // Exalted Blood-Champion #4
    makeL4Enemy(id++, 'spitter', 2895, 168),
    makeL4Enemy(id++, 'skitterer', 3020, GROUND_Y),
    makeL4Enemy(id++, 'spitter', 3195, 144),
    makeL4Enemy(id++, 'brute', 3300, GROUND_Y), // Exalted Blood-Champion #5
    makeL4Enemy(id++, 'pod', 3400, GROUND_Y),
  ]
  return { enemies: list, nextId: id }
}

export function createLevel4Tanks(startId: number): {
  tanks: TankState[]
  nextId: number
} {
  let id = startId
  // Mission 4 features the Super-Armored Dozer-Plow Flame-Siege Tank (`kind: 'flame_tank'`)!
  const tanks: TankState[] = [
    {
      id: id++,
      kind: 'flame_tank',
      x: 1800,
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
      kind: 'flame_tank',
      x: 3040,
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

export function createLevel4Comrades(startId: number): {
  comrades: ComradeState[]
  nextId: number
} {
  let id = startId
  const comrades: ComradeState[] = [
    {
      id: id++,
      x: 420,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'melta',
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
      x: 1900,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'rocket',
    },
    {
      id: id++,
      x: 2610,
      y: 132 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 3480,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'medkit',
    },
  ]
  return { comrades, nextId: id }
}

export function createLevel4Crates(startId: number): {
  crates: CrateState[]
  nextId: number
} {
  let id = startId
  const crates: CrateState[] = [
    {
      id: id++,
      x: 560,
      y: 144 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'melta',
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
      x: 1970,
      y: 138 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'rocket',
    },
    {
      id: id++,
      x: 2870,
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
      dropType: 'heavy',
    },
  ]
  return { crates, nextId: id }
}

export function createLevel4Barricades(startId: number): {
  barricades: BarricadeState[]
  nextId: number
} {
  let id = startId
  const barricades: BarricadeState[] = [
    // Fortified bunker guarding the Flame-Siege Tank at x=1800
    {
      id: id++,
      kind: 'bunker',
      x: 1720,
      y: GROUND_Y - 34,
      w: 36,
      h: 34,
      hp: 30,
      maxHp: 30,
      destroyed: false,
      hitFlash: 0,
    },
    {
      id: id++,
      kind: 'barrel',
      x: 1762,
      y: GROUND_Y - 26,
      w: 24,
      h: 26,
      hp: 6,
      maxHp: 6,
      destroyed: false,
      hitFlash: 0,
    },
    // Boss arena destructible cover bunkers on the ground floor
    {
      id: id++,
      kind: 'bunker',
      x: 3840,
      y: GROUND_Y - 34,
      w: 34,
      h: 34,
      hp: 24,
      maxHp: 24,
      destroyed: false,
      hitFlash: 0,
    },
    {
      id: id++,
      kind: 'bunker',
      x: 4040,
      y: GROUND_Y - 34,
      w: 34,
      h: 34,
      hp: 24,
      maxHp: 24,
      destroyed: false,
      hitFlash: 0,
    },
  ]
  return { barricades, nextId: id }
}

export function createLevel4Hazards(startId: number): {
  hazards: HazardZone[]
  nextId: number
} {
  let id = startId
  const hazards: HazardZone[] = [
    {
      id: id++,
      kind: 'lava_vent',
      x: 560,
      y: GROUND_Y - 46,
      w: 58,
      h: 46,
      cyclePeriod: 3.8,
      telegraphDuration: 1.1,
      activeDuration: 1.4,
      phaseOffset: 0,
      phase: 'idle',
    },
    {
      id: id++,
      kind: 'lava_vent',
      x: 1200,
      y: GROUND_Y - 46,
      w: 58,
      h: 46,
      cyclePeriod: 3.8,
      telegraphDuration: 1.1,
      activeDuration: 1.4,
      phaseOffset: 1.4,
      phase: 'idle',
    },
    {
      id: id++,
      kind: 'lava_vent',
      x: 2580,
      y: GROUND_Y - 46,
      w: 62,
      h: 46,
      cyclePeriod: 3.6,
      telegraphDuration: 1.1,
      activeDuration: 1.4,
      phaseOffset: 0.7,
      phase: 'idle',
    },
  ]
  return { hazards, nextId: id }
}

export function createLevel4Ambushes(): AmbushZone[] {
  return [
    {
      id: 'm4_pincer_frenzy',
      triggerX: 1320,
      lockX: 1150,
      title: 'PINCER AMBUSH — WATCH BLOOD FRENZY!',
      currentWave: 0,
      active: false,
      cleared: false,
      waves: [
        {
          spawns: [
            { type: 'skitterer', x: 1175, y: GROUND_Y },
            { type: 'skitterer', x: 1210, y: GROUND_Y },
            { type: 'skitterer', x: 1560, y: GROUND_Y },
            { type: 'skitterer', x: 1595, y: GROUND_Y },
            { type: 'spitter', x: 1230, y: 162 },
          ],
        },
      ],
    },
  ]
}

export function createLevel4Boss(): BossState {
  // Mission 4 Boss: COLOSSAL BRASS LORD OF SKULLS DAEMON ENGINE
  return {
    active: false,
    defeated: false,
    x: 4120,
    y: GROUND_Y - 76,
    vx: 0,
    vy: 0,
    width: 78,
    height: 76,
    facing: -1,
    hp: 120,
    maxHp: 120,
    phase: 1,
    state: 'dormant',
    stateTimer: 0,
    hitFlash: 0,
    deathTimer: 0,
    animTime: 0,
  }
}
