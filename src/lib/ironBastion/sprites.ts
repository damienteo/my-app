/**
 * Offscreen-cached 16-bit pixel-art sprite rasterizer with automatic dark
 * arcade outlining and horizontal mirroring.
 *
 * Each frame is baked once into a tiny offscreen canvas bitmap so even
 * 60+ richly shaded frames cost almost zero CPU/GPU per frame.
 */

export type Palette = Record<string, string>

const spriteCache = new Map<string, HTMLCanvasElement>()

function bakeSprite(
  rows: readonly string[],
  palette: Palette,
  outlineColor = '#120d14',
  flipX = false
): HTMLCanvasElement {
  const h = rows.length
  const w = rows[0]?.length ?? 0
  const canvas = document.createElement('canvas')
  canvas.width = w + 2
  canvas.height = h + 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const isFilled = (x: number, y: number): boolean => {
    if (y < 0 || y >= h || x < 0 || x >= w) return false
    const ch = rows[y][x]
    return ch !== '.' && ch !== ' ' && Boolean(palette[ch])
  }

  // Pass 1: Crisp 1px dark arcade outline
  ctx.fillStyle = outlineColor
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isFilled(x, y)) continue
      const dx = flipX ? w - 1 - x : x
      for (const [ox, oy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        if (!isFilled(x + ox, y + oy)) {
          ctx.fillRect(dx + 1 + ox, y + 1 + oy, 1, 1)
        }
      }
    }
  }

  // Pass 2: Shaded sprite pixels
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x]
      if (ch === '.' || ch === ' ') continue
      const color = palette[ch]
      if (!color) continue
      const dx = flipX ? w - 1 - x : x
      ctx.fillStyle = color
      ctx.fillRect(dx + 1, y + 1, 1, 1)
    }
  }

  return canvas
}

export function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  cacheKey: string,
  rows: readonly string[],
  palette: Palette,
  x: number,
  y: number,
  options?: {
    flipX?: boolean
    flash?: boolean
    outline?: string
    scale?: number
  }
) {
  const flipX = options?.flipX ?? false
  const flash = options?.flash ?? false
  const outline = options?.outline ?? '#120d14'
  const scale = options?.scale ?? 1

  const effectivePalette = flash
    ? Object.fromEntries(Object.keys(palette).map((k) => [k, '#ffffff']))
    : palette

  const key = `${cacheKey}:${flipX ? 'L' : 'R'}:${flash ? 'F' : 'N'}:${outline}`
  let img = spriteCache.get(key)
  if (!img) {
    img = bakeSprite(rows, effectivePalette, outline, flipX)
    spriteCache.set(key, img)
  }

  ctx.drawImage(
    img,
    Math.floor(x) - scale,
    Math.floor(y) - scale,
    img.width * scale,
    img.height * scale
  )
}

// ---------------------------------------------------------------------------
// PALETTES (Multi-Tone Grimdark Shading)
// ---------------------------------------------------------------------------

export const TROOPER_PALETTE: Palette = {
  // Olive flak armor & helmet (4-tone)
  d: '#1d2b19',
  g: '#2e4228',
  G: '#49663c',
  H: '#71945c',
  // Brow emblem & steel shine
  w: '#f1f5f9',
  // Skin (warm 3-tone)
  a: '#9c6340',
  s: '#c7875c',
  S: '#ebb386',
  // Eyes / frown
  e: '#231715',
  // Khaki fatigues (3-tone)
  k: '#735e3d',
  K: '#ab9063',
  L: '#d4bc8c',
  // Leather belt, pouches & boots
  b: '#1c1715',
  B: '#3f342f',
  // Gunmetal & barrel highlights
  m: '#2b3645',
  M: '#64748b',
  c: '#cbd5e1',
  // Weapon casing tint (overridden per weapon)
  W: '#49663c',
  // Field pack
  p: '#4d3d28',
  P: '#786141',
}

