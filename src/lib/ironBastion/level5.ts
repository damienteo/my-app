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

export const LEVEL5_WIDTH = 4400
export const LEVEL5_CHECKPOINT_X = 3620
export const LEVEL5_BOSS_TRIGGER_X = 3860
export const LEVEL5_BOSS_LOCK_X = 3820

export const LEVEL5_PLATFORMS: Platform[] = [
  // Zone 1 — Outer Bastion Curtain Wall (alternating high/low routes)
  { x: 260, y: 172, w: 112, h: 10, oneWay: true },
  { x: 460, y: 124, w: 104, h: 10, oneWay: true },
  { x: 680, y: 172, w: 120, h: 10, oneWay: true },
  { x: 960, y: 124, w: 112, h: 10, oneWay: true },
  { x: 1220, y: 172, w: 116, h: 10, oneWay: true },

  // Zone 2 — MID-STAGE 3-ELEVATION "HOLD THE LINE!" FORTRESS RAMPART (lockX = 1720)
  // Ground y=224 (central sandbag bunker), Mid Tier y=172 (flanking bastions w/ center gap), Top Tier y=122
  { x: 1745, y: 172, w: 126, h: 10, oneWay: true },
  { x: 2050, y: 172, w: 126, h: 10, oneWay: true },
  { x: 1895, y: 122, w: 132, h: 10, oneWay: true },

  // Zone 3 — Inner Citadel Counter-Attack Gauntlet
  { x: 2420, y: 172, w: 116, h: 10, oneWay: true },
  { x: 2660, y: 124, w: 120, h: 10, oneWay: true },
  { x: 2920, y: 172, w: 116, h: 10, oneWay: true },
  { x: 3180, y: 126, w: 116, h: 10, oneWay: true },
  { x: 3420, y: 172, w: 108, h: 10, oneWay: true },

  // Zone 4 — ARCH-WARLORD BOSS ARENA: 3-Elevation Fortress Rampart (224 / 172 / 122)
  // In Phase 2 (Rift Storm), outer y=172 bastions become periodically electrified!
  { x: 3845, y: 172, w: 120, h: 10, oneWay: true },
  { x: 4155, y: 172, w: 120, h: 10, oneWay: true },
  { x: 3995, y: 122, w: 130, h: 10, oneWay: true },
]

export function makeL5Enemy(
  id: number,
  type: EnemyType,
  x: number,
  y: number,
  variant: EnemyState['variant'] = 'default'
): EnemyState {
  const specs: Record<EnemyType, { w: number; h: number; hp: number }> = {
    skitterer: { w: 22, h: 24, hp: 3 },
    spitter: { w: 24, h: 28, hp: 7 },
    brute: { w: 36, h: 40, hp: 22 },
    pod: { w: 28, h: 30, hp: 13 },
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
    aiTimer: (id % 5) * 0.22,
    attackCooldown: 0.65 + (id % 4) * 0.25,
    hitFlash: 0,
    animTime: 0,
    alive: true,
    variant,
  }
}

export function createLevel5Enemies(startId: number): {
  enemies: EnemyState[]
  nextId: number
} {
  let id = startId
  const list: EnemyState[] = [
    // Zone 1 — Combined Rift-Marine & Daemon Vanguard
    makeL5Enemy(id++, 'skitterer', 270, GROUND_Y, 'bloodletter'),
    makeL5Enemy(id++, 'skitterer', 330, GROUND_Y, 'daemonette'),
    makeL5Enemy(id++, 'spitter', 320, 172, 'plague'),
    makeL5Enemy(id++, 'spitter', 510, 124, 'chosen'),
    makeL5Enemy(id++, 'skitterer', 620, GROUND_Y, 'plaguebearer'),
    makeL5Enemy(id++, 'spitter', 740, 172, 'plague'),
    makeL5Enemy(id++, 'brute', 920, GROUND_Y, 'daemon_prince'),
    makeL5Enemy(id++, 'spitter', 1015, 124, 'chosen'),
    makeL5Enemy(id++, 'skitterer', 1150, GROUND_Y, 'bloodletter'),
    makeL5Enemy(id++, 'skitterer', 1200, GROUND_Y, 'daemonette'),
    makeL5Enemy(id++, 'spitter', 1275, 172, 'plague'),
    makeL5Enemy(id++, 'pod', 1390, GROUND_Y, 'default'),

    // Zone 3 — Inner Citadel Counter-Attack (after mid-stage Hold The Line!)
    makeL5Enemy(id++, 'skitterer', 2380, GROUND_Y, 'bloodletter'),
    makeL5Enemy(id++, 'spitter', 2475, 172, 'chosen'),
    makeL5Enemy(id++, 'skitterer', 2580, GROUND_Y, 'daemonette'),
    makeL5Enemy(id++, 'spitter', 2715, 124, 'plague'),
    makeL5Enemy(id++, 'brute', 2840, GROUND_Y, 'daemon_prince'),
    makeL5Enemy(id++, 'spitter', 2975, 172, 'chosen'),
    makeL5Enemy(id++, 'pod', 3080, GROUND_Y, 'default'),
    makeL5Enemy(id++, 'skitterer', 3160, GROUND_Y, 'plaguebearer'),
    makeL5Enemy(id++, 'spitter', 3235, 126, 'plague'),
    makeL5Enemy(id++, 'brute', 3360, GROUND_Y, 'chosen'),
    makeL5Enemy(id++, 'spitter', 3470, 172, 'chosen'),
    makeL5Enemy(id++, 'skitterer', 3540, GROUND_Y, 'bloodletter'),
  ]
  return { enemies: list, nextId: id }
}

