import {
  getEnemyPromptDisplay,
  LOGICAL_H,
  LOGICAL_W,
  projectEnemyToScreen,
} from './engine'
import type { EnemyEntity, TypingGameState } from './types'

export const CANVAS_SCALE = 3
export const CANVAS_W = LOGICAL_W * CANVAS_SCALE
export const CANVAS_H = LOGICAL_H * CANVAS_SCALE

// 16-bit pixel sprite grids (characters map to palette colors)
const WALKER_FRAME_A = [
  '....gggg....',
  '...gGGGGg...',
  '...gRggRg...',
  '...gGGGGg...',
  '....gddg....',
  '..bbbbbbbb..',
  '.gbbBBBBbbg.',
  '.g.bBBBBb.g.',
  '...bBBBBb...',
  '...pppppp...',
  '...pp..pp...',
  '..ppp..pp...',
  '..dd....dd..',
]

const WALKER_FRAME_B = [
  '....gggg....',
  '...gGGGGg...',
  '...gRggRg...',
  '...gGGGGg...',
  '....gddg....',
  '..bbbbbbbb..',
  '.g.bBBBBbbg.',
  '..gbBBBBb.g.',
  '...bBBBBb...',
  '...pppppp...',
  '..pp....pp..',
  '..pp....ppp.',
  '.dd......dd.',
]

const RUNNER_FRAME_A = [
  '.....rrrr...',
  '....rRRRRr..',
  '....rYrrYr..',
  '....rRRRRr..',
  '..kkkkkkkk..',
  '.rkKKKKKKkr.',
  '....kKKk....',
  '...kk..kk...',
  '..kk....kk..',
  '.dd......dd.',
]

const RUNNER_FRAME_B = [
  '.....rrrr...',
  '....rRRRRr..',
  '....rYrrYr..',
  '....rRRRRr..',
  '..kkkkkkkk..',
  '..rkKKKKkr..',
  '....kKKk....',
  '....kkkk....',
  '...kk..kk...',
  '...dd..dd...',
]

const BRUTE_FRAME_A = [
  '....mmmmmm....',
  '...mMMMMMMm...',
  '...mRRmmRRm...',
  '...mMMMMMMm...',
  '..mMMMMMMMMm..',
  '.aaaaaaaaaaaa.',
  'gaAAaaaaaaAAag',
  'gaAAAAAAAAAAag',
  '.aAAAAAAAAAAa.',
  '..aaaaaaaaaa..',
  '..aaa....aaa..',
  '..aaa....aaa..',
  '.dddd....dddd.',
]

const BRUTE_FRAME_B = [
  '....mmmmmm....',
  '...mMMMMMMm...',
  '...mRRmmRRm...',
  '...mMMMMMMm...',
  '..mMMMMMMMMm..',
  '.aaaaaaaaaaaa.',
  '.gaAaaaaaaAag.',
  'gaAAAAAAAAAAag',
  '.aAAAAAAAAAAa.',
  '..aaaaaaaaaa..',
  '...aaa..aaa...',
  '..aaa....aaa..',
  '..ddd....ddd..',
]

const BAT_FRAME_A = [
  'vv..........vv',
  'vvv..pppp..vvv',
  '.vvvpPPPPpvvv.',
  '..vvpRppRpvv..',
  '...vpPPPPpv...',
  '.....pWWp.....',
]

const BAT_FRAME_B = [
  '.....pppp.....',
  '....pPPPPp....',
  '...vpRppRpv...',
  '..vvpPPPPpvv..',
  '.vvv.pWWp.vvv.',
  'vv..........vv',
]

const BOSS_FRAME_A = [
  '......YYYY......',
  '....YYyyyyYY....',
  '...dddddddddd...',
  '..ddRRRRRRRRdd..',
  '..dRRYdRRdYRRd..',
  '..dRRRRRRRRRRd..',
  '...ddWWddWWdd...',
  '.pppppppppppppp.',
  'ppPPppBBBBppPPpp',
  'ppPPpBBBBBBpPPpp',
  'p.PPpBBBBBBpPP.p',
  '..pppBBBBBBppp..',
  '...ppBBBBBBpp...',
  '...pppp..pppp...',
  '..pppp....pppp..',
  '..dddd....dddd..',
]