export const SWARM_PALETTE: Palette = {
  // Ridged plum/violet chitin carapace
  p: '#361247',
  P: '#6b277d',
  V: '#ad5bc2',
  // Pale bone-ivory flesh & tendons
  i: '#b09895',
  I: '#e6d4cb',
  W: '#fcf5ef',
  // Pink fleshy vents/joints
  r: '#9e3e58',
  R: '#db7b91',
  // Pitch-black talons & hooves
  k: '#19141f',
  K: '#483f54',
  // Glowing yellow eyes / toxic green venom
  y: '#facc15',
  g: '#4d7c0f',
  G: '#84cc16',
  E: '#ecfccb',
}

export const BOSS_ENRAGED_PALETTE: Palette = {
  ...SWARM_PALETTE,
  p: '#5c1118',
  P: '#991b1b',
  V: '#ef4444',
  g: '#c2410c',
  G: '#f97316',
  E: '#fef08a',
}

export const TANK_PALETTE: Palette = {
  d: '#27303d',
  m: '#475569',
  l: '#7b8ba1',
  h: '#cbd5e1',
  g: '#2f412a',
  G: '#4b6340',
  y: '#b45309',
  Y: '#eab308',
  k: '#14171c',
  t: '#333a45',
  o: '#f59e0b',
  O: '#fef08a',
}

export const CRATE_PALETTE: Palette = {
  d: '#451a03',
  m: '#78350f',
  l: '#b45309',
  h: '#d97706',
  s: '#94a3b8',
}

// ---------------------------------------------------------------------------
// TRENCH TROOPER (28w x 21h) — 2-frame Idle, 4-frame Run, Crouch-Walk,
// Jump, Diagonal Up, Straight Up, Diagonal Down!
// ---------------------------------------------------------------------------

export const TROOPER_IDLE_1: readonly string[] = [
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '.....gSSSasdg...............',
  '...ppdHGGGGd................',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGGMm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...pKKSSWWMMm...............',
  '....bBBbBBbb................',
  '....KKLLKKKk................',
  '....KKk.KKLk................',
  '...KKk...KKk................',
  '...GGg...GGg................',
  '...gGd...gGd................',
  '..bBBb...bBBb...............',
  '..bbbb...bbbb...............',
]

export const TROOPER_IDLE_2: readonly string[] = [
  '............................',
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '...ppgSSSasdg...............',
  '..pPPdHGGGGd................',
  '..pPKHHGGGGGGm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...pKKSSWWMMm...............',
  '....bBBbBBbb................',
  '....KKLLKKKk................',
  '....KKk.KKLk................',
  '...KKk...KKk................',
  '...GGg...GGg................',
  '...gGd...gGd................',
  '..bBBb...bBBb...............',
  '..bbbb...bbbb...............',
]

export const TROOPER_RUN_1: readonly string[] = [
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '.....gSSSasdg...............',
  '...ppdHGGGGd................',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGGMm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...pKKSSWWMMm...............',
  '....bBBbBBbb................',
  '...KKLLKKKKLk...............',
  '..KKk.....KKLk..............',
  '.KKk.......KKk..............',
  '.GGg.......GGg..............',
  'bBBb.......bBBb.............',
  'bbbb........bbb.............',
  '............................',
]

export const TROOPER_RUN_2: readonly string[] = [
  '............................',
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '...ppgSSSasdg...............',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGGMm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...pKKSSWWMMm...............',
  '....bBBbBBbb................',
  '....KKLLKKKk................',
  '....kKK.KKLk................',
  '....kKK..KKk................',
  '....gGG..GGg................',
  '....bBBb.bBBb...............',
  '....bbbb.bbbb...............',
  '............................',
]

export const TROOPER_RUN_3: readonly string[] = [
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '.....gSSSasdg...............',
  '...ppdHGGGGd................',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGGMm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...pKKSSWWMMm...............',
  '....bBBbBBbb................',
  '...kKKLLKKKKk...............',
  '..kKK....kKKk...............',
  '..GGg.....GGg...............',
  '.bBBb....bBBb...............',
  '.bbb.....bbbb...............',
  '............................',
  '............................',
]

export const TROOPER_RUN_4: readonly string[] = [
  '............................',
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '...ppgSSSasdg...............',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGGMm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...pKKSSWWMMm...............',
  '....bBBbBBbb................',
  '....KKLLKKKk................',
  '...KKLk.kKK.................',
  '...KKk..kKK.................',
  '...GGg..gGG.................',
  '..bBBb..bBBb................',
  '..bbbb..bbbb................',
  '............................',
]

