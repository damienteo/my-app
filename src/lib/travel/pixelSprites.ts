/**
 * Hand-crafted 16-bit SNES/GBA RPG overworld pixel sprites drawn directly onto
 * the logical pixel grid (1 logical pixel = 1 pixel unit before scaling).
 */

type PixelMatrix = readonly string[]

const PALETTE: Record<string, string> = {
  '.': '',
  k: '#111827', // crisp dark outline
  g: '#4ade80', // bright grass/leaf highlight
  G: '#22c55e', // mid leaf green
  d: '#15803d', // dark leaf shadow
  p: '#166534', // deep pine green
  b: '#92400e', // wood / mountain mid
  B: '#78350f', // dark wood / mountain shadow
  t: '#b45309', // mountain highlight
  w: '#f8fafc', // snow / cloud white
  c: '#dbeafe', // cloud / snow light blue
  C: '#93c5fd', // cloud shadow blue
  s: '#64748b', // hull / rock grey
  S: '#334155', // dark slate
  r: '#ef4444', // red accent (plane tail / ship stripe)
  a: '#38bdf8', // shallow aqua wave
}

const TREE_SPRITE: PixelMatrix = [
  '..kkk..',
  '.kgGGk.',
  'kgGGGdk',
  'kGGdddk',
  '.kdddk.',
  '..kbk..',
  '..kBk..',
]

const PINE_SPRITE: PixelMatrix = [
  '...k...',
  '..kgk..',
  '.kgGdk.',
  '..kGk..',
  '.kGddk.',
  'kGdpddk',
  '..kBk..',
]

const MOUNTAIN_SPRITE: PixelMatrix = [
  '....kkk....',
  '...kwwwk...',
  '..kwcccwk..',
  '.ktbbbbbBk.',
  'ktbbbbbbBBk',
  'kbbbbbbbbBk',
  'kkkkkkkkkkk',
]

const FUJI_SPRITE: PixelMatrix = [
  '.....kkkk.....',
  '....kwwwwk....',
  '...kwwccwwk...',
  '..kwwcwwcwwk..',
  '.kssSSSSSSssk.',
  'kssSSSSSSSSSSk',
  'kkkkkkkkkkkkkk',
]

const CACTUS_SPRITE: PixelMatrix = [
  '..kk..',
  'k.kGk.',
  'kGkGk.',
  'kGGdkk',
  '.kGdkG',
  '..kdk.',
  '..kdk.',
]

const CLOUD_SPRITE: PixelMatrix = [
  '....kkkkkk.....',
  '..kkwwwwwwkk...',
  '.kwwwwwwwwwwk..',
  'kwwwwwwwwwwwwk.',
  'kwwccccccccwwk.',
  '.kCCCCCCCCCCk..',
  '..kkkkkkkkkk...',
]

const SHIP_SPRITE: PixelMatrix = [
  '....k.k....',
  '...kwwwk...',
  '..kwwrwwk..',
  'ksssssssssk',
  '.kSSSSSSSk.',
  '..aaaaaaa..',
]

const PLANE_SPRITE: PixelMatrix = [
  '....k......',
  '...kwwk....',
  'kkkwwwwkk..',
  'krrwwwwwwk.',
  'kkkwwwwkk..',
  '...kwwk....',
  '....k......',
]

function drawMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: PixelMatrix,
  x: number,
  y: number,
  scale: number
) {
  const startX = Math.round(x - matrix[0].length / 2)
  const startY = Math.round(y - matrix.length / 2)

  for (let row = 0; row < matrix.length; row++) {
    const line = matrix[row]
    for (let col = 0; col < line.length; col++) {
      const key = line[col]
      const color = PALETTE[key]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect((startX + col) * scale, (startY + row) * scale, scale, scale)
    }
  }
}

export function drawPixelTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  drawMatrix(ctx, TREE_SPRITE, x, y, scale)
}

export function drawPixelPine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  drawMatrix(ctx, PINE_SPRITE, x, y, scale)
}

export function drawPixelMountain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  drawMatrix(ctx, MOUNTAIN_SPRITE, x, y, scale)
}

export function drawPixelFuji(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  drawMatrix(ctx, FUJI_SPRITE, x, y, scale)
}

export function drawPixelCactus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  drawMatrix(ctx, CACTUS_SPRITE, x, y, scale)
}

export function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  drawMatrix(ctx, CLOUD_SPRITE, x, y, scale)
}

export function drawPixelShip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  drawMatrix(ctx, SHIP_SPRITE, x, y, scale)
}

export function drawPixelPlane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  drawMatrix(ctx, PLANE_SPRITE, x, y, scale)
}

export function drawPixelWave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color = '#3b82f6'
) {
  ctx.fillStyle = color
  ctx.fillRect(x * scale, y * scale, scale * 2, scale)
  ctx.fillRect((x + 2) * scale, (y + 1) * scale, scale * 2, scale)
  ctx.fillRect((x + 4) * scale, y * scale, scale * 2, scale)
}
