export type GameMode = 'en' | 'jp' | 'fe'

export type GameStatus = 'title' | 'playing' | 'paused' | 'gameover'

export type EnemyKind =
  'walker' | 'runner' | 'brute' | 'bat' | 'boss' | 'medkit' | 'freeze'

export interface PromptEntry {
  /** English word/phrase or canonical Romaji display */
  text: string
  /** Optional Japanese Kanji/Kana headline shown above Romaji */
  display?: string
  /** Optional Hiragana reading used by the flexible Romaji matcher */
  kana?: string
  /** Optional short English meaning shown underneath in Japanese mode */
  meaning?: string
}

export interface RomajiToken {
  kana: string
  options: string[]
}

export interface RomajiProgress {
  tokens: RomajiToken[]
  tokenIndex: number
  /** Characters matched within the current token */
  buffer: string
  /** Full string of characters already confirmed */
  typed: string
}

export interface EnemyEntity {
  id: number
  kind: EnemyKind
  /** Normalized horizontal lane (0.12..0.88) */
  lane: number
  /** Perspective depth: 0.0 (horizon) -> 1.0 (barricade attack line) */
  depth: number
  /** Base depth units per second */
  speed: number
  /** Sequence of prompts (1 for normal enemies, 4-6 for Boss) */
  prompts: PromptEntry[]
  promptIndex: number
  /** For English mode: number of characters typed in current prompt */
  enTypedCount: number
  /** For Japanese mode: flexible Romaji matcher progress */
  romaji?: RomajiProgress
  /** Brief flash timer when hit (seconds) */
  hitFlash: number
  /** Brief horizontal shake timer on mistype (seconds) */
  mistypeShake: number
  /** Walk/flap animation phase */
  animPhase: number
  /** Boss projectile timer (seconds until next bat/projectile spawn) */
  bossAttackTimer: number
  /** Whether this entity is a floating bonus power-up */
  isPowerUp: boolean
  /** Slight horizontal drift for bats/power-ups */
  driftAmp: number
  driftFreq: number
}

export interface BulletTracer {
  x0: number
  y0: number
  x1: number
  y1: number
  life: number
  maxLife: number
  color: string
}

export interface PixelParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  life: number
  maxLife: number
}

export interface FloatingText {
  x: number
  y: number
  text: string
  color: string
  life: number
  maxLife: number
}

export interface BannerNotice {
  text: string
  tone: 'accent' | 'danger' | 'freeze' | 'heal'
  life: number
  maxLife: number
}

export interface HudSnapshot {
  status: GameStatus
  mode: GameMode
  wave: number
  isBossWave: boolean
  hp: number
  maxHp: number
  score: number
  combo: number
  bestCombo: number
  kills: number
  wpm: number
  accuracy: number
  freezeRemaining: number
}

export interface TypingGameState {
  status: GameStatus
  mode: GameMode
  wave: number
  isBossWave: boolean
  hp: number
  maxHp: number
  score: number
  combo: number
  bestCombo: number
  kills: number
  correctChars: number
  totalChars: number
  elapsedSeconds: number
  /** Remaining enemies left to spawn in the current wave */
  pendingSpawns: EnemyKind[]
  spawnTimer: number
  waveClearDelay: number
  freezeTimer: number
  screenShake: number
  damageFlash: number
  muzzleFlash: number
  lockedEnemyId: number | null
  nextEnemyId: number
  enemies: EnemyEntity[]
  tracers: BulletTracer[]
  particles: PixelParticle[]
  floatingTexts: FloatingText[]
  banner: BannerNotice | null
  usedPrompts: Set<string>
}