export const TROOPER_JUMP: readonly string[] = [
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '.....gSSSasdg...............',
  '...ppdHGGGGd................',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGGMm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...pKKSSWWMMm...............',
  '....bBBbBBbb................',
  '...KKLLKKKKLk...............',
  '..KKk...kKKLk...............',
  '..GGg....kGGg...............',
  '.bBBb....bBBb...............',
  '.bbbb....bbbb...............',
  '............................',
  '............................',
]

export const TROOPER_CROUCH_1: readonly string[] = [
  '............................',
  '............................',
  '............................',
  '............................',
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '...ppgSSSasdg...............',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGGMm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...bBBbBBBBmm...............',
  '..KKLLKKKKKk................',
  '..KKk...KKKk................',
  '..GGg...GGgg................',
  '.bBBb...bBBb................',
  '.bbbb...bbbb................',
]

export const TROOPER_CROUCH_2: readonly string[] = [
  '............................',
  '............................',
  '............................',
  '............................',
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '...ppgSSSasdg...............',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGGMm..............',
  '..pPKKKWGGGGWWWMmm..........',
  '..pPKSWWWWWwWWMMMc..........',
  '...bBBbBBBBmm...............',
  '...KKLLKKKKk................',
  '...KKk.KKKk.................',
  '...GGg.GGgg.................',
  '..bBBb.bBBb.................',
  '..bbbb.bbbb.................',
]

export const TROOPER_AIM_UP_DIAG: readonly string[] = [
  '.................Mc.........',
  '................WMM.........',
  '......HHHHGG...WWm..........',
  '.....HGwwGGgd.WWw...........',
  '.....GGGGGGgdWW.............',
  '.....gSSeeSaWW..............',
  '.....gSSSasWW...............',
  '...ppdHGGGGS................',
  '..pPPHHGGGGK................',
  '..pPKHGGGGGk................',
  '..pPKKKGGKk.................',
  '....bBBbBBbb................',
  '....KKLLKKKk................',
  '...KKk...KKk................',
  '...KKk...KKk................',
  '...GGg...GGg................',
  '..bBBb...bBBb...............',
  '..bbbb...bbbb...............',
  '............................',
]

export const TROOPER_AIM_UP: readonly string[] = [
  '.........Mc.................',
  '.........WM.................',
  '.........WW.................',
  '......HHHWWG................',
  '.....HGwwWWgd...............',
  '.....GGGGWWgd...............',
  '.....gSSeeSag...............',
  '.....gSSSasdg...............',
  '...ppdHGGGGd................',
  '..pPPHHGGGGSS...............',
  '..pPKHGGGGGKK...............',
  '..pPKKKGGGKk................',
  '....bBBbBBbb................',
  '....KKLLKKKk................',
  '...KKk...KKk................',
  '...KKk...KKk................',
  '...GGg...GGg................',
  '..bBBb...bBBb...............',
  '..bbbb...bbbb...............',
]

export const TROOPER_AIM_DOWN_DIAG: readonly string[] = [
  '......HHHHGG................',
  '.....HGwwGGgd...............',
  '.....GGGGGGgd...............',
  '.....gSSeeSag...............',
  '.....gSSSasdg...............',
  '...ppdHGGGGd................',
  '..pPPHHGGGGGG...............',
  '..pPKHGGGGGKK...............',
  '..pPKKKGGGKSS...............',
  '....bBBbBBbWW...............',
  '...KKLLKKKKWWw..............',
  '..KKk...kKK.WWm.............',
  '..GGg....kGG.WMM............',
  '.bBBb....bBBb.Mc............',
  '.bbbb....bbbb...............',
  '............................',
  '............................',
  '............................',
  '............................',
]

// ---------------------------------------------------------------------------
// CHITIN SKITTERER (26w x 14h) — 4-Frame Galloping Raptor Cycle
// ---------------------------------------------------------------------------