const BOSS_FRAME_B = [
  '......YYYY......',
  '....YYyyyyYY....',
  '...dddddddddd...',
  '..ddRRRRRRRRdd..',
  '..dRRYdRRdYRRd..',
  '..dRRRRRRRRRRd..',
  '...ddWWddWWdd...',
  '.pppppppppppppp.',
  '.ppPppBBBBppPpp.',
  'ppPPpBBBBBBpPPpp',
  'p.PPpBBBBBBpPP.p',
  '..pppBBBBBBppp..',
  '...ppBBBBBBpp...',
  '....ppp..ppp....',
  '...pppp..pppp...',
  '...ddd....ddd...',
]

const MEDKIT_SPRITE = [
  '..wwwwwwww..',
  '.wWWWWWWWWw.',
  '.wWWrrrrWWw.',
  '.wWWrrrrWWw.',
  '.wrrrrrrrrw.',
  '.wrrrrrrrrw.',
  '.wWWrrrrWWw.',
  '.wWWrrrrWWw.',
  '.wWWWWWWWWw.',
  '..wwwwwwww..',
]

const FREEZE_SPRITE = [
  '....cccc....',
  '..ccCCCCcc..',
  '.cCCWWWWCCc.',
  'cCCWCCCCWCCc',
  'cCWCCWWCCWCc',
  'cCWCCWWCCWCc',
  'cCCWCCCCWCCc',
  '.cCCWWWWCCc.',
  '..ccCCCCcc..',
  '....cccc....',
]

const PALETTE: Record<string, string> = {
  g: '#2f6b3d',
  G: '#67b96b',
  d: '#141821',
  R: '#ef4444',
  r: '#b91c1c',
  Y: '#fde047',
  y: '#ca8a04',
  b: '#1e3a5f',
  B: '#3b82f6',
  p: '#3b2454',
  P: '#7c3aed',
  k: '#27272a',
  K: '#52525b',
  m: '#4c1d95',
  M: '#8b5cf6',
  a: '#334155',
  A: '#64748b',
  v: '#312e81',
  W: '#f8fafc',
  w: '#cbd5e1',
  c: '#0284c7',
  C: '#38bdf8',
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  centerX: number,
  bottomY: number,
  scale: number,
  flashWhite: boolean,
  frozen: boolean
): void {
  const rows = grid.length
  const cols = grid[0].length
  const pxSize = Math.max(1, Math.round(scale * CANVAS_SCALE))
  const startX = Math.round(centerX * CANVAS_SCALE - (cols * pxSize) / 2)
  const startY = Math.round(bottomY * CANVAS_SCALE - rows * pxSize)

  for (let r = 0; r < rows; r++) {
    const row = grid[r]
    for (let c = 0; c < cols; c++) {
      const ch = row[c]
      if (ch === '.') continue
      if (flashWhite) {
        ctx.fillStyle = '#ffffff'
      } else if (frozen && (r + c) % 3 === 0) {
        ctx.fillStyle = '#7dd3fc'
      } else {
        ctx.fillStyle = PALETTE[ch] ?? '#ffffff'
      }
      ctx.fillRect(startX + c * pxSize, startY + r * pxSize, pxSize, pxSize)
    }
  }
}

const STARS = [
  [22, 12],
  [48, 20],
  [76, 8],
  [104, 18],
  [134, 10],
  [164, 22],
  [196, 12],
  [228, 16],
  [262, 9],
  [292, 20],
  [308, 11],
  [62, 30],
  [146, 28],
  [214, 27],
  [280, 32],
]

const TOMBSTONES = [
  { x: 34, y: 58, w: 8, h: 10 },
  { x: 86, y: 56, w: 6, h: 8 },
  { x: 230, y: 57, w: 7, h: 9 },
  { x: 282, y: 59, w: 9, h: 11 },
]

const GROUND_GRAVES = [
  { x: 26, y: 76, w: 9, h: 11, cross: true },
  { x: 284, y: 74, w: 10, h: 12, cross: false },
  { x: 16, y: 112, w: 12, h: 15, cross: false },
  { x: 290, y: 116, w: 11, h: 14, cross: true },
]

const GRASS_TUFTS = [
  [18, 66],
  [46, 86],
  [70, 72],
  [28, 128],
  [58, 140],
  [10, 94],
  [252, 70],
  [274, 88],
  [296, 68],
  [262, 134],
  [292, 142],
  [244, 108],
]

function drawDeadTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flip: boolean
): void {
  const S = CANVAS_SCALE
  const dir = flip ? -1 : 1
  ctx.fillStyle = '#0b101b'
  // Trunk
  ctx.fillRect(x * S, (y - 26) * S, 5 * S, 26 * S)
  ctx.fillRect((x - 1) * S, (y - 5) * S, 7 * S, 5 * S)
  // Gnarled branches
  ctx.fillRect((x + 2 * dir) * S, (y - 22) * S, 8 * dir * S, 3 * S)
  ctx.fillRect((x + 8 * dir) * S, (y - 27) * S, 3 * dir * S, 6 * S)
  ctx.fillRect((x - 2 * dir) * S, (y - 18) * S, -7 * dir * S, 2 * S)
  ctx.fillRect((x - 8 * dir) * S, (y - 23) * S, -2 * dir * S, 6 * S)
  ctx.fillRect((x + 1) * S, (y - 31) * S, 3 * S, 6 * S)
  // Subtle moonlit rim on trunk
  ctx.fillStyle = '#1e293b'
  ctx.fillRect((x + (flip ? 0 : 4)) * S, (y - 25) * S, S, 22 * S)
}

function drawLanternPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsed: number,
  frozen: boolean
): void {
  const S = CANVAS_SCALE
  const flicker = 0.85 + Math.sin(elapsed * 9 + x) * 0.15
  // Iron post
  ctx.fillStyle = '#1e293b'
  ctx.fillRect(x * S, (y - 20) * S, 2 * S, 20 * S)
  ctx.fillRect((x - 2) * S, (y - 20) * S, 6 * S, 2 * S)
  // Soft pixel lantern glow
  ctx.fillStyle = frozen
    ? `rgba(56, 189, 248, ${0.18 * flicker})`
    : `rgba(251, 191, 36, ${0.18 * flicker})`
  ctx.fillRect((x - 6) * S, (y - 24) * S, 14 * S, 14 * S)
  ctx.fillStyle = frozen
    ? `rgba(125, 211, 252, ${0.28 * flicker})`
    : `rgba(253, 224, 71, ${0.3 * flicker})`
  ctx.fillRect((x - 3) * S, (y - 21) * S, 8 * S, 8 * S)
  // Lantern core
  ctx.fillStyle = frozen ? '#e0f2fe' : '#fef08a'
  ctx.fillRect((x - 1) * S, (y - 18) * S, 4 * S, 4 * S)
  ctx.fillStyle = '#0f172a'
  ctx.fillRect((x - 2) * S, (y - 19) * S, 6 * S, S)
  ctx.fillRect((x - 1) * S, (y - 14) * S, 4 * S, S)
}

const backdropCache: {
  normal: HTMLCanvasElement | null
  frozen: HTMLCanvasElement | null
} = {
  normal: null,
  frozen: null,
}

