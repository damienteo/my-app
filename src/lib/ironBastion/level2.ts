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

export const LEVEL2_WIDTH = 4200
export const LEVEL2_CHECKPOINT_X = 3460
export const LEVEL2_BOSS_TRIGGER_X = 3700
export const LEVEL2_BOSS_LOCK_X = 3660

export const LEVEL2_PLATFORMS: Platform[] = [
  // Zone 1 — Outer Iron Ramparts (tiered vertical fortress walkways!)
  { x: 280, y: 174, w: 108, h: 10, oneWay: true },
  { x: 430, y: 132, w: 96, h: 10, oneWay: true },
  { x: 580, y: 162, w: 112, h: 10, oneWay: true },
  { x: 820, y: 170, w: 96, h: 10, oneWay: true },
  { x: 1055, y: 126, w: 96, h: 10, oneWay: true },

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

  // Zone 4 — Iron Abomination Boss Forge: Asymmetrical 2-tier (y=172 left, y=132 right) + central lava vent
  { x: 3695, y: 172, w: 120, h: 10, oneWay: true },
  { x: 3960, y: 132, w: 128, h: 10, oneWay: true },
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
  // Mission 2: Tougher, smarter Apostate troops that take more hits & duck behind cover!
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
    makeL2Enemy(id++, 'spitter', 655, 162),
    makeL2Enemy(id++, 'skitterer', 735, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 875, 170),
    { ...makeL2Enemy(id++, 'brute', 1050, GROUND_Y), shielded: true }, // Frontal-Shielded Legionnaire #1

    // Zone 2 — Forge Gantry (Tankette at x=1420)
    makeL2Enemy(id++, 'skitterer', 1160, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 1270, 168),
    makeL2Enemy(id++, 'pod', 1340, GROUND_Y),
    makeL2Enemy(id++, 'skitterer', 1640, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 1730, 172),
    { ...makeL2Enemy(id++, 'brute', 1840, GROUND_Y), shielded: true }, // Frontal-Shielded Legionnaire #2
    makeL2Enemy(id++, 'spitter', 2060, 166),
    makeL2Enemy(id++, 'skitterer', 2100, GROUND_Y),
    { ...makeL2Enemy(id++, 'brute', 2180, GROUND_Y), shielded: true }, // Frontal-Shielded Legionnaire #3

    // Zone 3 — Crimson Reliquary Gauntlet
    makeL2Enemy(id++, 'skitterer', 2340, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 2410, 168),
    makeL2Enemy(id++, 'spitter', 2590, 128),
    makeL2Enemy(id++, 'pod', 2700, GROUND_Y),
    makeL2Enemy(id++, 'brute', 2810, GROUND_Y), // Traitor Legionnaire #4
    makeL2Enemy(id++, 'spitter', 2820, 166),
    makeL2Enemy(id++, 'skitterer', 3020, GROUND_Y),
    makeL2Enemy(id++, 'spitter', 3190, 162),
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
  // Mission 2 features the Rocket-Jumping Strider Assault Mech (`kind: 'walker'`)!
  const tanks: TankState[] = [
    {
      id: id++,
      kind: 'walker',
      jetTimer: 0,
      x: 955,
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
      x: 375,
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
      y: 128 - 24,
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
      x: 590,
      y: 162 - 20,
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
      x: 2755,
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

export function createLevel2Barricades(startId: number): {
  barricades: BarricadeState[]
  nextId: number
} {
  let id = startId
  const barricades: BarricadeState[] = [
    {
      id: id++,
      kind: 'bunker',
      x: 680,
      y: GROUND_Y - 34,
      w: 36,
      h: 34,
      hp: 26,
      maxHp: 26,
      destroyed: false,
      hitFlash: 0,
    },
    {
      id: id++,
      kind: 'barrel',
      x: 1790,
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
      x: 2640,
      y: GROUND_Y - 34,
      w: 36,
      h: 34,
      hp: 30,
      maxHp: 30,
      destroyed: false,
      hitFlash: 0,
    },
  ]
  return { barricades, nextId: id }
}

export function createLevel2Hazards(startId: number): {
  hazards: HazardZone[]
  nextId: number
} {
  let id = startId
  // Intermittent volcanic lava vents on the ground floor forcing players onto steel catwalks
  const hazards: HazardZone[] = [
    {
      id: id++,
      kind: 'lava_vent',
      x: 420,
      y: GROUND_Y - 44,
      w: 52,
      h: 44,
      cyclePeriod: 4.2,
      telegraphDuration: 1.2,
      activeDuration: 1.4,
      phaseOffset: 0,
      phase: 'idle',
    },
    {
      id: id++,
      kind: 'lava_vent',
      x: 1320,
      y: GROUND_Y - 44,
      w: 52,
      h: 44,
      cyclePeriod: 4.0,
      telegraphDuration: 1.2,
      activeDuration: 1.4,
      phaseOffset: 1.2,
      phase: 'idle',
    },
    {
      id: id++,
      kind: 'lava_vent',
      x: 2490,
      y: GROUND_Y - 44,
      w: 56,
      h: 44,
      cyclePeriod: 3.8,
      telegraphDuration: 1.2,
      activeDuration: 1.4,
      phaseOffset: 0.6,
      phase: 'idle',
    },
    // Boss Arena Central Floor Lava Vent!
    {
      id: id++,
      kind: 'lava_vent',
      x: 3860,
      y: GROUND_Y - 46,
      w: 64,
      h: 46,
      cyclePeriod: 5.0,
      telegraphDuration: 1.4,
      activeDuration: 1.6,
      phaseOffset: 2.0,
      phase: 'idle',
    },
  ]
  return { hazards, nextId: id }
}

export function createLevel2Ambushes(): AmbushZone[] {
  return [
    {
      id: 'm2_forge_lock',
      triggerX: 1960,
      lockX: 1800,
      title: 'FORGE LOCKDOWN — FLANK THE APOSTATES!',
      currentWave: 0,
      active: false,
      cleared: false,
      waves: [
        {
          spawns: [
            { type: 'spitter', x: 1880, y: 134 },
            { type: 'spitter', x: 2060, y: 166 },
            { type: 'brute', x: 2210, y: GROUND_Y },
            { type: 'skitterer', x: 1830, y: GROUND_Y },
          ],
        },
      ],
    },
  ]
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
    hp: 185,
    maxHp: 185,
    phase: 1,
    state: 'dormant',
    stateTimer: 0,
    hitFlash: 0,
    deathTimer: 0,
    animTime: 0,
  }
}