export const SKITTERER_1: readonly string[] = [
  '.........VVPPp............',
  '.......VVPPPPPPp..........',
  '...ppVVPPPPPPPPPp.........',
  '.ppPPpIIWWWWWIIPPp........',
  'p....iIWWWWWIIyIk.........',
  '.....iIWWrrWIIIIIk........',
  '......iIIrrIIIIkk.........',
  '....iII....iII..kK........',
  '...iII......iII..k........',
  '..iII........iII..........',
  '..kK..........kK..........',
  '.kk............kk.........',
]

export const SKITTERER_2: readonly string[] = [
  '..........................',
  '.........VVPPp............',
  '.......VVPPPPPPp..........',
  '..ppPVVPPPPPPPPPp.........',
  '.p...iIWWWWWIIPPp.........',
  '.....iIWWWWWIIyIk.........',
  '.....iIWWrrWIIIIIk........',
  '......iIIrrIIIIkk.........',
  '......iII..iII.kK.........',
  '.......iII.iII............',
  '.......kK...kK............',
  '......kk.....kk...........',
]

export const SKITTERER_3: readonly string[] = [
  '.........VVPPp............',
  '.......VVPPPPPPp..........',
  '....pVVPPPPPPPPPp.........',
  '..ppPpIIWWWWWIIPPp........',
  '.....iIWWWWWIIyIk.........',
  '.....iIWWrrWIIIIIkk.......',
  '......iIIrrIIIIk..........',
  '.....iII...iII.kK.........',
  '......iII...iII.k.........',
  '.......iII...iII..........',
  '.......kK.....kK..........',
  '......kk.......kk.........',
]

export const SKITTERER_4: readonly string[] = [
  '..........................',
  '.........VVPPp............',
  '.......VVPPPPPPp..........',
  '...ppVVPPPPPPPPPp.........',
  '.pp..iIWWWWWIIPPp.........',
  '.....iIWWWWWIIyIk.........',
  '.....iIWWrrWIIIIIk........',
  '......iIIrrIIIIkk.........',
  '.....iII..iII.............',
  '....iII...iII.............',
  '....kK.....kK.............',
  '...kk.......kk............',
]

// ---------------------------------------------------------------------------
// VENOM SPITTER (22w x 16h) — 2-Frame Breathing + Acid Sac Pulse
// ---------------------------------------------------------------------------

export const SPITTER_1: readonly string[] = [
  '.......VVPPp..........',
  '.....VVPPPPPPp........',
  '....VPPPPPPPPPp.......',
  '...pPPIIWWIIPPp.......',
  '..pPPiIWWWWIIyIk......',
  '..pPiIWgGGgWIIII......',
  '.pp.iIWGEGgWIIkk......',
  '....iIIgGGgIII........',
  '.....iIIrrIIi.........',
  '....iII...iII.........',
  '...iII.....iII........',
  '...iI.......iI........',
  '...kK.......kK........',
  '..kk.........kk.......',
]

export const SPITTER_2: readonly string[] = [
  '......................',
  '.......VVPPp..........',
  '.....VVPPPPPPp........',
  '....VPPPPPPPPPp.......',
  '...pPPIIWWIIPPp.......',
  '..pPPiIWWWWIIyIk......',
  '.ppPiIWGGGGGIIII......',
  '....iIWGEEEGWIIkk.....',
  '....iIIgGGGgII........',
  '.....iIIrrIIi.........',
  '....iII..iII..........',
  '....iI....iI..........',
  '....kK....kK..........',
  '...kk......kk.........',
]

// ---------------------------------------------------------------------------
// CARAPACE BRUTE (30w x 20h at 1.5x) — 4-Frame Heavy Stomping March
// ---------------------------------------------------------------------------