function drawStaticBackdrop(
  ctx: CanvasRenderingContext2D,
  frozen: boolean
): void {
  const S = CANVAS_SCALE

  // Sky gradient bands (retro 16-bit dithering steps)
  const skyColors = ['#060812', '#090d1e', '#0e142d', '#141c3d']
  for (let i = 0; i < skyColors.length; i++) {
    ctx.fillStyle = skyColors[i]
    ctx.fillRect(0, i * 14 * S, CANVAS_W, 15 * S)
  }

  // Full moon with subtle blue-white halo
  const moonX = 258
  const moonY = 24
  ctx.fillStyle = 'rgba(23, 97, 255, 0.14)'
  ctx.fillRect((moonX - 14) * S, (moonY - 14) * S, 28 * S, 28 * S)
  ctx.fillStyle = '#e2e8f0'
  ctx.fillRect((moonX - 8) * S, (moonY - 10) * S, 16 * S, 20 * S)
  ctx.fillRect((moonX - 10) * S, (moonY - 8) * S, 20 * S, 16 * S)
  ctx.fillStyle = '#cbd5e1'
  ctx.fillRect((moonX - 5) * S, (moonY - 4) * S, 4 * S, 3 * S)
  ctx.fillRect((moonX + 2) * S, (moonY + 1) * S, 5 * S, 4 * S)

  // Distant graveyard silhouette hills
  ctx.fillStyle = '#0c1224'
  ctx.fillRect(0, 48 * S, CANVAS_W, 10 * S)
  ctx.fillRect(20 * S, 44 * S, 54 * S, 8 * S)
  ctx.fillRect(190 * S, 45 * S, 76 * S, 8 * S)

  // Horizon tombstones
  for (const t of TOMBSTONES) {
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(t.x * S, (t.y - t.h) * S, t.w * S, t.h * S)
    ctx.fillStyle = '#334155'
    ctx.fillRect((t.x + 1) * S, (t.y - t.h - 1) * S, (t.w - 2) * S, S)
  }

  // 16-bit layered graveyard turf (stepped depth bands instead of flat color)
  const turfBands = frozen
    ? ['#0b1729', '#0e1e36', '#112542', '#142c4d']
    : ['#0b131d', '#0e1824', '#111d2a', '#142331']
  const turfTop = 56
  const turfBottom = 152
  const bandH = Math.ceil((turfBottom - turfTop) / turfBands.length)
  for (let i = 0; i < turfBands.length; i++) {
    ctx.fillStyle = turfBands[i]
    ctx.fillRect(0, (turfTop + i * bandH) * S, CANVAS_W, (bandH + 1) * S)
  }

  // Pixel grass tufts / moss patches on left & right flanks
  ctx.fillStyle = frozen ? '#1d3c64' : '#182b3a'
  for (const [gx, gy] of GRASS_TUFTS) {
    ctx.fillRect(gx * S, gy * S, 4 * S, S)
    ctx.fillRect((gx + 1) * S, (gy - 1) * S, S, S)
    ctx.fillRect((gx + 3) * S, (gy - 1) * S, S, S)
  }

  // Chunky stepped 16-bit cobblestone path (zero smooth vector diagonals)
  const roadTopY = 56
  const roadBotY = 152
  const stepH = 4
  for (let y = roadTopY; y < roadBotY; y += stepH) {
    const progress = (y - roadTopY) / (roadBotY - roadTopY)
    const halfW = Math.round(36 + progress * 102)
    const leftX = Math.round(LOGICAL_W / 2 - halfW)
    const width = halfW * 2

    // Base stone row
    const rowIdx = Math.floor((y - roadTopY) / stepH)
    ctx.fillStyle = frozen
      ? rowIdx % 2 === 0
        ? '#172e4c'
        : '#142843'
      : rowIdx % 2 === 0
        ? '#1a2333'
        : '#161e2c'
    ctx.fillRect(leftX * S, y * S, width * S, stepH * S)

    // Raised stone curb blocks along both edges of the road
    ctx.fillStyle = frozen ? '#284d7a' : '#293548'
    ctx.fillRect((leftX - 3) * S, y * S, 4 * S, stepH * S)
    ctx.fillRect((leftX + width - 1) * S, y * S, 4 * S, stepH * S)
    ctx.fillStyle = frozen ? '#3b6ea5' : '#3b4a62'
    ctx.fillRect((leftX - 3) * S, y * S, 4 * S, S)
    ctx.fillRect((leftX + width - 1) * S, y * S, 4 * S, S)

    // Individual pixel cobblestone pavers across the road
    const tileW = Math.max(10, Math.round(12 + progress * 16))
    const offset = (rowIdx % 2) * Math.floor(tileW / 2)
    ctx.fillStyle = frozen ? '#1e3a5f' : '#212d42'
    for (
      let px = leftX + 4 + offset;
      px < leftX + width - tileW;
      px += tileW + 3
    ) {
      ctx.fillRect(px * S, (y + 1) * S, (tileW - 2) * S, (stepH - 2) * S)
    }
    // Mortar line between paver rows
    ctx.fillStyle = '#0b101a'
    ctx.fillRect(leftX * S, (y + stepH - 1) * S, width * S, S)
  }

  // Midground pixel scenery flanking the path (keeps center lane 100% clear for words)
  drawDeadTree(ctx, 42, 92, false)
  drawDeadTree(ctx, 274, 96, true)

  for (const g of GROUND_GRAVES) {
    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
    ctx.fillRect((g.x - 1) * S, g.y * S, (g.w + 3) * S, 2 * S)
    if (g.cross) {
      ctx.fillStyle = '#253145'
      ctx.fillRect(
        (g.x + Math.floor(g.w / 2) - 1) * S,
        (g.y - g.h) * S,
        3 * S,
        g.h * S
      )
      ctx.fillRect(g.x * S, (g.y - g.h + 3) * S, g.w * S, 3 * S)
      ctx.fillStyle = '#3b4c68'
      ctx.fillRect(
        (g.x + Math.floor(g.w / 2) - 1) * S,
        (g.y - g.h) * S,
        3 * S,
        S
      )
    } else {
      ctx.fillStyle = '#253145'
      ctx.fillRect(g.x * S, (g.y - g.h) * S, g.w * S, g.h * S)
      ctx.fillStyle = '#3b4c68'
      ctx.fillRect((g.x + 1) * S, (g.y - g.h - 1) * S, (g.w - 2) * S, 2 * S)
      ctx.fillStyle = '#111827'
      ctx.fillRect((g.x + 2) * S, (g.y - g.h + 4) * S, (g.w - 4) * S, S)
      ctx.fillRect((g.x + 2) * S, (g.y - g.h + 7) * S, (g.w - 5) * S, S)
    }
  }

  // Chunky 16-bit Stone & Iron Barricade Wall at bottom
  const barY = 152
  // Top shadow lip
  ctx.fillStyle = '#060911'
  ctx.fillRect(0, (barY - 1) * S, CANVAS_W, 2 * S)

  // Stone wall base
  ctx.fillStyle = '#161e2e'
  ctx.fillRect(0, barY * S, CANVAS_W, (LOGICAL_H - barY) * S)

  // 2 rows of beveled pixel stone bricks along the barricade
  for (let row = 0; row < 2; row++) {
    const by = barY + 4 + row * 11
    const offset = row === 1 ? 12 : 0
    for (let bx = -offset; bx < LOGICAL_W; bx += 24) {
      ctx.fillStyle = '#1e293b'
      ctx.fillRect((bx + 1) * S, by * S, 22 * S, 9 * S)
      ctx.fillStyle = '#334155'
      ctx.fillRect((bx + 1) * S, by * S, 22 * S, S)
      ctx.fillStyle = '#0f172a'
      ctx.fillRect((bx + 1) * S, (by + 8) * S, 22 * S, S)
    }
  }

  // Iron barricade railing & glowing arcane ward line along the top coping
  ctx.fillStyle = '#263348'
  ctx.fillRect(0, barY * S, CANVAS_W, 4 * S)
  ctx.fillStyle = frozen ? '#38bdf8' : '#1761FF'
  ctx.fillRect(0, (barY + 1) * S, CANVAS_W, 2 * S)

  // Vertical iron pickets / ward posts spaced across the barricade
  for (let px = 12; px < LOGICAL_W; px += 32) {
    ctx.fillStyle = '#0f172a'
    ctx.fillRect((px - 1) * S, (barY - 5) * S, 6 * S, 10 * S)
    ctx.fillStyle = '#475569'
    ctx.fillRect(px * S, (barY - 4) * S, 4 * S, 8 * S)
    // Glowing ward gem on each post
    ctx.fillStyle = frozen ? '#7dd3fc' : '#60a5fa'
    ctx.fillRect((px + 1) * S, (barY - 3) * S, 2 * S, 2 * S)
  }

  // Central pixel blaster / defense emitter where bullet tracers originate
  const midX = Math.floor(LOGICAL_W / 2)
  ctx.fillStyle = '#0f172a'
  ctx.fillRect((midX - 10) * S, (barY - 3) * S, 20 * S, 12 * S)
  ctx.fillStyle = '#334155'
  ctx.fillRect((midX - 8) * S, (barY - 1) * S, 16 * S, 9 * S)
  ctx.fillStyle = '#475569'
  ctx.fillRect((midX - 3) * S, (barY - 6) * S, 6 * S, 6 * S)
  ctx.fillStyle = frozen ? '#7dd3fc' : '#3b82f6'
  ctx.fillRect((midX - 2) * S, (barY - 5) * S, 4 * S, 2 * S)
}