export function createLevel5Tanks(startId: number): {
  tanks: TankState[]
  nextId: number
} {
  let id = startId
  const tanks: TankState[] = [
    // Reserve Bastion Tankette on the counter-attack avenue after Hold The Line
    {
      id: id++,
      kind: 'tank',
      x: 2300,
      y: GROUND_Y - 34,
      vx: 0,
      vy: 0,
      width: 52,
      height: 34,
      facing: 1,
      grounded: true,
      hp: 9,
      maxHp: 9,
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
    // Late Strider Assault Mech near Checkpoint
    {
      id: id++,
      kind: 'walker',
      jetTimer: 0,
      x: 3550,
      y: GROUND_Y - 40,
      vx: 0,
      vy: 0,
      width: 44,
      height: 40,
      facing: 1,
      grounded: true,
      hp: 9,
      maxHp: 9,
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

export function createLevel5Comrades(startId: number): {
  comrades: ComradeState[]
  nextId: number
} {
  let id = startId
  const comrades: ComradeState[] = [
    {
      id: id++,
      x: 490,
      y: 124 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'heavy',
    },
    {
      id: id++,
      x: 1945,
      y: 122 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 2700,
      y: 124 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'melta',
    },
    {
      id: id++,
      x: 3220,
      y: 126 - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'rocket',
    },
    {
      id: id++,
      x: 3700,
      y: GROUND_Y - 24,
      freed: false,
      saluteTimer: 0,
      gone: false,
      dropType: 'medkit',
    },
  ]
  return { comrades, nextId: id }
}

export function createLevel5Crates(startId: number): {
  crates: CrateState[]
  nextId: number
} {
  let id = startId
  const crates: CrateState[] = [
    {
      id: id++,
      x: 300,
      y: 172 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'heavy',
    },
    {
      id: id++,
      x: 995,
      y: 124 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'plasma',
    },
    {
      id: id++,
      x: 1785,
      y: 172 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'medkit',
    },
    {
      id: id++,
      x: 2110,
      y: 172 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'ammo',
    },
    {
      id: id++,
      x: 2955,
      y: 172 - 20,
      w: 22,
      h: 20,
      hp: 2,
      broken: false,
      dropType: 'shells',
    },
    {
      id: id++,
      x: 3680,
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

export function createLevel5Barricades(startId: number): {
  barricades: BarricadeState[]
  nextId: number
} {
  let id = startId
  const barricades: BarricadeState[] = [
    {
      id: id++,
      kind: 'sandbag',
      x: 820,
      y: GROUND_Y - 28,
      w: 32,
      h: 28,
      hp: 22,
      maxHp: 22,
      destroyed: false,
      hitFlash: 0,
    },
    // Central sandbag bunker inside the 3-Wave "HOLD THE LINE!" Fortress Rampart
    {
      id: id++,
      kind: 'sandbag',
      x: 1945,
      y: GROUND_Y - 28,
      w: 34,
      h: 28,
      hp: 36,
      maxHp: 36,
      destroyed: false,
      hitFlash: 0,
    },
    {
      id: id++,
      kind: 'barrel',
      x: 2020,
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
      x: 3010,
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

export function createLevel5Hazards(startId: number): {
  hazards: HazardZone[]
  nextId: number
} {
  let id = startId
  const hazards: HazardZone[] = [
    // Boss Phase 2 Rift-Storm electrified outer platforms (y=172)
    {
      id: id++,
      kind: 'plasma_deck',
      x: 3845,
      y: 166,
      w: 120,
      h: 8,
      cyclePeriod: 4.5,
      telegraphDuration: 1.3,
      activeDuration: 1.8,
      phaseOffset: 0,
      phase: 'idle',
      bossPhase2Only: true,
    },
    {
      id: id++,
      kind: 'plasma_deck',
      x: 4155,
      y: 166,
      w: 120,
      h: 8,
      cyclePeriod: 4.5,
      telegraphDuration: 1.3,
      activeDuration: 1.8,
      phaseOffset: 2.2,
      phase: 'idle',
      bossPhase2Only: true,
    },
  ]
  return { hazards, nextId: id }
}

export function createLevel5Ambushes(): AmbushZone[] {
  return [
    {
      id: 'm5_hold_the_line',
      triggerX: 1890,
      lockX: 1720,
      title: 'HOLD THE LINE! — WAVE 1 / 3',
      currentWave: 0,
      active: false,
      cleared: false,
      waves: [
        // Wave 1: Ground Swarm + 2 Allied Bastion Troopers from the left
        {
          banner: 'HOLD THE LINE! — WAVE 1 / 3 (ALLIES ARRIVING!)',
          allies: [
            { kind: 'trooper', x: 1740 },
            { kind: 'trooper', x: 1780 },
          ],
          spawns: [
            { type: 'skitterer', x: 2140, y: GROUND_Y, variant: 'bloodletter' },
            { type: 'skitterer', x: 2175, y: GROUND_Y, variant: 'daemonette' },
            { type: 'skitterer', x: 2210, y: GROUND_Y, variant: 'plaguebearer' },
            { type: 'spitter', x: 2110, y: 172, variant: 'plague' },
            { type: 'spitter', x: 2165, y: GROUND_Y, variant: 'chosen' },
          ],
        },
        // Wave 2: Mid-Tier Drop-Pods + Pincer Elites + Allied Siege Officer
        {
          banner: 'WAVE 2 / 3 — DROP-PODS INCOMING! OFFICER RALLYING!',
          allies: [{ kind: 'officer', x: 1750 }],
          spawns: [
            { type: 'pod', x: 1790, y: 172, variant: 'default' },
            { type: 'pod', x: 2110, y: 172, variant: 'default' },
            { type: 'brute', x: 1740, y: GROUND_Y, variant: 'daemon_prince' },
            { type: 'brute', x: 2160, y: GROUND_Y, variant: 'chosen' },
            { type: 'skitterer', x: 2180, y: GROUND_Y, variant: 'daemonette' },
          ],
        },
        // Wave 3: Full Assault + Orbital Bombardment Strikes + Allied Support APC!
        {
          banner: 'FINAL WAVE 3 / 3 — SUPPORT APC DEPLOYED!',
          allies: [
            { kind: 'apc', x: 1740 },
            { kind: 'trooper', x: 1785 },
          ],
          orbitalHazards: [1840, 2060],
          spawns: [
            { type: 'brute', x: 2150, y: GROUND_Y, variant: 'daemon_prince' },
            { type: 'spitter', x: 2115, y: 172, variant: 'plague' },
            { type: 'spitter', x: 1805, y: 172, variant: 'chosen' },
            { type: 'skitterer', x: 2190, y: GROUND_Y, variant: 'bloodletter' },
            { type: 'skitterer', x: 1745, y: GROUND_Y, variant: 'daemonette' },
            { type: 'skitterer', x: 2130, y: GROUND_Y, variant: 'plaguebearer' },
          ],
        },
      ],
    },
  ]
}

export function createLevel5Boss(): BossState {
  // Mission 5 Final Boss: ARCH-WARLORD OF THE RIFT
  return {
    active: false,
    defeated: false,
    x: 4180,
    y: GROUND_Y - 82,
    vx: 0,
    vy: 0,
    width: 74,
    height: 82,
    facing: -1,
    hp: 140,
    maxHp: 140,
    phase: 1,
    state: 'dormant',
    stateTimer: 0,
    hitFlash: 0,
    deathTimer: 0,
    animTime: 0,
  }
}