export const BRUTE_1: readonly string[] = [
  '..........VVp..Vp.............',
  '.........VPPp.VPp.............',
  '.......VVPPPPPPPp.............',
  '.....VVPPPPPPPPPPp............',
  '....VPPPPPpIIPPPPPp...........',
  '...pPPPPpiIWWIIyIPp...........',
  '..pPPPPpiIWWWWIIIIIk..........',
  '.pPP.pp.iIWrrWWIIkkk..........',
  '....kK..iIWrrWWIII............',
  '...kKKk.iIWWWWIIIIk...........',
  '..kKK..iIIWrrWIIIkKKk.........',
  '..kK...iIIWWWWIII..kKK........',
  '.......iIIrrWWII....kK........',
  '......pPPIIWWIIPPp............',
  '.....pPPiII..IIiPPp...........',
  '....pPiII......IIip...........',
  '...iIII..........IIIi.........',
  '...kKKk..........kKKk.........',
  '..kkkk............kkkk........',
  '..............................',
]

export const BRUTE_2: readonly string[] = [
  '..............................',
  '..........VVp..Vp.............',
  '.........VPPp.VPp.............',
  '.......VVPPPPPPPp.............',
  '.....VVPPPPPPPPPPp............',
  '....VPPPPPpIIPPPPPp...........',
  '...pPPPPpiIWWIIyIPp...........',
  '..pPPPPpiIWWWWIIIIIk..........',
  '.pPP.pp.iIWrrWWIIkkk..........',
  '.....kK.iIWrrWWIII............',
  '....kKKkiIWWWWIIIIk...........',
  '...kKK.iIIWrrWIIIkKK..........',
  '.......iIIWWWWIII.kK..........',
  '......pPPIIWWIIPPp............',
  '......pPiII..IIip.............',
  '.......iII....IIi.............',
  '......iIII....IIIi............',
  '......kKKk....kKKk............',
  '.....kkkk......kkkk...........',
  '..............................',
]

export const BRUTE_3: readonly string[] = [
  '..........VVp..Vp.............',
  '.........VPPp.VPp.............',
  '.......VVPPPPPPPp.............',
  '.....VVPPPPPPPPPPp............',
  '....VPPPPPpIIPPPPPp...........',
  '...pPPPPpiIWWIIyIPp...........',
  '..pPPPPpiIWWWWIIIIIk..........',
  '.pPP.pp.iIWrrWWIIkkk..........',
  '...kKK..iIWrrWWIII............',
  '..kKKk..iIWWWWIIIIkK..........',
  '..kK...iIIWrrWIIIkKKk.........',
  '.......iIIWWWWIII..kKK........',
  '.......iIIrrWWII....kK........',
  '......pPPIIWWIIPPp............',
  '.....pPPiII..IIiPPp...........',
  '.....pPiII....IIip............',
  '.....iIII......IIIi...........',
  '....kKKk........kKKk..........',
  '...kkkk..........kkkk.........',
  '..............................',
]

export const BRUTE_4: readonly string[] = [
  '..............................',
  '..........VVp..Vp.............',
  '.........VPPp.VPp.............',
  '.......VVPPPPPPPp.............',
  '.....VVPPPPPPPPPPp............',
  '....VPPPPPpIIPPPPPp...........',
  '...pPPPPpiIWWIIyIPp...........',
  '..pPPPPpiIWWWWIIIIIk..........',
  '.pPP.pp.iIWrrWWIIkkk..........',
  '....kK..iIWrrWWIII............',
  '...kKKk.iIWWWWIIIIk...........',
  '...kK..iIIWrrWIIIkKK..........',
  '.......iIIWWWWIII.............',
  '......pPPIIWWIIPPp............',
  '......pPiII..IIip.............',
  '......iIII....IIIi............',
  '......iII......IIi............',
  '.....kKKk......kKKk...........',
  '....kkkk........kkkk..........',
  '..............................',
]

// ---------------------------------------------------------------------------
// SPORE POD (20w x 14h)
// ---------------------------------------------------------------------------

export const SPORE_POD_1: readonly string[] = [
  '......pPPPPp........',
  '....pPPVVVVPPp......',
  '...pPVPPPPPPVPp.....',
  '..pPPPgGGGGgPPPp....',
  '.pPPPpGEEEEGpPPp....',
  '.pPPPgGEEEEGgPPp....',
  'pPPPPpgGGGGgpPPPp...',
  'pPPrrPPpPPpPPrrPp...',
  'pPrrrPPPPPPPPrrrPp..',
  'pPPrrPPgGGgPPrrPPp..',
  'pPPPPppGEEGpPPPPPp..',
  '.pPPPPpgGGgpPPPPp...',
  '.ppPPPPPPPPPPPPpp...',
  '..pppppppppppppp....',
]

