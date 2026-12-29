import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const inputPath =
  process.argv[2] ??
  (fs.existsSync('assets/raw_spritesheet.jpg')
    ? 'assets/raw_spritesheet.jpg'
    : '/Users/ksteo/.gemini/antigravity/brain/03e6c0dc-3641-43e6-8f80-69a1fb583472/.user_uploaded/media_1798506618512_fd747760.jpg')

const OUT_DIR = path.resolve('public/iron-bastion')
fs.mkdirSync(OUT_DIR, { recursive: true })

const CELL_SIZE = 64
const BASELINE_Y = 62
const MAX_SPRITE_DIM = 58

const { data, info } = await sharp(inputPath)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })

const { width: W, height: H, channels: C } = info
console.log(`Loaded raw sheet: ${W}x${H}`)

/**
 * Detect 1px grey horizontal grid lines (high proportion of grey pixels across width).
 * A grey border pixel has r,g,b in [45..135] and low saturation (max-min < 25).
 */
function isGreyBorder(r, g, b) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return min >= 42 && max <= 145 && max - min <= 28
}

const hLineRows = []
for (let y = 0; y < H; y++) {
  let greyCount = 0
  for (let x = 0; x < W; x++) {
    const idx = (y * W + x) * C
    if (isGreyBorder(data[idx], data[idx + 1], data[idx + 2])) greyCount++
  }
  if (greyCount > W * 0.55) {
    hLineRows.push(y)
  }
}

// Collapse adjacent horizontal line y's into single line centers
function clusterIndices(indices, maxGap = 3) {
  const clusters = []
  for (const v of indices) {
    const last = clusters[clusters.length - 1]
    if (!last || v - last[last.length - 1] > maxGap) {
      clusters.push([v])
    } else {
      last.push(v)
    }
  }
  return clusters.map((c) => Math.round((c[0] + c[c.length - 1]) / 2))
}

const hLines = clusterIndices(hLineRows)
console.log('Detected horizontal grid lines (y):', hLines)

// Pair horizontal lines into 6 sprite rows (each row band has height > 60px; header gaps are smaller)
const rowBands = []
for (let i = 0; i < hLines.length - 1; i++) {
  const top = hLines[i]
  const bottom = hLines[i + 1]
  const bandH = bottom - top
  if (bandH >= 60 && bandH <= 220) {
    rowBands.push({ top, bottom })
  }
}
console.log(`Detected ${rowBands.length} row bands:`, rowBands)

// Detect vertical grid lines inside the detected row bands
const vLineCols = []
for (let x = 0; x < W; x++) {
  let greyCount = 0
  let totalChecked = 0
  for (const band of rowBands) {
    for (let y = band.top + 4; y < band.bottom - 4; y += 2) {
      const idx = (y * W + x) * C
      if (isGreyBorder(data[idx], data[idx + 1], data[idx + 2])) greyCount++
      totalChecked++
    }
  }
  if (totalChecked > 0 && greyCount > totalChecked * 0.55) {
    vLineCols.push(x)
  }
}

const vLines = clusterIndices(vLineCols)
console.log('Detected vertical grid lines (x):', vLines)

const colBands = []
for (let i = 0; i < vLines.length - 1; i++) {
  const left = vLines[i]
  const right = vLines[i + 1]
  if (right - left >= 60) {
    colBands.push({ left, right })
  }
}
console.log(`Detected ${colBands.length} column bands:`, colBands)

if (rowBands.length !== 6 || colBands.length !== 8) {
  throw new Error(
    `Expected 6 rows x 8 cols, got ${rowBands.length} rows x ${colBands.length} cols`
  )
}

/**
 * Extracts a cell interior, flood-fills the dark-slate background from edges
 * while preserving black sprite outlines, trims, and normalizes onto a 64x64
 * bottom-center anchored RGBA buffer.
 */
