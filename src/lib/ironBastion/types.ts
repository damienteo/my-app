export const VIEW_W = 480
export const VIEW_H = 270
export const GROUND_Y = 224
export const FIXED_DT = 1 / 60

export type GameStatus =
  | 'title'
  | 'missionIntro'
  | 'playing'
  | 'missionOutro'
  | 'paused'
  | 'victory'
  | 'gameover'

export type LevelId = 1 | 2 | 3 | 4 | 5 | 6

export type LowerBodyState =
  'idle' | 'run' | 'jump' | 'fall' | 'land' | 'crouch' | 'crouch_walk'

export type UpperBodyState = 'idle' | 'shoot' | 'melee' | 'grenade'

export type WeaponType = 'las' | 'heavy' | 'thermic' | 'rocket' | 'plasma'

export type DropType =
  'heavy' | 'thermic' | 'rocket' | 'plasma' | 'medkit' | 'ammo' | 'shells'

export type AimDirection = 'forward' | 'up-diag' | 'up' | 'down-diag' | 'down'

export type EnemyType = 'skitterer' | 'spitter' | 'brute' | 'pod'

export type BossPhaseState =
  | 'dormant'
  | 'intro'
  | 'idle'
  | 'acid_barrage'
  | 'leap_slam'
  | 'charge_windup'
  | 'charging'
  | 'dying'

export type SoundEvent =
  | 'las'
  | 'heavy'
  | 'thermic'
  | 'rocket'
  | 'grenade'
  | 'tank_fire'
  | 'tank_cannon'
  | 'tank_enter'
  | 'tank_eject'
  | 'melee'
  | 'hit'
  | 'enemy_die'
  | 'explosion'
  | 'pickup'
  | 'rescue'
  | 'player_hurt'
  | 'boss_roar'
  | 'checkpoint'
  | 'victory'
  | 'gate_grind'
  | 'tractor_beam'
  | 'hull_klaxon'
  | 'warp_whoosh'
  | 'dropship_thrust'

export interface InputState {
  left: boolean
  right: boolean
  up: boolean
  down: boolean
  shoot: boolean
  jump: boolean
  grenade: boolean
  tank: boolean
  swapWeapon?: boolean
}

export interface Platform {
  x: number
  y: number
  w: number
  h: number
  oneWay?: boolean
  /** Optional horizontal patrol range & speed for Moving Hover-Elevator Platforms. */
  moveX?: number
  moveSpeed?: number
  baseX?: number
}

export interface PlayerState {
  x: number
  y: number
  vx: number
  vy: number
  width: number
  height: number
  facing: 1 | -1
  aim: AimDirection
  /** Smooth relative elevation angle in radians (-PI/2 = straight up, 0 = forward, +PI/2 = straight down). */
  aimElevation: number
  grounded: boolean
  coyoteTimer: number
  jumpBufferTimer: number
  crouching: boolean
  lowerState: LowerBodyState
  lowerAnimTime: number
  upperState: UpperBodyState
  upperAnimTime: number
  landTimer: number
  squashX: number
  squashY: number
  recoilOffset: number
  scarfDrag: number
  hp: number
  maxHp: number
  invulnTimer: number
  weapon: WeaponType
  ammo: number
  reserveWeapon?: WeaponType | null
  reserveAmmo?: number
  grenades: number
  maxGrenades: number
  fireCooldown: number
  grenadeCooldown: number
  meleeTimer: number
  inTankId: number | null
  animTime: number
  muzzleFlashTimer: number
}

export interface TankState {
  id: number
  kind?: 'tank' | 'walker' | 'hover' | 'flame_tank' | 'chem_tank'
  jetTimer?: number
  x: number
  y: number
  vx: number
  vy: number
  width: number
  height: number
  facing: 1 | -1
  grounded: boolean
  hp: number
  maxHp: number
  shells: number
  maxShells: number
  occupied: boolean
  turretAim: AimDirection
  /** Smooth relative turret elevation in radians (-PI/2 = straight up, 0 = forward). */
  turretElevation: number
  fireCooldown: number
  cannonCooldown: number
  recoil: number
  treadPhase: number
  hitFlash: number
  destroyed: boolean
  /** Brief vertical suspension squash timer on landing */
  landSquash?: number
  /** Kamikaze "Slug Attack" unmanned forward ram & detonation */
  kamikaze?: boolean
  kamikazeTimer?: number
}

export interface EnemyState {
  id: number
  type: EnemyType
  x: number
  y: number
  vx: number
  vy: number
  width: number
  height: number
  hp: number
  maxHp: number
  facing: 1 | -1
  grounded: boolean
  activated: boolean
  aiTimer: number
  attackCooldown: number
  hitFlash: number
  animTime: number
  alive: boolean
  deathTimer?: number
  inCover?: boolean
  /** Frontal ballistic shield (M2/M6): deflects straight horizontal bullets from the front. */
  shielded?: boolean
  /** Brief rocket-impact stagger timer that pauses heavy brute movement/attacks. */
  staggerTimer?: number
  /** Telegraphed head-height horizontal sweep timer (M3/M6) forcing intentional crouch-ducking. */
  duckSweepTimer?: number
  duckSweepY?: number
  coverTimer?: number
  variant?:
    | 'default'
    | 'plague'
    | 'chosen'
    | 'bloodletter'
    | 'daemonette'
    | 'plaguebearer'
    | 'daemon_prince'
}

export type BarricadeKind = 'sandbag' | 'bunker' | 'barrel'

export interface BarricadeState {
  id: number
  kind: BarricadeKind
  x: number
  y: number
  w: number
  h: number
  hp: number
  maxHp: number
  destroyed: boolean
  hitFlash: number
}