// ---------------------------------------------------------------------------
// BASTION TANKETTE (38w x 15h at 1.5x) — 2-Frame Rolling Treads & Wheels
// ---------------------------------------------------------------------------

export const TANKETTE_1: readonly string[] = [
  '...........dmmllmm....................',
  '.........dmllllhhhmm..................',
  '........dmllmmmmmllmm.................',
  '.......dmlmmOOoommllmm................',
  '......dmlmmOOOOoommllmmmmmmm..........',
  '.....dmmmmmmmmmmmmmmmllhhhhhhm........',
  '....dmGGGGGmmmmmmGGGGGmmmmmmmm........',
  '...dmlGGGGllhhhhllGGGGlllmmmmm........',
  '..dmlmmYYYYYYYYYYYYYYYYYYmmlmm........',
  '..dmmmmddddddddddddddddddmmmmm........',
  '.dkkkkkkkkkkkkkkkkkkkkkkkkkkkkd.......',
  '.dktttkktttkktttkktttkktttkktkd.......',
  '.dkthkkktthkkktthkkktthkkktthkd.......',
  '.dktttkktttkktttkktttkktttkktkd.......',
  '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk........',
]

export const TANKETTE_2: readonly string[] = [
  '...........dmmllmm....................',
  '.........dmllllhhhmm..................',
  '........dmllmmmmmllmm.................',
  '.......dmlmmOOoommllmm................',
  '......dmlmmOOOOoommllmmmmmmm..........',
  '.....dmmmmmmmmmmmmmmmllhhhhhhm........',
  '....dmGGGGGmmmmmmGGGGGmmmmmmmm........',
  '...dmlGGGGllhhhhllGGGGlllmmmmm........',
  '..dmlmmYYYYYYYYYYYYYYYYYYmmlmm........',
  '..dmmmmddddddddddddddddddmmmmm........',
  '.dkkkkkkkkkkkkkkkkkkkkkkkkkkkkd.......',
  '.dkktthkkktthkkktthkkktthkkktkd.......',
  '.dkktttkktttkktttkktttkktttkkkd.......',
  '.dkktthkkktthkkktthkkktthkkktkd.......',
  '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk........',
]

// ---------------------------------------------------------------------------
// DREAD CARAPACE BOSS (38w x 32h at 2x = 76x64) — 2-Frame Animated Tyrant
// ---------------------------------------------------------------------------

export const BOSS_TYRANT_1: readonly string[] = [
  '....................Vp.....VVp........',
  '...................VPp....VPPp........',
  '..................VPPp...VPPPp........',
  '.......kK........VPPPPp.VPPPPp........',
  '......kKKk......VVPPPPPPPPPPp.........',
  '.....kKKKk....VVPPPPPPPPPPPPp.........',
  '.....kKK.i...pPPPPpIIWWIIPPp..........',
  '....kKK..iI.pPPPPPpIWWWWyIPp..........',
  '...kKK...iI.pPPPPpiIWWkWWIIp..........',
  '...kK...iIIpPPPPPPpiIWrkkWIp..........',
  '........iIIVPPPPPPPPiIrWWIIPPp........',
  '.......iII.VVPPPPPPPPPrrIIPPPPp.......',
  '......iII...pPPPIIWWIIPPIIPPPPPp......',
  '.....iII...iIIIWWgGGgWWIIIIiPPp.......',
  '....iII...iIIIWWGEEEEGWWIIIIi.........',
  '...rII...iII..iIWgGGgWII..iIII........',
  '..rII....iI....iIIrrIII....iIIIk......',
  '.rII.....k......iIWWII......iIIkK.....',
  'rII.............iIWWII.......iIkKK....',
  'rI.............pPPWWPPp.......kKKKk...',
  'rI............pPPiWWiPPp.......kKKk...',
  '.rI..........pPPiIWWIIPPp.......kk....',
  '..rI........pPPiII..IIiPPp............',
  '...rI.......pPiII....IIiPp............',
  '....rI.....iIIII......IIIIi...........',
  '.....rI....iIII........IIIi...........',
  '......k...pPPII........IIPPp..........',
  '..........pPiII........IIiPp..........',
  '..........iIII..........IIIi..........',
  '.........iIII............IIIi.........',
  '.........kKKk............kKKk.........',
  '........kkkk..............kkkk........',
]