function getCachedBackdrop(frozen: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const key = frozen ? 'frozen' : 'normal'
  if (backdropCache[key]) return backdropCache[key]
  const offscreen = document.createElement('canvas')
  offscreen.width = CANVAS_W
  offscreen.height = CANVAS_H
  const offCtx = offscreen.getContext('2d')
  if (!offCtx) return null
  drawStaticBackdrop(offCtx, frozen)
  backdropCache[key] = offscreen
  return offscreen
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  freezeTimer: number
): void {
  const S = CANVAS_SCALE
  const frozen = freezeTimer > 0

  const cached = getCachedBackdrop(frozen)
  if (cached) {
    ctx.drawImage(cached, 0, 0)
  } else {
    drawStaticBackdrop(ctx, frozen)
  }

  // Twinkling pixel stars
  for (let i = 0; i < STARS.length; i++) {
    const [sx, sy] = STARS[i]
    const bright = Math.sin(elapsed * 2.5 + i * 1.7) > 0.2
    ctx.fillStyle = bright ? '#e2e8f0' : '#475569'
    ctx.fillRect(sx * S, sy * S, S, S)
  }

  // Flickering graveyard gate lanterns flanking the road
  drawLanternPost(ctx, 88, 96, elapsed, frozen)
  drawLanternPost(ctx, 230, 96, elapsed, frozen)

  // Drifting pixel fog near horizon
  const fogOffset = (elapsed * 10) % LOGICAL_W
  ctx.fillStyle = frozen
    ? 'rgba(125, 211, 252, 0.12)'
    : 'rgba(148, 163, 184, 0.08)'
  for (let i = 0; i < 4; i++) {
    const fx = ((i * 92 + fogOffset) % (LOGICAL_W + 60)) - 30
    ctx.fillRect(fx * S, (54 + (i % 2) * 5) * S, 44 * S, 3 * S)
  }
}