export type HazardKind =
  'lava_vent' | 'acid_pool' | 'plasma_deck' | 'orbital_strike'

export interface HazardZone {
  id: number
  kind: HazardKind
  x: number
  y: number
  w: number
  h: number
  cyclePeriod: number
  telegraphDuration: number
  activeDuration: number
  phaseOffset: number
  phase: 'idle' | 'telegraph' | 'active'
  /** Only cycles during Boss Phase 2 (e.g. M5 Warlord Rift-Storm outer platforms). */
  bossPhase2Only?: boolean
}

export type AllyKind = 'trooper' | 'officer' | 'apc'

export interface AllyState {
  id: number
  kind: AllyKind
  x: number
  y: number
  vx: number
  vy: number
  width: number
  height: number
  hp: number
  maxHp: number
  facing: 1 | -1
  grounded: boolean
  fireCooldown: number
  hitFlash: number
  animTime: number
  alive: boolean
  deathTimer: number
  dropType: DropType
}

export interface AmbushWaveSpawn {
  type: EnemyType
  x: number
  y: number
  variant?: EnemyState['variant']
}

export interface AmbushWaveDef {
  banner?: string
  spawns: AmbushWaveSpawn[]
  allies?: Array<{ kind: AllyKind; x: number }>
  orbitalHazards?: number[]
}

export interface AmbushZone {
  id: string
  triggerX: number
  lockX: number
  title: string
  waves: AmbushWaveDef[]
  currentWave: number
  active: boolean
  cleared: boolean
}

export interface BossState {
  active: boolean
  defeated: boolean
  x: number
  y: number
  vx: number
  vy: number
  width: number
  height: number
  facing: 1 | -1
  hp: number
  maxHp: number
  phase: 1 | 2
  state: BossPhaseState
  stateTimer: number
  hitFlash: number
  deathTimer: number
  animTime: number
  summonTriggered75?: boolean
  summonTriggered40?: boolean
  summonTriggeredP2?: boolean
}

export interface ComradeState {
  id: number
  x: number
  y: number
  freed: boolean
  saluteTimer: number
  gone: boolean
  dropType: DropType
  vy?: number
  grounded?: boolean
  landTimer?: number
}

export interface CrateState {
  id: number
  x: number
  y: number
  w: number
  h: number
  hp: number
  broken: boolean
  dropType: DropType
  hitFlash?: number
}

export interface PickupState {
  id: number
  x: number
  y: number
  vy: number
  type: DropType
  life: number
}

export type ProjectileKind =
  | 'las'
  | 'heavy'
  | 'thermic'
  | 'rocket'
  | 'plasma'
  | 'grenade'
  | 'tank_bullet'
  | 'tank_shell'
  | 'acid'
  | 'boss_mortar'
  | 'heretic_bolt'
  | 'warp_bolt'
  | 'ally_tracer'

export interface ProjectileState {
  id: number
  fromPlayer: boolean
  kind: ProjectileKind
  x: number
  y: number
  vx: number
  vy: number
  damage: number
  radius: number
  gravity: number
  life: number
  explosive?: boolean
  piercing?: boolean
  hitIds?: number[]
}

export interface ParticleState {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  life: number
  maxLife: number
  gravity: number
  bounce?: boolean
}

export interface FloatingTextState {
  x: number
  y: number
  text: string
  color: string
  life: number
}

export interface ExplosionState {
  x: number
  y: number
  size: number
  age: number
  duration: number
  kind: 'fireball' | 'spark' | 'ichor' | 'teleport' | 'spore'
}

export interface PendingSpawn {
  id: number
  type: EnemyType
  x: number
  y: number
  timer: number
  maxTimer: number
  variant?: EnemyState['variant']
}

export type MissionRank = 'S' | 'A' | 'B' | 'C'

export interface ChallengeMutators {
  noVehicles: boolean
  lowGravity: boolean
  ironman1Hp: boolean
  arcade1cc?: boolean
}

export interface TransitionState {
  timer: number
  duration: number
  fadeAlpha: number
  fadeColor: string
  letterbox: number
  gateOpen?: number
  beamX?: number
  beamAlpha?: number
  portalX?: number
  portalY?: number
  portalScale?: number
  dropshipX?: number
  dropshipY?: number
  dropshipThrust?: number
  playerHidden?: boolean
  soundFlags: number
}

export interface GameState {
  status: GameStatus
  level: LevelId
  bossRush?: boolean
  mutators?: ChallengeMutators
  transition?: TransitionState | null
  levelWidth: number
  cameraX: number
  bossArenaLockX: number
  bossArenaLocked: boolean
  activeAmbushLockX: number | null
  checkpointX: number
  checkpointReached: boolean
  elapsedTime: number
  hitstopTimer: number
  score: number
  kills: number
  comradesRescued: number
  totalComrades: number
  powStreakBonus?: number
  vehiclePreservedBonus?: number
  maxProgressPct: number
  comboCount: number
  comboTimer: number
  comboMultiplier: number
  damageTaken: number
  deaths: number
  shakeTimer: number
  shakeIntensity: number
  bannerText: string | null
  bannerTimer: number
  nextId: number
  prevInput: InputState
  platforms: Platform[]
  barricades: BarricadeState[]
  hazards: HazardZone[]
  ambushes: AmbushZone[]
  pendingSpawns: PendingSpawn[]
  allies: AllyState[]
  player: PlayerState
  tanks: TankState[]
  enemies: EnemyState[]
  boss: BossState
  comrades: ComradeState[]
  crates: CrateState[]
  pickups: PickupState[]
  projectiles: ProjectileState[]
  particles: ParticleState[]
  explosions: ExplosionState[]
  floatingTexts: FloatingTextState[]
  soundQueue: SoundEvent[]
}