export const BOSS_TYRANT_2: readonly string[] = [
  '......................................',
  '....................Vp.....VVp........',
  '...................VPp....VPPp........',
  '..................VPPp...VPPPp........',
  '.....kK..........VPPPPp.VPPPPp........',
  '....kKKk........VVPPPPPPPPPPp.........',
  '...kKKKk......VVPPPPPPPPPPPPp.........',
  '...kKK.i.....pPPPPpIIWWIIPPp..........',
  '..kKK..iI...pPPPPPpIWWWWyIPp..........',
  '..kK...iII..pPPPPpiIWWkkWIIp..........',
  '.......iII.pPPPPPPpiIWrkkWIp..........',
  '......iII..VPPPPPPPPiIrWWIIPPp........',
  '.....iII...VVPPPPPPPPPrrIIPPPPp.......',
  '....iII.....pPPPIIWWIIPPIIPPPPPp......',
  '...rII.....iIIIWWGGGGWWIIIIiPPp.......',
  '..rII.....iIIIWWGEEEEGWWIIIIi.........',
  '.rII.....iII..iIWGGGGWII..iIIIk.......',
  'rII......iI....iIIrrIII....iIIkK......',
  'rI.......k......iIWWII......iIkKK.....',
  '.rI.............iIWWII.......kKKKk....',
  '..rI...........pPPWWPPp.......kKKk....',
  '...rI.........pPPiWWiPPp.......kk.....',
  '....rI.......pPPiIWWIIPPp.............',
  '.....rI.....pPPiII..IIiPPp............',
  '......rI....pPiII....IIiPp............',
  '.......k...iIIII......IIIIi...........',
  '..........pPPII........IIPPp..........',
  '..........pPiII........IIiPp..........',
  '...........iIII........IIIi...........',
  '..........iIII..........IIIi..........',
  '..........kKKk..........kKKk..........',
  '.........kkkk............kkkk.........',
]

// ---------------------------------------------------------------------------
// TIED & SALUTING COMRADE (14w x 15h)
// ---------------------------------------------------------------------------

export const COMRADE_TIED: readonly string[] = [
  '....HHHHGG....',
  '...HGwwGGg....',
  '...GGGGGGg....',
  '...gSSeeSg....',
  '...gSSSSsg....',
  '...pGGGGGp....',
  '..pPKGGGGKp...',
  '..yYYYYYYYy...',
  '..pPKKKKKKp...',
  '..yYYYYYYYy...',
  '...KKLLKKk....',
  '...KKk.KKk....',
  '...GGg.GGg....',
  '..bBBb.bBBb...',
  '..bbbb.bbbb...',
]

export const COMRADE_FREED: readonly string[] = [
  '....HHHHGG.SS.',
  '...HGwwGGg.KK.',
  '...GGGGGGg.KK.',
  '...gSSeeSgKK..',
  '...gSSSSsgK...',
  '...pGGGGGG....',
  '..pPKGGGGg....',
  '..pPKKKKKk....',
  '...bBBBBbb....',
  '...KKLLKKk....',
  '...KKk.KKk....',
  '...GGg.GGg....',
  '..bBBb.bBBb...',
  '..bbbb.bbbb...',
]

export const SUPPLY_CRATE: readonly string[] = [
  'sdddddddddddddddddds',
  'dmmllllhhhhllllllmmd',
  'dlmddddddddddddddmld',
  'dlmdllhhllllhhllmdld',
  'dlmdllhhllllhhllmdld',
  'dlmddddddddddddddmld',
  'dlmdllhhllllhhllmdld',
  'dlmdllhhllllhhllmdld',
  'dlmddddddddddddddmld',
  'dmmllllhhhhllllllmmd',
  'sdddddddddddddddddds',
]