function drawWordPlate(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyEntity,
  state: TypingGameState,
  x: number,
  y: number,
  isLocked: boolean
): void {
  const { headline, typed, remaining, meaning } = getEnemyPromptDisplay(
    enemy,
    state.mode
  )
  const shakeX =
    enemy.mistypeShake > 0 ? Math.sin(enemy.mistypeShake * 70) * 6 : 0

  const cx = Math.round(x * CANVAS_SCALE + shakeX)
  const plateY = Math.round(y * CANVAS_SCALE + 14)

  const isBoss = enemy.kind === 'boss'
  const fontSize = isBoss ? 19 : headline ? 16 : 17
  const headFontSize = isBoss ? 26 : 22
  const meaningFontSize = 12

  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
  const typedW = ctx.measureText(typed).width
  const remW = ctx.measureText(remaining).width
  const textW = typedW + remW

  let headW = 0
  if (headline) {
    ctx.font = `700 ${headFontSize}px system-ui, -apple-system, sans-serif`
    headW = ctx.measureText(headline).width
  }

  let meaningW = 0
  if (meaning) {
    ctx.font = `500 ${meaningFontSize}px system-ui, -apple-system, sans-serif`
    meaningW = ctx.measureText(meaning).width
  }

  const padX = 14
  const boxW = Math.max(textW, headW, meaningW) + padX * 2
  const hasBossBar = isBoss
  const boxH =
    12 +
    (hasBossBar ? 10 : 0) +
    (headline ? headFontSize + 5 : 0) +
    (fontSize + 4) +
    (meaning ? meaningFontSize + 5 : 0)

  // Keep label inside canvas edges
  const clampedX = Math.max(boxW / 2 + 8, Math.min(CANVAS_W - boxW / 2 - 8, cx))
  const clampedY = Math.max(24, Math.min(CANVAS_H - boxH - 8, plateY))
  const left = Math.round(clampedX - boxW / 2)

  // Dim non-locked words slightly when a target is locked so focus is effortless
  const dimmed = state.lockedEnemyId !== null && !isLocked
  ctx.save()
  ctx.globalAlpha = dimmed ? 0.55 : 1

  // Rounded dark badge
  ctx.fillStyle =
    enemy.mistypeShake > 0
      ? 'rgba(127, 29, 29, 0.94)'
      : enemy.kind === 'medkit'
        ? 'rgba(6, 78, 59, 0.92)'
        : enemy.kind === 'freeze'
          ? 'rgba(12, 74, 110, 0.92)'
          : 'rgba(9, 13, 24, 0.92)'
  ctx.strokeStyle =
    enemy.mistypeShake > 0
      ? '#f87171'
      : isLocked
        ? '#1761FF'
        : isBoss
          ? '#f43f5e'
          : enemy.kind === 'medkit'
            ? '#34d399'
            : enemy.kind === 'freeze'
              ? '#38bdf8'
              : 'rgba(148, 163, 184, 0.45)'
  ctx.lineWidth = isLocked ? 3 : 1.5
  ctx.beginPath()
  ctx.roundRect(left, clampedY, boxW, boxH, 8)
  ctx.fill()
  ctx.stroke()

  let cursorY = clampedY + 6

  // Boss multi-phrase HP bar
  if (hasBossBar) {
    const total = enemy.prompts.length
    const leftCount = total - enemy.promptIndex
    const barW = boxW - padX * 2
    const segW = (barW - (total - 1) * 4) / total
    for (let i = 0; i < total; i++) {
      ctx.fillStyle = i < leftCount ? '#f43f5e' : 'rgba(255,255,255,0.16)'
      ctx.fillRect(left + padX + i * (segW + 4), cursorY, segW, 5)
    }
    cursorY += 10
  }

  // Prominent Japanese Kanji/Kana headline for easy reading & learning
  if (headline) {
    ctx.font = `700 ${headFontSize}px system-ui, -apple-system, sans-serif`
    ctx.fillStyle = '#f8fafc'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(headline, clampedX, cursorY)
    cursorY += headFontSize + 5
  }

  // Typing prompt: typed prefix in emerald/blue, next char bright white + underline
  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  const textStartX = Math.round(clampedX - textW / 2)

  if (typed.length > 0) {
    ctx.fillStyle = '#34d399'
    ctx.fillText(typed, textStartX, cursorY)
  }

  if (remaining.length > 0) {
    const nextChar = remaining[0]
    const restChars = remaining.slice(1)
    const nextW = ctx.measureText(nextChar).width

    ctx.fillStyle = isLocked ? '#fde047' : '#f8fafc'
    ctx.fillText(nextChar, textStartX + typedW, cursorY)

    if (isLocked) {
      ctx.fillStyle = '#1761FF'
      ctx.fillRect(textStartX + typedW, cursorY + fontSize + 1, nextW, 2.5)
    }

    if (restChars.length > 0) {
      ctx.fillStyle = '#e2e8f0'
      ctx.fillText(restChars, textStartX + typedW + nextW, cursorY)
    }
  }

  // Optional short English meaning at the bottom in Japanese mode
  if (meaning) {
    cursorY += fontSize + 5
    ctx.font = `500 ${meaningFontSize}px system-ui, -apple-system, sans-serif`
    ctx.fillStyle = '#94a3b8'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(meaning, clampedX, cursorY)
  }

  ctx.restore()
}