async function extractNormalizedCell(colBand, rowBand) {
  // Strip 3px inward from detected 1px grey border to remove border + JPEG ringing
  const inset = 3
  const x0 = colBand.left + inset
  const y0 = rowBand.top + inset
  const cw = Math.max(1, colBand.right - colBand.left - inset * 2)
  const ch = Math.max(1, rowBand.bottom - rowBand.top - inset * 2)

  const cell = Buffer.alloc(cw * ch * 4)
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const srcIdx = ((y0 + y) * W + (x0 + x)) * C
      const dstIdx = (y * cw + x) * 4
      cell[dstIdx] = data[srcIdx]
      cell[dstIdx + 1] = data[srcIdx + 1]
      cell[dstIdx + 2] = data[srcIdx + 2]
      cell[dstIdx + 3] = 255
    }
  }

  // Sample background color from the 4 corners of the interior cell
  const corners = [
    0,
    (cw - 1) * 4,
    (ch - 1) * cw * 4,
    ((ch - 1) * cw + (cw - 1)) * 4,
  ]
  let bgR = 0
  let bgG = 0
  let bgB = 0
  for (const ci of corners) {
    bgR += cell[ci]
    bgG += cell[ci + 1]
    bgB += cell[ci + 2]
  }
  bgR /= 4
  bgG /= 4
  bgB /= 4

  // Flood-fill BFS from all 4 cell border edges
  const visited = new Uint8Array(cw * ch)
  const queue = new Int32Array(cw * ch)
  let head = 0
  let tail = 0

  const isBackgroundPixel = (r, g, b) => {
    const dr = r - bgR
    const dg = g - bgG
    const db = b - bgB
    const dist = Math.sqrt(dr * dr + dg * dg + db * db)
    const luma = 0.299 * r + 0.587 * g + 0.114 * b
    // Match dark-slate cell background while preserving pure-black outlines (luma < 12)
    return dist <= 26 && (luma >= 12 || dist <= 12)
  }

  const enqueueIfBg = (x, y) => {
    const p = y * cw + x
    if (visited[p]) return
    const idx = p * 4
    if (isBackgroundPixel(cell[idx], cell[idx + 1], cell[idx + 2])) {
      visited[p] = 1
      queue[tail++] = p
    }
  }

  for (let x = 0; x < cw; x++) {
    enqueueIfBg(x, 0)
    enqueueIfBg(x, ch - 1)
  }
  for (let y = 0; y < ch; y++) {
    enqueueIfBg(0, y)
    enqueueIfBg(cw - 1, y)
  }

  while (head < tail) {
    const p = queue[head++]
    const px = p % cw
    const py = (p - px) / cw
    cell[p * 4 + 3] = 0

    if (px > 0) enqueueIfBg(px - 1, py)
    if (px < cw - 1) enqueueIfBg(px + 1, py)
    if (py > 0) enqueueIfBg(px, py - 1)
    if (py < ch - 1) enqueueIfBg(px, py + 1)
  }

  // Also clear enclosed interior background pockets (e.g. between legs) that match exact slate bg
  for (let i = 0; i < cw * ch; i++) {
    if (cell[i * 4 + 3] === 0) continue
    const r = cell[i * 4]
    const g = cell[i * 4 + 1]
    const b = cell[i * 4 + 2]
    const dr = r - bgR
    const dg = g - bgG
    const db = b - bgB
    const dist = Math.sqrt(dr * dr + dg * dg + db * db)
    // Tighter tolerance inside sprite so dark clothing/outlines are never eaten
    if (dist <= 13 && b > r + 4) {
      cell[i * 4 + 3] = 0
    }
  }

  // Find tight bounding box of remaining opaque sprite pixels
  let minX = cw
  let minY = ch
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (cell[(y * cw + x) * 4 + 3] > 0) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return sharp({
      create: {
        width: CELL_SIZE,
        height: CELL_SIZE,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer()
  }

  const cropW = maxX - minX + 1
  const cropH = maxY - minY + 1

  // Scale cleanly to fit inside MAX_SPRITE_DIM x MAX_SPRITE_DIM while keeping aspect ratio
  const scale = Math.min(1, MAX_SPRITE_DIM / cropW, MAX_SPRITE_DIM / cropH)
  const targetW = Math.max(1, Math.round(cropW * scale))
  const targetH = Math.max(1, Math.round(cropH * scale))

  const spritePng = await sharp(cell, {
    raw: { width: cw, height: ch, channels: 4 },
  })
    .extract({ left: minX, top: minY, width: cropW, height: cropH })
    .resize(targetW, targetH, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer()

  // Anchor at bottom-center (x = 32 - w/2, y = BASELINE_Y - h)
  const left = Math.max(0, Math.round((CELL_SIZE - targetW) / 2))
  const top = Math.max(0, BASELINE_Y - targetH)

  return sharp({
    create: {
      width: CELL_SIZE,
      height: CELL_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: spritePng, left, top }])
    .png()
    .toBuffer()
}

// Build Player sheet (Rows 0..4 => 8x5 grid of 64x64)
const playerComposites = []
for (let r = 0; r < 5; r++) {
  for (let c = 0; c < 8; c++) {
    const frameBuf = await extractNormalizedCell(colBands[c], rowBands[r])
    playerComposites.push({
      input: frameBuf,
      left: c * CELL_SIZE,
      top: r * CELL_SIZE,
    })
  }
}

const playerSheetPath = path.join(OUT_DIR, 'player_sheet.png')
await sharp({
  create: {
    width: CELL_SIZE * 8,
    height: CELL_SIZE * 5,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(playerComposites)
  .png({ compressionLevel: 9 })
  .toFile(playerSheetPath)

// Build Purple Scavenger Drone sheet (Row 5 => 8x1 strip of 64x64)
const droneComposites = []
for (let c = 0; c < 8; c++) {
  const frameBuf = await extractNormalizedCell(colBands[c], rowBands[5])
  droneComposites.push({
    input: frameBuf,
    left: c * CELL_SIZE,
    top: 0,
  })
}

const droneSheetPath = path.join(OUT_DIR, 'drone_sheet.png')
await sharp({
  create: {
    width: CELL_SIZE * 8,
    height: CELL_SIZE,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(droneComposites)
  .png({ compressionLevel: 9 })
  .toFile(droneSheetPath)

// Write JSON frame map
const manifest = {
  frameWidth: CELL_SIZE,
  frameHeight: CELL_SIZE,
  anchor: { x: CELL_SIZE / 2, y: BASELINE_Y },
  player: {
    sheet: '/iron-bastion/player_sheet.png',
    cols: 8,
    rows: 5,
    animations: {
      idle: { row: 0, frames: [0, 1, 2, 3, 4, 5] },
      run: { row: 1, frames: [0, 1, 2, 3, 4, 5, 6, 7] },
      runShoot: { row: 2, frames: [0, 1, 2] },
      aimUpDiag: { row: 2, frames: [3, 4] },
      aimUp: { row: 2, frames: [5] },
      jumpShootDown: { row: 2, frames: [6] },
      crouchShoot: { row: 2, frames: [7] },
      jumpAnticipation: { row: 3, frames: [0] },
      jumpAir: { row: 3, frames: [1, 2, 3] },
      land: { row: 3, frames: [4] },
      crouch: { row: 3, frames: [5, 6] },
      prone: { row: 3, frames: [7] },
      grenade: { row: 4, frames: [0, 1] },
      melee: { row: 4, frames: [2, 3] },
      binoculars: { row: 4, frames: [4] },
      hit: { row: 4, frames: [5, 6] },
      death: { row: 4, frames: [7] },
    },
  },
  drone: {
    sheet: '/iron-bastion/drone_sheet.png',
    cols: 8,
    rows: 1,
    animations: {
      walk: { row: 0, frames: [0, 1, 2, 3] },
      lunge: { row: 0, frames: [4, 5] },
      hit: { row: 0, frames: [6] },
      destroyed: { row: 0, frames: [7] },
    },
  },
}

const manifestPath = path.join(OUT_DIR, 'sprites_manifest.json')
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')

console.log(
  `Saved player_sheet.png (${(fs.statSync(playerSheetPath).size / 1024).toFixed(1)} KB), ` +
    `drone_sheet.png (${(fs.statSync(droneSheetPath).size / 1024).toFixed(1)} KB), and sprites_manifest.json`
)
