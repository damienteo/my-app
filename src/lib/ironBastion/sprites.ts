/**
 * Offscreen-cached 16-bit pixel-art sprite rasterizer with automatic dark
 * arcade outlining and horizontal mirroring.
 *
 * Every sprite is authored as an indexed-color ASCII pixel matrix with
 * multi-tone shading (shadow / mid / highlight) inspired by classic SNK
 * run-and-gun proportions and grimdark tabletop miniatures.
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

  // Pass 1: Crisp 1px dark arcade outline around non-transparent pixels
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
// PALETTES (Grimdark Khaki/Olive Trooper, Bone-Ivory/Plum Swarm, Iron Tank)
// ---------------------------------------------------------------------------

export const TROOPER_PALETTE: Palette = {
  // Helmet & flak armor (dark olive-green 3-tone)
  g: '#2a3b24', // shadow
  G: '#435c37', // mid
  H: '#658352', // highlight
  // Brow emblem & steel accents
  w: '#e5e7eb',
  // Skin (warm shaded flesh)
  s: '#b87a52',
  S: '#dfa376',
  // Eye / visor shadow
  e: '#291c18',
  // Khaki fatigues (3-tone tan)
  k: '#7d6844',
  K: '#ad9467',
  L: '#cfb685',
  // Leather belt & boots
  b: '#1f1a18',
  B: '#3b322e',
  // Gunmetal & weapon accents
  m: '#334155',
  M: '#64748b',
  c: '#cbd5e1',
  // Weapon casing tint (overridden per weapon!)
  W: '#435c37',
  // Pack / straps
  p: '#52422d',
}

export const SWARM_PALETTE: Palette = {
  // Ridged plum/violet chitin carapace (3-tone)
  p: '#3b154d', // deep shadow
  P: '#6b277d', // mid carapace
  V: '#a251b3', // chitin highlight
  // Pale bone-ivory flesh & tendons
  i: '#b8a29f', // shadow
  I: '#e8d8d0', // mid bone
  W: '#fbf4ee', // highlight
  // Pink fleshy vents/joints
  r: '#a84b63',
  R: '#d97a8e',
  // Pitch-black talons & hooves
  k: '#1c1821',
  K: '#443c4f',
  // Glowing yellow eyes / toxic green venom
  y: '#facc15',
  g: '#4d7c0f',
  G: '#84cc16',
  E: '#d9f99d',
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
  // Riveted iron hull (3-tone gunmetal)
  d: '#27303d',
  m: '#475569',
  l: '#7b8ba1',
  h: '#cbd5e1',
  // Olive-drab armor trim
  g: '#2f412a',
  G: '#4b6340',
  // Gold insignia stripe
  y: '#b45309',
  Y: '#eab308',
  // Treads & wheels
  k: '#14171c',
  t: '#333a45',
  // Viewport glow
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
// TRENCH TROOPER SPRITES (24w x 26h) — Khaki fatigues + Olive Flak + Lasgun
// ---------------------------------------------------------------------------

export const TROOPER_RUN_1: readonly string[] = [
  '.....HHHHGG.............',
  '....HGwwGGg.............',
  '....GGGGGGg.............',
  '....gSSeeSg.............',
  '....gSSSSsg.............',
  '...ppGGGGg..............',
  '..pPHGGGGGG.............',
  '..pPKGGGGGGm............',
  '..pPKKKWGGGGWWWMmm......',
  '..pPKSWWWWWwWWMMMc......',
  '...pKKSSWWMMm...........',
  '....bBBBBbb.............',
  '....KKLLKKk.............',
  '...KKLLKKKk.............',
  '...KKk..KKk.............',
  '..KKk....KKk............',
  '..GGg....GGg............',
  '.bBBb.....bBBb..........',
  '.bbbb.....bbbb..........',
]

export const TROOPER_RUN_2: readonly string[] = [
  '.....HHHHGG.............',
  '....HGwwGGg.............',
  '....GGGGGGg.............',
  '....gSSeeSg.............',
  '....gSSSSsg.............',
  '...ppGGGGg..............',
  '..pPHGGGGGG.............',
  '..pPKGGGGGGm............',
  '..pPKKKWGGGGWWWMmm......',
  '..pPKSWWWWWwWWMMMc......',
  '...pKKSSWWMMm...........',
  '....bBBBBbb.............',
  '....KKLLKKk.............',
  '....KKLLKKk.............',
  '....kKK.KKk.............',
  '....kKK.KKk.............',
  '....gGG.GGg.............',
  '....bBBbBBb.............',
  '....bbbbbbb.............',
]

export const TROOPER_JUMP: readonly string[] = [
  '.....HHHHGG.............',
  '....HGwwGGg.............',
  '....GGGGGGg.............',
  '....gSSeeSg.............',
  '....gSSSSsg.............',
  '...ppGGGGg..............',
  '..pPHGGGGGG.............',
  '..pPKGGGGGGm............',
  '..pPKKKWGGGGWWWMmm......',
  '..pPKSWWWWWwWWMMMc......',
  '...pKKSSWWMMm...........',
  '....bBBBBbb.............',
  '...KKLLKKKk.............',
  '..KKk..KKLLk............',
  '..GGg...kGGg............',
  '.bBBb....bBBb...........',
  '.bbbb....bbbb...........',
  '........................',
  '........................',
]

export const TROOPER_CROUCH: readonly string[] = [
  '........................',
  '........................',
  '........................',
  '........................',
  '.....HHHHGG.............',
  '....HGwwGGg.............',
  '....GGGGGGg.............',
  '....gSSeeSg.............',
  '...ppSSSSsg.............',
  '..pPHGGGGGG.............',
  '..pPKGGGGGGm............',
  '..pPKKKWGGGGWWWMmm......',
  '..pPKSWWWWWwWWMMMc......',
  '...bBBBBBBmm............',
  '..KKLLKKKKk.............',
  '..KKk..KKKk.............',
  '..GGg..GGgg.............',
  '.bBBb..bBBb.............',
  '.bbbb..bbbb.............',
]

export const TROOPER_AIM_UP: readonly string[] = [
  '........Mc..............',
  '........WM..............',
  '........WW..............',
  '.....HHHWWG.............',
  '....HGwwWWg.............',
  '....GGGGWWg.............',
  '....gSSeeSg.............',
  '....gSSSSsg.............',
  '...ppGGGGg..............',
  '..pPHGGGGSS.............',
  '..pPKGGGGKK.............',
  '..pPKKKGGKk.............',
  '...pBBBBbb..............',
  '....KKLLKKk.............',
  '...KKk..KKk.............',
  '...KKk..KKk.............',
  '...GGg..GGg.............',
  '..bBBb..bBBb............',
  '..bbbb..bbbb............',
]

// ---------------------------------------------------------------------------
// CHITIN SKITTERER (24w x 16h) — Hunched pale-ivory + ridged plum carapace
// ---------------------------------------------------------------------------

export const SKITTERER_1: readonly string[] = [
  '........VVPPp...........',
  '......VVPPPPPPp.........',
  '..ppVVPPPPPPPPPp........',
  '.pPPpIIWWWWWIIPPp.......',
  'pp...iIWWWWWIIyIk.......',
  '.....iIWWrrWIIIIIk......',
  '......iIIrrIIIIkk.......',
  '.....iII...iII.kK.......',
  '....iII.....iII.k.......',
  '...iII.......iII........',
  '...kK.........kK........',
  '..kk...........kk.......',
]

export const SKITTERER_2: readonly string[] = [
  '........VVPPp...........',
  '......VVPPPPPPp.........',
  '...pVVPPPPPPPPPp........',
  '.ppPpIIWWWWWIIPPp.......',
  '.....iIWWWWWIIyIk.......',
  '.....iIWWrrWIIIIIk......',
  '......iIIrrIIIIkk.......',
  '......iII..iII.kK.......',
  '.......iII.iII..k.......',
  '......iII..iII..........',
  '......kK....kK..........',
  '.....kk......kk.........',
]

// ---------------------------------------------------------------------------
// VENOM SPITTER (22w x 22h) — Hunched carapace + glowing bio-acid sac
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

// ---------------------------------------------------------------------------
// CARAPACE BRUTE (30w x 30h) — Towering horned plum carapace + black talons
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
  '.....pPiII....IIip............',
  '.....iIII......IIIi...........',
  '....iIII........IIIi..........',
  '....kKKk........kKKk..........',
  '...kkkk..........kkkk.........',
]

export const BRUTE_2: readonly string[] = [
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
  '...kK..iIIWWWWIII.kK..........',
  '.......iIIrrWWII..............',
  '......pPPIIWWIIPPp............',
  '......pPiII..IIip.............',
  '.......iII....IIi.............',
  '.......iII....IIi.............',
  '......iIII....IIIi............',
  '......kKKk....kKKk............',
  '.....kkkk......kkkk...........',
]

// ---------------------------------------------------------------------------
// SPORE POD (20w x 22h) — Organic bio-nest with pulsing green sacs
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
// BASTION TANKETTE (38w x 24h, drawn at 1.5x -> chunky Metal Slug SV-001 look)
// ---------------------------------------------------------------------------

export const TANKETTE_BODY: readonly string[] = [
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

// ---------------------------------------------------------------------------
// DREAD CARAPACE BOSS (38w x 42h, drawn at 2x -> massive 76x84 tyrant!)
// Inspired by Image 4: horned plum crown, broad armored pauldrons, roaring
// fanged maw, 4 biomechanical arms, bone whip, scything talon, ribbed torso!
// ---------------------------------------------------------------------------

export const BOSS_TYRANT: readonly string[] = [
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

// ---------------------------------------------------------------------------
// TIED & SALUTING COMRADE (14w x 18h)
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