export function renderTypingGame(
  ctx: CanvasRenderingContext2D,
  state: TypingGameState
): void {
  ctx.imageSmoothingEnabled = false
  ctx.save()

  if (state.screenShake > 0.2) {
    const sx = (Math.random() - 0.5) * state.screenShake * CANVAS_SCALE
    const sy = (Math.random() - 0.5) * state.screenShake * CANVAS_SCALE
    ctx.translate(sx, sy)
  }

  drawBackdrop(ctx, state.elapsedSeconds, state.freezeTimer)

  // Sort enemies back-to-front by depth so nearer zombies overlap farther ones
  const sorted = [...state.enemies].sort((a, b) => a.depth - b.depth)
  const projected = sorted.map((enemy) => ({
    enemy,
    pos: projectEnemyToScreen(
      enemy.lane,
      enemy.depth,
      enemy.kind === 'bat' || enemy.isPowerUp
    ),
  }))

  // 1. Draw all sprites + target reticle
  for (const { enemy, pos } of projected) {
    const frameB = Math.floor(enemy.animPhase) % 2 === 1
    const isFrozen = state.freezeTimer > 0 && !enemy.isPowerUp
    const isLocked = state.lockedEnemyId === enemy.id

    // Shadow on the ground
    if (enemy.kind !== 'bat' && !enemy.isPowerUp) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
      const sw = Math.round(14 * pos.scale * CANVAS_SCALE)
      const sh = Math.round(4 * pos.scale * CANVAS_SCALE)
      ctx.fillRect(
        Math.round(pos.x * CANVAS_SCALE - sw / 2),
        Math.round(pos.y * CANVAS_SCALE - sh / 2),
        sw,
        sh
      )
    }

    let grid = frameB ? WALKER_FRAME_B : WALKER_FRAME_A
    let extraScale = 1
    if (enemy.kind === 'runner') {
      grid = frameB ? RUNNER_FRAME_B : RUNNER_FRAME_A
      extraScale = 0.95
    } else if (enemy.kind === 'brute') {
      grid = frameB ? BRUTE_FRAME_B : BRUTE_FRAME_A
      extraScale = 1.25
    } else if (enemy.kind === 'bat') {
      grid = frameB ? BAT_FRAME_B : BAT_FRAME_A
      extraScale = 0.85
    } else if (enemy.kind === 'boss') {
      grid = frameB ? BOSS_FRAME_B : BOSS_FRAME_A
      extraScale = 1.65
    } else if (enemy.kind === 'medkit') {
      grid = MEDKIT_SPRITE
      extraScale = 0.9
    } else if (enemy.kind === 'freeze') {
      grid = FREEZE_SPRITE
      extraScale = 0.9
    }

    const bob =
      enemy.kind === 'bat' || enemy.isPowerUp
        ? Math.sin(enemy.animPhase * 1.4) * 3
        : 0

    drawSprite(
      ctx,
      grid,
      pos.x,
      pos.y + bob,
      pos.scale * extraScale,
      enemy.hitFlash > 0,
      isFrozen
    )

    // Locked target reticle
    if (isLocked) {
      const rx = Math.round(pos.x * CANVAS_SCALE)
      const ry = Math.round(
        (pos.y + bob - 10 * pos.scale * extraScale) * CANVAS_SCALE
      )
      const r = Math.round(11 * pos.scale * extraScale * CANVAS_SCALE)
      ctx.strokeStyle = '#1761FF'
      ctx.lineWidth = 3
      const corner = Math.max(8, Math.round(r * 0.4))
      ctx.beginPath()
      // Top-left
      ctx.moveTo(rx - r, ry - r + corner)
      ctx.lineTo(rx - r, ry - r)
      ctx.lineTo(rx - r + corner, ry - r)
      // Top-right
      ctx.moveTo(rx + r - corner, ry - r)
      ctx.lineTo(rx + r, ry - r)
      ctx.lineTo(rx + r, ry - r + corner)
      // Bottom-left
      ctx.moveTo(rx - r, ry + r - corner)
      ctx.lineTo(rx - r, ry + r)
      ctx.lineTo(rx - r + corner, ry + r)
      // Bottom-right
      ctx.moveTo(rx + r - corner, ry + r)
      ctx.lineTo(rx + r, ry + r)
      ctx.lineTo(rx + r, ry + r - corner)
      ctx.stroke()
    }
  }

  // 2. Bullet tracers
  for (const tracer of state.tracers) {
    ctx.strokeStyle = tracer.color
    ctx.lineWidth = 3
    ctx.globalAlpha = tracer.life / tracer.maxLife
    ctx.beginPath()
    ctx.moveTo(tracer.x0 * CANVAS_SCALE, tracer.y0 * CANVAS_SCALE)
    ctx.lineTo(tracer.x1 * CANVAS_SCALE, tracer.y1 * CANVAS_SCALE)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // 3. Pixel particles
  for (const p of state.particles) {
    ctx.fillStyle = p.color
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife)
    ctx.fillRect(
      Math.round(p.x * CANVAS_SCALE),
      Math.round(p.y * CANVAS_SCALE),
      p.size * CANVAS_SCALE,
      p.size * CANVAS_SCALE
    )
  }
  ctx.globalAlpha = 1

  // 4. Word plates (drawn after all sprites so words are always readable; locked enemy on top!)
  for (const { enemy, pos } of projected) {
    if (enemy.id === state.lockedEnemyId) continue
    drawWordPlate(ctx, enemy, state, pos.x, pos.y, false)
  }
  const lockedItem = projected.find((p) => p.enemy.id === state.lockedEnemyId)
  if (lockedItem) {
    drawWordPlate(
      ctx,
      lockedItem.enemy,
      state,
      lockedItem.pos.x,
      lockedItem.pos.y,
      true
    )
  }

  // 5. Floating score / effect text
  ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const ft of state.floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife)
    ctx.fillStyle = '#000000'
    ctx.fillText(ft.text, ft.x * CANVAS_SCALE + 2, ft.y * CANVAS_SCALE + 2)
    ctx.fillStyle = ft.color
    ctx.fillText(ft.text, ft.x * CANVAS_SCALE, ft.y * CANVAS_SCALE)
  }
  ctx.globalAlpha = 1

  // 6. Muzzle flash glow at bottom center
  if (state.muzzleFlash > 0) {
    ctx.fillStyle = 'rgba(96, 165, 250, 0.35)'
    ctx.beginPath()
    ctx.arc(CANVAS_W / 2, CANVAS_H - 18, 28, 0, Math.PI * 2)
    ctx.fill()
  }

  // 7. Wave / Boss / Power-up center banner
  if (state.banner) {
    const alpha = Math.min(1, state.banner.life * 2)
    ctx.save()
    ctx.globalAlpha = alpha
    const bannerColor =
      state.banner.tone === 'danger'
        ? '#f43f5e'
        : state.banner.tone === 'freeze'
          ? '#38bdf8'
          : state.banner.tone === 'heal'
            ? '#34d399'
            : '#1761FF'
    ctx.fillStyle = 'rgba(7, 11, 20, 0.84)'
    ctx.strokeStyle = bannerColor
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(CANVAS_W / 2 - 190, 56, 380, 52, 10)
    ctx.fill()
    ctx.stroke()

    ctx.font = '800 24px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(state.banner.text, CANVAS_W / 2, 83)
    ctx.restore()
  }

  // 8. Damage claw-slash red vignette
  if (state.damageFlash > 0) {
    ctx.fillStyle = `rgba(220, 38, 38, ${state.damageFlash * 0.36})`
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
  }

  ctx.restore()
}
