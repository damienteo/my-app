import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const UPLOAD_DIR =
  '/Users/ksteo/.gemini/antigravity/brain/03e6c0dc-3641-43e6-8f80-69a1fb583472/.user_uploaded'
const OUT_DIR = path.resolve('public/iron-bastion')
fs.mkdirSync(OUT_DIR, { recursive: true })

const SOURCES = {
  player: path.join(UPLOAD_DIR, 'media_1798507942806_07a2210b.jpg'),
  swarm: path.join(UPLOAD_DIR, 'media_1798507942800_3e0c6212.jpg'),
  heretics: path.join(UPLOAD_DIR, 'media_1798507942761_11847cdf.jpg'),
  bosses: path.join(UPLOAD_DIR, 'media_1798507942781_216d700e.jpg'),
  vfx: path.join(UPLOAD_DIR, 'media_1798509669001_42fa4d85.jpg'),
  comrade: path.join(UPLOAD_DIR, 'media_1798509669001_72bf440e.jpg'),
  props: path.join(UPLOAD_DIR, 'media_1798509669014_c969e511.jpg'),
  backdropL2: path.join(UPLOAD_DIR, 'media_1798509669027_56f224ed.jpg'),
  hud: path.join(UPLOAD_DIR, 'media_1798511792789_cf271267.jpg'),
  tiles: path.join(UPLOAD_DIR, 'media_1798511792796_61ecc818.jpg'),
  tank: path.join(UPLOAD_DIR, 'media_1798511792799_43c6755d.jpg'),
  playerWeapons: path.join(UPLOAD_DIR, 'media_1798511793057_e82fb49c.jpg'),
  backdropL1Jungle: path.join(UPLOAD_DIR, 'media_1798519672436_c47629f0.jpg'),
  jungleTiles: path.join(UPLOAD_DIR, 'media_1798519672417_5748cd89.jpg'),
  chaosProps: path.join(UPLOAD_DIR, 'media_1798519672406_46e69698.jpg'),
  playerExtra: path.join(UPLOAD_DIR, 'media_1798519672405_ff50801a.jpg'),
  backdropL3Void: path.join(UPLOAD_DIR, 'media_1798525582142_f14b448c.jpg'),
  voidTiles: path.join(UPLOAD_DIR, 'media_1798520553835_280ddd93.jpg'),
  arcane: path.join(UPLOAD_DIR, 'media_1798520553914_3935929a.jpg'),
  boss3: path.join(UPLOAD_DIR, 'media_1798520553854_35ad0f0c.jpg'),
  walker: path.join(UPLOAD_DIR, 'media_1798520570584_e69602e2.jpg'),
  plasmaCover: path.join(UPLOAD_DIR, 'media_1798520570574_8487da0a.jpg'),
  backdropL4Hell: path.join(UPLOAD_DIR, 'media_1798520582475_0917dd02.jpg'),
  hellTiles: path.join(UPLOAD_DIR, 'media_1798520582422_2cc5ef98.jpg'),
  bloodLegion: path.join(UPLOAD_DIR, 'media_1798520582453_080d9db7.jpg'),
  boss4: path.join(UPLOAD_DIR, 'media_1798522851929_7a2dccc7.jpg'),
  backdropL5Homeworld: path.join(UPLOAD_DIR, 'media_1798525582133_8c851369.jpg'),
  homeworldTiles: path.join(UPLOAD_DIR, 'media_1798522564383_191682cf.jpg'),
  bastionUnits: path.join(UPLOAD_DIR, 'media_1798520651441_a57fdf94.jpg'),
  boss5: path.join(UPLOAD_DIR, 'media_1798522820391_f19478eb.jpg'),
  allies: path.join(UPLOAD_DIR, 'media_1798522905944_5d85173f.jpg'),
  daemons: path.join(UPLOAD_DIR, 'media_1798522082554_fe70f6fa.jpg'),
  playerWeaponsExtra: path.join(UPLOAD_DIR, 'media_1798522265372_d5b31ab4.jpg'),
  hazardsBarricades: path.join(UPLOAD_DIR, 'media_1798522265385_179a7ff0.jpg'),
  vehiclesAim: path.join(UPLOAD_DIR, 'media_1798522265388_0f536a30.jpg'),
  vfxExtra: path.join(UPLOAD_DIR, 'media_1798522265392_f161a2b2.jpg'),
  backdropPlague: path.join(UPLOAD_DIR, 'media_1798524085756_f5360b5e.jpg'),
  plagueTiles: path.join(UPLOAD_DIR, 'media_1798524085727_7a7c613f.jpg'),
  plagueUnits: path.join(UPLOAD_DIR, 'media_1798524085790_7573a1f3.jpg'),
  bossPlague: path.join(UPLOAD_DIR, 'media_1798524085733_3a2c14d9.jpg'),
  playerCrouchWalk: path.join(UPLOAD_DIR, 'media_1798524085736_83af4887.jpg'),
  ipSafePolish: path.join(UPLOAD_DIR, 'media_1798524085784_3e4fd7bc.jpg'),
  ambientBackdropFx: path.join(UPLOAD_DIR, 'media_1798525170590_e615ff06.jpg'),
  bossLeapSlams: path.join(UPLOAD_DIR, 'media_1798525170593_8e3ec654.jpg'),
  playerJumpLegs: path.join(UPLOAD_DIR, 'media_1798525170599_7df41c2d.jpg'),
  playerMeleeGrenade: path.join(UPLOAD_DIR, 'media_1798525170608_7b4ebb65.jpg'),
  playerHitDeath: path.join(UPLOAD_DIR, 'media_1798525170615_72569b74.jpg'),
  cleanSafeFloors: path.join(UPLOAD_DIR, 'media_1798527222022_8032b721.jpg'),
  landmarkProps: path.join(UPLOAD_DIR, 'media_1798527222023_bd6cea7e.jpg'),
  comradeFall: path.join(UPLOAD_DIR, 'media_1798529797942_31aad8b3.jpg'),
  boss456Telegraphs: path.join(UPLOAD_DIR, 'media_1798538483277_1a26a9fc.jpg'),
  transitionSetpieces: path.join(UPLOAD_DIR, 'media_1798540125880_ef214b3b.jpg'),
}

/**
 * Detect thin light-grey grid lines.
 */
function isGreyBorder(r, g, b) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return min >= 52 && max <= 175 && max - min <= 34
}

function clusterIndices(indices, maxGap = 4) {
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

/**
 * Detects an exact (expectedCols x expectedRows) grid, falling back to even
 * division if outer border lines sit on the image edges.
 */
function detectGrid(
  data,
  W,
  H,
  C,
  expectedCols,
  expectedRows,
  forceUniform = false
) {
  if (forceUniform) {
    const rowStep = H / expectedRows
    const colStep = W / expectedCols
    return {
      rowBands: Array.from({ length: expectedRows }, (_, i) => ({
        start: Math.round(i * rowStep),
        end: Math.round((i + 1) * rowStep),
      })),
      colBands: Array.from({ length: expectedCols }, (_, i) => ({
        start: Math.round(i * colStep),
        end: Math.round((i + 1) * colStep),
      })),
    }
  }
  const hCandidates = []
  for (let y = 0; y < H; y++) {
    let greyCount = 0
    for (let x = 0; x < W; x += 2) {
      const idx = (y * W + x) * C
      if (isGreyBorder(data[idx], data[idx + 1], data[idx + 2])) greyCount++
    }
    if (greyCount > (W / 2) * 0.5) hCandidates.push(y)
  }

  let hLines = clusterIndices(hCandidates)
  // Filter out tiny margin strips (< 60px)
  const buildBands = (lines, total, expected) => {
    // If the detected lines already bound exactly `expected` interior bands (e.g. a centered 8x1 strip), use them directly!
    if (lines.length === expected + 1) {
      const exact = []
      for (let i = 0; i < lines.length - 1; i++) {
        exact.push({ start: lines[i], end: lines[i + 1] })
      }
      if (exact.every((b) => b.end - b.start >= 60)) return exact
    }
    const pts = [...lines]
    if (pts.length === 0 || pts[0] > 20) pts.unshift(0)
    if (pts[pts.length - 1] < total - 20) pts.push(total - 1)
    const bands = []
    for (let i = 0; i < pts.length - 1; i++) {
      if (pts[i + 1] - pts[i] >= Math.floor((total / expected) * 0.55)) {
        bands.push({ start: pts[i], end: pts[i + 1] })
      }
    }
    if (bands.length === expected) return bands
    // Fallback to uniform division
    const step = total / expected
    return Array.from({ length: expected }, (_, i) => ({
      start: Math.round(i * step),
      end: Math.round((i + 1) * step),
    }))
  }

  const rowBands = buildBands(hLines, H, expectedRows)

  const vCandidates = []
  for (let x = 0; x < W; x++) {
    let greyCount = 0
    let checked = 0
    for (const rb of rowBands) {
      for (let y = rb.start + 6; y < rb.end - 6; y += 2) {
        const idx = (y * W + x) * C
        if (isGreyBorder(data[idx], data[idx + 1], data[idx + 2])) greyCount++
        checked++
      }
    }
    if (checked > 0 && greyCount > checked * 0.5) vCandidates.push(x)
  }
  const vLines = clusterIndices(vCandidates)
  const colBands = buildBands(vLines, W, expectedCols)

  return { rowBands, colBands }
}

/**
 * Extracts raw RGBA cell interior and removes flat dark slate background via
 * edge flood-fill (preserving black pixel-art outlines).
 */
function cleanCell(data, W, C, colBand, rowBand) {
  const inset = 4
  const x0 = colBand.start + inset
  const y0 = rowBand.start + inset
  const cw = Math.max(1, colBand.end - colBand.start - inset * 2)
  const ch = Math.max(1, rowBand.end - rowBand.start - inset * 2)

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

  // Sample background from top corners first (bottom corners often contain grounded props!)
  const topLeft = 0
  const topRight = (cw - 1) * 4
  const botLeft = (ch - 1) * cw * 4
  const botRight = ((ch - 1) * cw + (cw - 1)) * 4
  const topR = (cell[topLeft] + cell[topRight]) / 2
  const topG = (cell[topLeft + 1] + cell[topRight + 1]) / 2
  const topB = (cell[topLeft + 2] + cell[topRight + 2]) / 2
  const corners = [topLeft, topRight]
  for (const ci of [botLeft, botRight]) {
    const dr = cell[ci] - topR
    const dg = cell[ci + 1] - topG
    const db = cell[ci + 2] - topB
    if (Math.sqrt(dr * dr + dg * dg + db * db) < 30) {
      corners.push(ci)
    }
  }
  let bgR = 0
  let bgG = 0
  let bgB = 0
  for (const ci of corners) {
    bgR += cell[ci]
    bgG += cell[ci + 1]
    bgB += cell[ci + 2]
  }
  bgR /= corners.length
  bgG /= corners.length
  bgB /= corners.length

  const visited = new Uint8Array(cw * ch)
  const queue = new Int32Array(cw * ch)
  let head = 0
  let tail = 0

  const isBg = (r, g, b) => {
    const dr = r - bgR
    const dg = g - bgG
    const db = b - bgB
    const dist = Math.sqrt(dr * dr + dg * dg + db * db)
    const luma = 0.299 * r + 0.587 * g + 0.114 * b
    return dist <= 26 && (luma >= 12 || dist <= 12)
  }

  const enqueue = (x, y) => {
    const p = y * cw + x
    if (visited[p]) return
    const idx = p * 4
    if (isBg(cell[idx], cell[idx + 1], cell[idx + 2])) {
      visited[p] = 1
      queue[tail++] = p
    }
  }

  for (let x = 0; x < cw; x++) {
    enqueue(x, 0)
    enqueue(x, ch - 1)
  }
  for (let y = 0; y < ch; y++) {
    enqueue(0, y)
    enqueue(cw - 1, y)
  }

  while (head < tail) {
    const p = queue[head++]
    const px = p % cw
    const py = (p - px) / cw
    cell[p * 4 + 3] = 0
    if (px > 0) enqueue(px - 1, py)
    if (px < cw - 1) enqueue(px + 1, py)
    if (py > 0) enqueue(px, py - 1)
    if (py < ch - 1) enqueue(px, py + 1)
  }

  // Clear tiny enclosed pockets of exact slate background (between legs/arms)
  for (let i = 0; i < cw * ch; i++) {
    if (cell[i * 4 + 3] === 0) continue
    const r = cell[i * 4]
    const g = cell[i * 4 + 1]
    const b = cell[i * 4 + 2]
    const dr = r - bgR
    const dg = g - bgG
    const db = b - bgB
    const dist = Math.sqrt(dr * dr + dg * dg + db * db)
    if (dist <= 13 && b >= r + 4) {
      cell[i * 4 + 3] = 0
    }
  }

  // Tight bounding box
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
    return { cell, cw, ch, empty: true, minX: 0, minY: 0, cropW: 0, cropH: 0 }
  }

  return {
    cell,
    cw,
    ch,
    empty: false,
    minX,
    minY,
    cropW: maxX - minX + 1,
    cropH: maxY - minY + 1,
  }
}

/**
 * Computes the horizontal center of opaque pixels within a vertical band
 * (`bandMode: 'top'` for legs waist, `'bottom'` for torso waist, `'center'` for full body).
 */
function measureAnchorX(cleaned, bandMode) {
  if (cleaned.empty || bandMode === 'center') {
    return cleaned.cropW / 2
  }
  const bandH = Math.max(4, Math.round(cleaned.cropH * 0.14))
  const yStart =
    bandMode === 'top'
      ? cleaned.minY
      : Math.max(cleaned.minY, cleaned.minY + cleaned.cropH - bandH)
  const yEnd =
    bandMode === 'top'
      ? Math.min(cleaned.minY + cleaned.cropH - 1, cleaned.minY + bandH - 1)
      : cleaned.minY + cleaned.cropH - 1

  let sumX = 0
  let count = 0
  for (let y = yStart; y <= yEnd; y++) {
    for (let x = cleaned.minX; x < cleaned.minX + cleaned.cropW; x++) {
      if (cleaned.cell[(y * cleaned.cw + x) * 4 + 3] > 0) {
        sumX += x - cleaned.minX
        count++
      }
    }
  }
  return count > 0 ? sumX / count : cleaned.cropW / 2
}

/**
 * Renders a cleaned cell onto a square (cellSize x cellSize) transparent PNG
 * at a uniform `scale`, anchored bottom-center at `baselineY` (with optional
 * waist-X alignment so decoupled legs and torso dock with 0px horizontal drift).
 */
async function renderNormalizedCell(
  cleaned,
  cellSize,
  baselineY,
  scale,
  bandMode = 'center',
  vAnchor = 'bottom'
) {
  if (cleaned.empty) {
    return {
      buf: await sharp({
        create: {
          width: cellSize,
          height: cellSize,
          channels: 4,
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
      })
        .png()
        .toBuffer(),
      topY: baselineY,
      height: 0,
    }
  }

  const targetW = Math.min(
    cellSize - 2,
    Math.max(1, Math.round(cleaned.cropW * scale))
  )
  const targetH = Math.min(
    vAnchor === 'center' ? cellSize - 2 : baselineY,
    Math.max(1, Math.round(cleaned.cropH * scale))
  )

  const spritePng = await sharp(cleaned.cell, {
    raw: { width: cleaned.cw, height: cleaned.ch, channels: 4 },
  })
    .extract({
      left: cleaned.minX,
      top: cleaned.minY,
      width: cleaned.cropW,
      height: cleaned.cropH,
    })
    .resize(targetW, targetH, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer()

  const anchorLocalX = measureAnchorX(cleaned, bandMode) * (targetW / cleaned.cropW)
  const rawLeft = Math.round(cellSize / 2 - anchorLocalX)
  const left = Math.max(0, Math.min(cellSize - targetW, rawLeft))
  const top =
    vAnchor === 'center'
      ? Math.max(0, Math.round((cellSize - targetH) / 2))
      : Math.max(0, baselineY - targetH)

  const buf = await sharp({
    create: {
      width: cellSize,
      height: cellSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: spritePng, left, top }])
    .png()
    .toBuffer()

  return { buf, topY: top, height: targetH }
}

/**
 * Process a sheet with per-group uniform scaling so walk/idle/death/2-layer
 * frames keep exact relative proportions.
 */
async function processSheet({
  srcPath,
  outName,
  cols,
  rows,
  cellSize,
  baselineY,
  maxDim,
  scaleGroups,
  getBandMode,
  getVAnchor,
  forceUniform = false,
}) {
  const { data, info } = await sharp(srcPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width: W, height: H, channels: C } = info
  const { rowBands, colBands } = detectGrid(
    data,
    W,
    H,
    C,
    cols,
    rows,
    forceUniform
  )
  console.log(
    `[${outName}] ${W}x${H} -> ${colBands.length}x${rowBands.length} grid`
  )

  // Clean all cells first
  const cleanedGrid = []
  for (let r = 0; r < rows; r++) {
    const rowArr = []
    for (let c = 0; c < cols; c++) {
      rowArr.push(cleanCell(data, W, C, colBands[c], rowBands[r]))
    }
    cleanedGrid.push(rowArr)
  }

  // Compute uniform scale per scaleGroup
  const cellScale = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 1)
  )
  for (const group of scaleGroups) {
    let maxW = 1
    let maxH = 1
    for (const [r, c] of group) {
      const cell = cleanedGrid[r][c]
      if (!cell.empty) {
        if (cell.cropW > maxW) maxW = cell.cropW
        if (cell.cropH > maxH) maxH = cell.cropH
      }
    }
    const uniformScale = Math.min(1, maxDim / maxW, maxDim / maxH)
    for (const [r, c] of group) {
      cellScale[r][c] = uniformScale
    }
  }

  const composites = []
  const metaGrid = []
  for (let r = 0; r < rows; r++) {
    const metaRow = []
    for (let c = 0; c < cols; c++) {
      const bandMode = getBandMode ? getBandMode(r, c) : 'center'
      const vAnchor = getVAnchor ? getVAnchor(r, c) : 'bottom'
      const { buf, topY, height } = await renderNormalizedCell(
        cleanedGrid[r][c],
        cellSize,
        baselineY,
        cellScale[r][c],
        bandMode,
        vAnchor
      )
      composites.push({
        input: buf,
        left: c * cellSize,
        top: r * cellSize,
      })
      metaRow.push({ topY, height })
    }
    metaGrid.push(metaRow)
  }

  const outPath = path.join(OUT_DIR, outName)
  await sharp({
    create: {
      width: cellSize * cols,
      height: cellSize * rows,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ lossless: true, effort: 6 })
    .toFile(outPath)

  const kb = (fs.statSync(outPath).size / 1024).toFixed(1)
  console.log(`  -> Saved ${outName} (${cellSize * cols}x${cellSize * rows}, ${kb} KB)`)
  return metaGrid
}

const allCells = (rows, cols) => {
  const list = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) list.push([r, c])
  }
  return list
}

const rowRange = (r, cStart, cEnd) => {
  const list = []
  for (let c = cStart; c <= cEnd; c++) list.push([r, c])
  return list
}

// 1. Player 2-Layer Sheet (ALL 32 cells share ONE uniform scale AND waist-X alignment!)
const playerMeta = await processSheet({
  srcPath: SOURCES.player,
  outName: 'player_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  scaleGroups: [allCells(4, 8)],
  getBandMode: (r, c) => {
    if (r === 0 || (r === 1 && c <= 2)) return 'top' // Legs: align top waist band to x=32
    if (r === 2 || r === 3) return 'bottom' // Torso: align bottom waist band to x=32
    return 'center' // Full-body specials
  },
})

// 2. Level 1 Alien Swarm + Comrade Sheet (uniform scale per entity row/half-row)
await processSheet({
  srcPath: SOURCES.swarm,
  outName: 'swarm_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  scaleGroups: [
    rowRange(0, 0, 7), // Bio-Skitterer
    rowRange(1, 0, 7), // Bio-Spitter
    rowRange(2, 0, 7), // Chitin Brute
    rowRange(3, 0, 3), // Spore Pod
    rowRange(3, 4, 7), // Rescued Comrade POW
  ],
})

// 3. Level 2 Heretic Legion + Bastion Tankette Sheet
await processSheet({
  srcPath: SOURCES.heretics,
  outName: 'heretics_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  scaleGroups: [
    rowRange(0, 0, 7), // Ash Zealot Charger
    rowRange(1, 0, 7), // Ash Zealot Gunner
    rowRange(2, 0, 7), // Traitor Legionnaire
    rowRange(3, 0, 3), // Warp Brazier
    rowRange(3, 4, 7), // Bastion Tankette
  ],
})

// 4. Bosses Sheet (96x96 cells for crisp arcade boss detail)
await processSheet({
  srcPath: SOURCES.bosses,
  outName: 'bosses_sheet.webp',
  cols: 6,
  rows: 2,
  cellSize: 96,
  baselineY: 93,
  maxDim: 88,
  scaleGroups: [
    rowRange(0, 0, 5), // Dread Carapace (Level 1 Boss)
    rowRange(1, 0, 5), // Iron Abomination (Level 2 Boss)
  ],
})

// 5. VFX, Projectiles, Explosions & Pickups Sheet (8x4, 48x48 center-anchored)
await processSheet({
  srcPath: SOURCES.vfx,
  outName: 'vfx_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 48,
  baselineY: 46,
  maxDim: 44,
  scaleGroups: [
    rowRange(0, 0, 1), // Las bolt
    rowRange(0, 2, 3), // Heavy bullet
    rowRange(0, 4, 5), // Melta orb
    rowRange(0, 6, 7), // Krak rocket
    rowRange(1, 0, 1), // Frag grenade
    rowRange(1, 2, 3), // Tank shell
    rowRange(1, 4, 5), // Bio acid
    rowRange(1, 6, 7), // Heretic bolt
    rowRange(2, 0, 5), // 6-frame explosion
    rowRange(2, 6, 7), // Impact sparks
    rowRange(3, 0, 1), // Supply crates
    rowRange(3, 2, 7), // Pickup badges
  ],
  getVAnchor: (r) => (r <= 2 ? 'center' : 'bottom'),
})

// 6. Rescued Comrade POW Clean Strip (8x1, 64x64 bottom-center)
await processSheet({
  srcPath: SOURCES.comrade,
  outName: 'comrade_sheet.webp',
  cols: 8,
  rows: 1,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  scaleGroups: [allCells(1, 8)],
})

// 7. Battlefield Tileset & Midground Props Sheet (8x2, 64x64)
await processSheet({
  srcPath: SOURCES.props,
  outName: 'props_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 60,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 3), // Floor tiles
    rowRange(0, 4, 6), // Catwalk platforms
    rowRange(0, 7, 7), // Support pillar
    rowRange(1, 0, 1), // Sandbags & barbed wire
    rowRange(1, 2, 4), // Ruined arch, statue, tank wreck
    rowRange(1, 5, 6), // Checkpoint flags
    rowRange(1, 7, 7), // Burning barrel
  ],
  getVAnchor: (r, c) => (r === 0 && c <= 3 ? 'center' : 'bottom'),
})

// 8. Level 2 Crimson Citadel Pixelated Backdrop (320x180 nearest-neighbor WebP, matching backdrop.webp!)
const backdropL2Path = path.join(OUT_DIR, 'backdrop_level2.webp')
await sharp(SOURCES.backdropL2)
  .resize(480, 270, { kernel: sharp.kernel.nearest })
  .webp({ quality: 88 })
  .toFile(backdropL2Path)
console.log(
  `  -> Saved backdrop_level2.webp (320x180, ${(fs.statSync(backdropL2Path).size / 1024).toFixed(1)} KB)`
)

// 9. Arcade Pixel-Art HUD Icons Sheet (8x2 centered strip, 48x48 center-anchored)
await processSheet({
  srcPath: SOURCES.hud,
  outName: 'hud_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 48,
  baselineY: 46,
  maxDim: 44,
  scaleGroups: [
    rowRange(0, 0, 1), // Portraits
    rowRange(0, 2, 3), // HP pips
    rowRange(0, 4, 5), // Armor shields
    rowRange(0, 6, 7), // Grenade & Comrade icons
    rowRange(1, 0, 0), // Shell icon
    rowRange(1, 1, 4), // Mini weapon icons
    rowRange(1, 5, 5), // Boss skull emblem
    rowRange(1, 6, 7), // GO -> arrow
  ],
  getVAnchor: () => 'center',
})

// 10. Upgraded Bastion Tankette Hull (Row 0) + Independent 4-Angle Firing Vulcan Turret (Row 1)
// Align BOTH Row 0 (treads) and Row 1 (cupola base) by their bottom band so cannon/MG
// muzzle blasts never shift the tank hull or turret backwards during recoil!
await processSheet({
  srcPath: SOURCES.tank,
  outName: 'tank_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 60,
  scaleGroups: [
    rowRange(0, 0, 7), // Tankette hull animations
    rowRange(1, 0, 7), // 4-angle firing vulcan turret
  ],
  getBandMode: () => 'bottom',
})

// 11. Player Weapon & Lively Idle Expansion Sheet (8x2 full-bleed, waist-X bottom-band aligned!)
await processSheet({
  srcPath: SOURCES.playerWeapons,
  outName: 'player_weapons_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [allCells(2, 8)],
  getBandMode: () => 'bottom',
})

// 12. Flat 2D Side-View Ground Tiles & Seamless Steel Catwalk Bridge Sheet (8x2, 64x64)
{
  const { data, info } = await sharp(SOURCES.tiles)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const { rowBands, colBands } = detectGrid(data, W, H, C, 8, 2, true)
  const composites = []

  // Row 0 (Col 0..7): Solid opaque edge-to-edge side-view ground tiles (ONLY strip top sky margin above ground!)
  for (let c = 0; c < 8; c++) {
    const inset = 4
    const x0 = colBands[c].start + inset
    const y0 = rowBands[0].start + inset
    const cw = Math.max(1, colBands[c].end - colBands[c].start - inset * 2)
    const ch = Math.max(1, rowBands[0].end - rowBands[0].start - inset * 2)
    const bgR = data[(y0 * W + x0) * C]
    const bgG = data[(y0 * W + x0) * C + 1]
    const bgB = data[(y0 * W + x0) * C + 2]

    // Find the first row where the ground top lip begins (non-background pixels across >30% of width)
    let groundTop = 0
    for (let y = 0; y < ch; y++) {
      let solid = 0
      for (let x = 0; x < cw; x++) {
        const idx = ((y0 + y) * W + (x0 + x)) * C
        const dr = data[idx] - bgR
        const dg = data[idx + 1] - bgG
        const db = data[idx + 2] - bgB
        if (Math.sqrt(dr * dr + dg * dg + db * db) > 22) solid++
      }
      if (solid > cw * 0.35) {
        groundTop = y
        break
      }
    }

    const tilePng = await sharp(SOURCES.tiles)
      .extract({
        left: x0,
        top: y0 + groundTop,
        width: cw,
        height: Math.max(1, ch - groundTop),
      })
      .resize(64, 64, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    composites.push({ input: tilePng, left: c * 64, top: 0 })
  }

  // Row 1 Col 0..3: Edge-to-edge seamless horizontal steel catwalk bridge segments (aligned by top deck!)
  let bridgeMinY = 9999
  let bridgeMaxY = 0
  const bridgeCleaned = []
  for (let c = 0; c < 4; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[1])
    bridgeCleaned.push(cl)
    if (!cl.empty) {
      if (cl.minY < bridgeMinY) bridgeMinY = cl.minY
      if (cl.minY + cl.cropH > bridgeMaxY) bridgeMaxY = cl.minY + cl.cropH
    }
  }
  const bridgeH = Math.max(1, bridgeMaxY - bridgeMinY)
  for (let c = 0; c < 4; c++) {
    const cl = bridgeCleaned[c]
    const segPng = await sharp(cl.cell, {
      raw: { width: cl.cw, height: cl.ch, channels: 4 },
    })
      .extract({
        left: 0,
        top: bridgeMinY,
        width: cl.cw,
        height: Math.min(cl.ch - bridgeMinY, bridgeH),
      })
      .resize(64, 42, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    const cellBuf = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: segPng, left: 0, top: 0 }])
      .png()
      .toBuffer()
    composites.push({ input: cellBuf, left: c * 64, top: 64 })
  }

  // Row 1 Col 4..7: Pillars, gothic railing, bunker blast door
  for (let c = 4; c < 8; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[1])
    const scale = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, scale, 'center', 'bottom')
    composites.push({ input: buf, left: c * 64, top: 64 })
  }

  const tilesOut = path.join(OUT_DIR, 'tiles_sheet.webp')
  await sharp({
    create: {
      width: 512,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ lossless: true, effort: 6 })
    .toFile(tilesOut)
  console.log(
    `  -> Saved tiles_sheet.png (512x128, ${(fs.statSync(tilesOut).size / 1024).toFixed(1)} KB)`
  )
}

// 13. Mission 1 Overgrown Jungle City Pixelated Backdrop (replaces backdrop.webp at 320x180 nearest-neighbor!)
const backdropL1Path = path.join(OUT_DIR, 'backdrop.webp')
await sharp(SOURCES.backdropL1Jungle)
  .resize(480, 270, { kernel: sharp.kernel.nearest })
  .webp({ quality: 88 })
  .toFile(backdropL1Path)
console.log(
  `  -> Saved backdrop.webp (320x180 Overgrown Jungle City, ${(fs.statSync(backdropL1Path).size / 1024).toFixed(1)} KB)`
)

// 14. Mission 1 Jungle City & Alien Bio-Growth Tileset & Props (8x2, 64x64)
{
  const { data, info } = await sharp(SOURCES.jungleTiles)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const { rowBands, colBands } = detectGrid(data, W, H, C, 8, 2, false)
  const composites = []

  // Row 0 Col 0..3: Solid edge-to-edge mossy jungle city ground cross-section tiles
  for (let c = 0; c < 4; c++) {
    const inset = 8
    const x0 = colBands[c].start + inset
    const y0 = rowBands[0].start + inset
    const cw = Math.max(1, colBands[c].end - colBands[c].start - inset * 2)
    const ch = Math.max(1, rowBands[0].end - rowBands[0].start - inset * 2)
    const sxBg = x0 + Math.floor(cw * 0.5)
    const syBg = y0 + Math.min(20, Math.floor(ch * 0.12))
    const bgR = data[(syBg * W + sxBg) * C]
    const bgG = data[(syBg * W + sxBg) * C + 1]
    const bgB = data[(syBg * W + sxBg) * C + 2]
    let groundTop = Math.round(ch * 0.42)
    for (let y = 12; y < ch; y++) {
      let solid = 0
      for (let x = 0; x < cw; x++) {
        const idx = ((y0 + y) * W + (x0 + x)) * C
        const dr = data[idx] - bgR
        const dg = data[idx + 1] - bgG
        const db = data[idx + 2] - bgB
        if (Math.sqrt(dr * dr + dg * dg + db * db) > 26) solid++
      }
      if (solid > cw * 0.4) {
        groundTop = y
        break
      }
    }
    const tilePng = await sharp(SOURCES.jungleTiles)
      .extract({
        left: x0,
        top: y0 + groundTop,
        width: cw,
        height: Math.max(1, ch - groundTop),
      })
      .resize(64, 64, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    composites.push({ input: tilePng, left: c * 64, top: 0 })
  }

  // Row 0 Col 4..6: Seamless overgrown concrete viaduct bridge segments
  let bMinY = 9999
  let bMaxY = 0
  const bCleaned = []
  for (let c = 4; c <= 6; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[0])
    bCleaned.push(cl)
    if (!cl.empty) {
      if (cl.minY < bMinY) bMinY = cl.minY
      if (cl.minY + cl.cropH > bMaxY) bMaxY = cl.minY + cl.cropH
    }
  }
  const bH = Math.max(1, bMaxY - bMinY)
  for (let i = 0; i < 3; i++) {
    const cl = bCleaned[i]
    const segPng = await sharp(cl.cell, {
      raw: { width: cl.cw, height: cl.ch, channels: 4 },
    })
      .extract({
        left: 0,
        top: bMinY,
        width: cl.cw,
        height: Math.min(cl.ch - bMinY, bH),
      })
      .resize(64, 48, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    const cellBuf = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: segPng, left: 0, top: 0 }])
      .png()
      .toBuffer()
    composites.push({ input: cellBuf, left: (4 + i) * 64, top: 0 })
  }

  // Row 0 Col 7: Vine-wrapped concrete pillar
  {
    const cl = cleanCell(data, W, C, colBands[7], rowBands[0])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: 7 * 64, top: 0 })
  }

  // Row 1 Col 0..7: Jungle city & alien bio-growth midground props
  for (let c = 0; c < 8; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[1])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: c * 64, top: 64 })
  }

  const jungleOut = path.join(OUT_DIR, 'jungle_tiles_sheet.webp')
  await sharp({
    create: {
      width: 512,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ lossless: true, effort: 6 })
    .toFile(jungleOut)
  console.log(
    `  -> Saved jungle_tiles_sheet.png (512x128, ${(fs.statSync(jungleOut).size / 1024).toFixed(1)} KB)`
  )
}

// 15. Mission 2 Dedicated Chaos Forge Props Sheet (8x1 centered strip, 64x64)
await processSheet({
  srcPath: SOURCES.chaosProps,
  outName: 'chaos_props_sheet.webp',
  cols: 8,
  rows: 1,
  cellSize: 64,
  baselineY: 62,
  maxDim: 60,
  scaleGroups: [allCells(1, 8)],
})

// 16. Player Extra Congruent Weapon Poses (Row 0 Col 4-7 Heavy Minigun idle, Row 1 Col 0-5 Crouch-Shoot, Col 6-7 Tankette)
await processSheet({
  srcPath: SOURCES.playerExtra,
  outName: 'player_extra_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 4, 7), // Heavy Minigun non-firing torsos
    rowRange(1, 0, 5), // Full-body crouch-shoot Heavy/Melta/Krak
    rowRange(1, 6, 7), // Tankette downward fire & idle
  ],
  getBandMode: (r, c) => (r === 0 && c >= 4 ? 'bottom' : 'bottom'),
})

// 17. Mission 3 Astral Voidship Pixelated Backdrop (320x180 nearest-neighbor WebP)
const backdropL3Path = path.join(OUT_DIR, 'backdrop_level3.webp')
await sharp(SOURCES.backdropL3Void)
  .resize(480, 270, { kernel: sharp.kernel.nearest })
  .webp({ quality: 88 })
  .toFile(backdropL3Path)
console.log(
  `  -> Saved backdrop_level3.webp (320x180 Astral Voidship, ${(fs.statSync(backdropL3Path).size / 1024).toFixed(1)} KB)`
)

// 18. Mission 3 Voidship Deck Tileset & Arcane Props (8x2, 64x64)
{
  const { data, info } = await sharp(SOURCES.voidTiles)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const { rowBands, colBands } = detectGrid(data, W, H, C, 8, 2, true)
  const composites = []

  // Row 0 Col 0..3: Edge-to-edge starship deck cross-section tiles
  for (let c = 0; c < 4; c++) {
    const inset = 4
    const x0 = colBands[c].start + inset
    const y0 = rowBands[0].start + inset
    const cw = Math.max(1, colBands[c].end - colBands[c].start - inset * 2)
    const ch = Math.max(1, rowBands[0].end - rowBands[0].start - inset * 2)
    const bgR = data[(y0 * W + x0) * C]
    const bgG = data[(y0 * W + x0) * C + 1]
    const bgB = data[(y0 * W + x0) * C + 2]
    let groundTop = Math.round(ch * 0.45)
    let groundBottom = ch - 1
    for (let y = 0; y < ch; y++) {
      let solid = 0
      for (let x = 0; x < cw; x++) {
        const idx = ((y0 + y) * W + (x0 + x)) * C
        const dr = data[idx] - bgR
        const dg = data[idx + 1] - bgG
        const db = data[idx + 2] - bgB
        if (Math.sqrt(dr * dr + dg * dg + db * db) > 24) solid++
      }
      if (solid > cw * 0.4) {
        groundTop = y
        break
      }
    }
    for (let y = ch - 1; y > groundTop; y--) {
      let solid = 0
      for (let x = 0; x < cw; x++) {
        const idx = ((y0 + y) * W + (x0 + x)) * C
        const dr = data[idx] - bgR
        const dg = data[idx + 1] - bgG
        const db = data[idx + 2] - bgB
        if (Math.sqrt(dr * dr + dg * dg + db * db) > 24) solid++
      }
      if (solid > cw * 0.4) {
        groundBottom = y
        break
      }
    }
    const tilePng = await sharp(SOURCES.voidTiles)
      .extract({
        left: x0,
        top: y0 + groundTop,
        width: cw,
        height: Math.max(1, groundBottom - groundTop + 1),
      })
      .resize(64, 64, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    composites.push({ input: tilePng, left: c * 64, top: 0 })
  }

  // Row 0 Col 4..6: Seamless glowing cyan hover-catwalk bridge segments
  let bMinY = 9999
  let bMaxY = 0
  const bCleaned = []
  for (let c = 4; c <= 6; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[0])
    bCleaned.push(cl)
    if (!cl.empty) {
      if (cl.minY < bMinY) bMinY = cl.minY
      if (cl.minY + cl.cropH > bMaxY) bMaxY = cl.minY + cl.cropH
    }
  }
  const bH = Math.max(1, bMaxY - bMinY)
  for (let i = 0; i < 3; i++) {
    const cl = bCleaned[i]
    const segPng = await sharp(cl.cell, {
      raw: { width: cl.cw, height: cl.ch, channels: 4 },
    })
      .extract({
        left: 0,
        top: bMinY,
        width: cl.cw,
        height: Math.min(cl.ch - bMinY, bH),
      })
      .resize(64, 34, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    const cellBuf = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: segPng, left: 0, top: 0 }])
      .png()
      .toBuffer()
    composites.push({ input: cellBuf, left: (4 + i) * 64, top: 0 })
  }

  // Row 0 Col 7: Brass warp-conduit pillar
  {
    const cl = cleanCell(data, W, C, colBands[7], rowBands[0])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: 7 * 64, top: 0 })
  }

  // Row 1 Col 0..7: Voidship & arcane midground props
  for (let c = 0; c < 8; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[1])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: c * 64, top: 64 })
  }

  const voidOut = path.join(OUT_DIR, 'voidship_tiles_sheet.webp')
  await sharp({
    create: {
      width: 512,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ lossless: true, effort: 6 })
    .toFile(voidOut)
  console.log(
    `  -> Saved voidship_tiles_sheet.png (512x128, ${(fs.statSync(voidOut).size / 1024).toFixed(1)} KB)`
  )
}

// 19. Mission 3 Arcane Legion Enemies + Astro-Slug Hover Gunship (8x4, 64x64)
await processSheet({
  srcPath: SOURCES.arcane,
  outName: 'arcane_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 7), // Warp Horror Imp
    rowRange(1, 0, 7), // Arcane Rubric Marine
    rowRange(2, 0, 7), // Exalted Warp Sorcerer
    rowRange(3, 0, 3), // Arcane Warp Rift Portal
    rowRange(3, 4, 7), // Astro-Slug Hover Gunship
  ],
})

// 20. Mission 3 Boss: Winged Lord of Change (6x1 centered strip, 96x96)
await processSheet({
  srcPath: SOURCES.boss3,
  outName: 'boss3_sheet.webp',
  cols: 6,
  rows: 1,
  cellSize: 96,
  baselineY: 93,
  maxDim: 90,
  scaleGroups: [allCells(1, 6)],
})

// 21. Mission 2 Rocket-Jumping Sentinel Assault Walker (8x2 centered strip, 64x64)
await processSheet({
  srcPath: SOURCES.walker,
  outName: 'walker_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 60,
  scaleGroups: [
    [...rowRange(0, 0, 7), ...rowRange(1, 0, 6)], // All Walker poses uniform scale
    rowRange(1, 7, 7), // Standalone jetpack flame FX
  ],
  getBandMode: () => 'bottom',
})

// 22. Plasma Rifle, Cover-Ducking Heretics & Floorless Diagonal-Down Enemies (8x2 centered strip, 64x64)
await processSheet({
  srcPath: SOURCES.plasmaCover,
  outName: 'plasma_cover_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  scaleGroups: [
    rowRange(0, 0, 4), // Plasma torso + crouch
    rowRange(0, 5, 7), // Plasma bolt, [P] pickup, HUD icon
    rowRange(1, 0, 1), // Cover-ducking Ash Zealot Gunner
    rowRange(1, 2, 3), // Braced Traitor Legionnaire
    rowRange(1, 4, 5), // Floorless diag-down Bio-Spitter
    rowRange(1, 6, 7), // Floorless diag-down Ash Zealot Gunner
  ],
  getBandMode: (r, c) => (r === 0 && c <= 3 ? 'bottom' : 'center'),
  getVAnchor: (r, c) => (r === 0 && c >= 5 ? 'center' : 'bottom'),
})

// 23. Mission 4 Hellscape Blood Foundry Pixelated Backdrop (320x180 nearest-neighbor WebP)
const backdropL4Path = path.join(OUT_DIR, 'backdrop_level4.webp')
await sharp(SOURCES.backdropL4Hell)
  .resize(480, 270, { kernel: sharp.kernel.nearest })
  .webp({ quality: 88 })
  .toFile(backdropL4Path)
console.log(
  `  -> Saved backdrop_level4.webp (320x180 Hellscape Blood Foundry, ${(fs.statSync(backdropL4Path).size / 1024).toFixed(1)} KB)`
)

// 24. Mission 4 Hellscape Obsidian-Lava Tileset & Brass Skull Props (8x2, 64x64)
{
  const { data, info } = await sharp(SOURCES.hellTiles)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const { rowBands, colBands } = detectGrid(data, W, H, C, 8, 2, false)
  const composites = []

  // Row 0 Col 0..3: Edge-to-edge molten obsidian & lava grate floor tiles
  for (let c = 0; c < 4; c++) {
    const inset = 8
    const x0 = colBands[c].start + inset
    const y0 = rowBands[0].start + inset
    const cw = Math.max(1, colBands[c].end - colBands[c].start - inset * 2)
    const ch = Math.max(1, rowBands[0].end - rowBands[0].start - inset * 2)
    const sxBg = x0 + Math.floor(cw * 0.5)
    const syBg = y0 + Math.min(20, Math.floor(ch * 0.12))
    const bgR = data[(syBg * W + sxBg) * C]
    const bgG = data[(syBg * W + sxBg) * C + 1]
    const bgB = data[(syBg * W + sxBg) * C + 2]
    let groundTop = Math.round(ch * 0.5)
    for (let y = 12; y < ch; y++) {
      let solid = 0
      for (let x = 0; x < cw; x++) {
        const idx = ((y0 + y) * W + (x0 + x)) * C
        const dr = data[idx] - bgR
        const dg = data[idx + 1] - bgG
        const db = data[idx + 2] - bgB
        if (Math.sqrt(dr * dr + dg * dg + db * db) > 26) solid++
      }
      if (solid > cw * 0.4) {
        groundTop = y
        break
      }
    }
    const tilePng = await sharp(SOURCES.hellTiles)
      .extract({
        left: x0,
        top: y0 + groundTop,
        width: cw,
        height: Math.max(1, ch - groundTop),
      })
      .resize(64, 64, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    composites.push({ input: tilePng, left: c * 64, top: 0 })
  }

  // Row 0 Col 4..6: Seamless spiked brass chain-bridge segments
  let bMinY = 9999
  let bMaxY = 0
  const bCleaned = []
  for (let c = 4; c <= 6; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[0])
    bCleaned.push(cl)
    if (!cl.empty) {
      if (cl.minY < bMinY) bMinY = cl.minY
      if (cl.minY + cl.cropH > bMaxY) bMaxY = cl.minY + cl.cropH
    }
  }
  const bH = Math.max(1, bMaxY - bMinY)
  for (let i = 0; i < 3; i++) {
    const cl = bCleaned[i]
    const segPng = await sharp(cl.cell, {
      raw: { width: cl.cw, height: cl.ch, channels: 4 },
    })
      .extract({
        left: 0,
        top: bMinY,
        width: cl.cw,
        height: Math.min(cl.ch - bMinY, bH),
      })
      .resize(64, 42, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    const cellBuf = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: segPng, left: 0, top: 0 }])
      .png()
      .toBuffer()
    composites.push({ input: cellBuf, left: (4 + i) * 64, top: 0 })
  }

  // Row 0 Col 7: Obsidian chained support pillar
  {
    const cl = cleanCell(data, W, C, colBands[7], rowBands[0])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: 7 * 64, top: 0 })
  }

  // Row 1 Col 0..7: Hellscape brass & skull midground props
  for (let c = 0; c < 8; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[1])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: c * 64, top: 64 })
  }

  const hellOut = path.join(OUT_DIR, 'hell_tiles_sheet.webp')
  await sharp({
    create: {
      width: 512,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ lossless: true, effort: 6 })
    .toFile(hellOut)
  console.log(
    `  -> Saved hell_tiles_sheet.png (512x128, ${(fs.statSync(hellOut).size / 1024).toFixed(1)} KB)`
  )
}

// 25. Mission 4 Blood Legion Enemies & Heavy Flame-Siege Tank (8x4, 64x64)
await processSheet({
  srcPath: SOURCES.bloodLegion,
  outName: 'blood_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 7), // Blood-Jakhal Reaver
    rowRange(1, 0, 7), // Blood Berserker Marine
    rowRange(2, 0, 7), // Exalted Blood-Champion
    rowRange(3, 0, 3), // Skull-Altar Blood Forge
    rowRange(3, 4, 7), // Heavy Flame-Siege Tank
  ],
  getBandMode: (r, c) => (r === 3 && c >= 4 ? 'bottom' : 'center'),
})

// 26. Mission 4 Boss: Colossal Brass Lord of Skulls (6x1 centered strip, 96x96)
await processSheet({
  srcPath: SOURCES.boss4,
  outName: 'boss4_sheet.webp',
  cols: 6,
  rows: 1,
  cellSize: 96,
  baselineY: 93,
  maxDim: 90,
  scaleGroups: [allCells(1, 6)],
})

// 27. Mission 5 Homeworld Invasion Backdrop (pixel-art 320x180)
console.log('Processing backdrop_level5.webp (Mission 5 Homeworld Invasion)...')
await sharp(SOURCES.backdropL5Homeworld)
  .resize(480, 270, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
  .webp({ quality: 90 })
  .toFile(path.join(OUT_DIR, 'backdrop_level5.webp'))
console.log(
  `  -> Saved backdrop_level5.webp (320x180, ${(fs.statSync(path.join(OUT_DIR, 'backdrop_level5.webp')).size / 1024).toFixed(1)} KB)`
)

// 28. Mission 5 Homeworld Fortress Tileset & Props (8x2, 512x128)
console.log('Processing homeworld_tiles_sheet.png (Mission 5 Fortress Ramparts)...')
{
  const { data, info } = await sharp(SOURCES.homeworldTiles)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const { rowBands, colBands } = detectGrid(data, W, H, C, 8, 2, true)
  const composites = []

  // Row 0 Col 0..3: Solid Imperial parapet concrete, crater, ammo hatch, warp-cracked stone
  for (let c = 0; c < 4; c++) {
    const inset = 4
    const x0 = colBands[c].start + inset
    const y0 = rowBands[0].start + inset
    const cw = Math.max(1, colBands[c].end - colBands[c].start - inset * 2)
    const ch = Math.max(1, rowBands[0].end - rowBands[0].start - inset * 2)
    const bgR = data[(y0 * W + x0) * C]
    const bgG = data[(y0 * W + x0) * C + 1]
    const bgB = data[(y0 * W + x0) * C + 2]
    let groundTop = Math.round(ch * 0.5)
    for (let y = 0; y < ch; y++) {
      let solid = 0
      for (let x = 0; x < cw; x++) {
        const idx = ((y0 + y) * W + (x0 + x)) * C
        const dr = data[idx] - bgR
        const dg = data[idx + 1] - bgG
        const db = data[idx + 2] - bgB
        if (Math.sqrt(dr * dr + dg * dg + db * db) > 24) solid++
      }
      if (solid > cw * 0.4) {
        groundTop = y
        break
      }
    }
    const tilePng = await sharp(SOURCES.homeworldTiles)
      .extract({
        left: x0,
        top: y0 + groundTop,
        width: cw,
        height: Math.max(1, ch - groundTop),
      })
      .resize(64, 64, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    composites.push({ input: tilePng, left: c * 64, top: 0 })
  }

  // Row 0 Col 4..6: Seamless steel fortress rampart catwalk segments
  let bMinY = 9999
  let bMaxY = 0
  const bCleaned = []
  for (let c = 4; c <= 6; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[0])
    bCleaned.push(cl)
    if (!cl.empty) {
      if (cl.minY < bMinY) bMinY = cl.minY
      if (cl.minY + cl.cropH > bMaxY) bMaxY = cl.minY + cl.cropH
    }
  }
  const bH = Math.max(1, bMaxY - bMinY)
  for (let i = 0; i < 3; i++) {
    const cl = bCleaned[i]
    const segPng = await sharp(cl.cell, {
      raw: { width: cl.cw, height: cl.ch, channels: 4 },
    })
      .extract({
        left: 0,
        top: bMinY,
        width: cl.cw,
        height: Math.min(cl.ch - bMinY, bH),
      })
      .resize(64, 42, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    const cellBuf = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: segPng, left: 0, top: 0 }])
      .png()
      .toBuffer()
    composites.push({ input: cellBuf, left: (4 + i) * 64, top: 0 })
  }

  // Row 0 Col 7: Gold Aquila fortress pillar
  {
    const cl = cleanCell(data, W, C, colBands[7], rowBands[0])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: 7 * 64, top: 0 })
  }

  // Row 1 Col 0..7: Imperial siege defense props
  for (let c = 0; c < 8; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[1])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: c * 64, top: 64 })
  }

  const hwOut = path.join(OUT_DIR, 'homeworld_tiles_sheet.webp')
  await sharp({
    create: {
      width: 512,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ lossless: true, effort: 6 })
    .toFile(hwOut)
  console.log(
    `  -> Saved homeworld_tiles_sheet.png (512x128, ${(fs.statSync(hwOut).size / 1024).toFixed(1)} KB)`
  )
}

// 29. Mission 5 Chaos Undivided + Allied Imperial Reinforcements (8x4, 64x64)
await processSheet({
  srcPath: SOURCES.bastionUnits,
  outName: 'bastion_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 7), // Plague Marine
    rowRange(1, 0, 7), // Black Legion Chaos Chosen / Terminator
    rowRange(2, 0, 7), // Allied Imperial PDF Trooper
    rowRange(3, 0, 3), // Allied Chimera Support APC
    rowRange(3, 4, 7), // Allied Commissar Officer
  ],
  getBandMode: (r, c) => (r === 3 && c <= 3 ? 'bottom' : 'center'),
})

// 30. Mission 5 Final Boss: Arch-Warlord of the Rift (6x1 centered strip, 96x96)
await processSheet({
  srcPath: SOURCES.boss5,
  outName: 'boss5_sheet.webp',
  cols: 6,
  rows: 1,
  cellSize: 96,
  baselineY: 93,
  maxDim: 90,
  forceUniform: true,
  scaleGroups: [allCells(1, 6)],
})

// 30b. Grimdark Allied Bastion Reinforcements (8x2, 64x64)
await processSheet({
  srcPath: SOURCES.allies,
  outName: 'allies_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 7), // Allied Bastion Heavy Trooper
    rowRange(1, 0, 3), // Allied Riveted Bastion APC
    rowRange(1, 4, 7), // Allied Bastion Siege-Captain
  ],
  getBandMode: (r, c) => (r === 1 && c <= 3 ? 'bottom' : 'center'),
})

// 31. Mission 6 Daemons of Chaos Horde Sheet (8x4, 64x64)
await processSheet({
  srcPath: SOURCES.daemons,
  outName: 'daemons_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 7), // Khorne Bloodletter
    rowRange(1, 0, 7), // Slaanesh Daemonette
    rowRange(2, 0, 7), // Nurgle Plaguebearer
    rowRange(3, 0, 7), // Winged Chaos Daemon Prince
  ],
})

// 32. Player Melta & Krak Rocket Full Aiming + Crouch-Shoot + Jump-Down Shoot (8x2, 64x64)
await processSheet({
  srcPath: SOURCES.playerWeaponsExtra,
  outName: 'player_weapons_extra_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  scaleGroups: [
    rowRange(0, 0, 5), // Melta decoupled upper torsos (uniform waist scale)
    rowRange(0, 6, 7), // Melta full-body crouch & jump-down
    rowRange(1, 0, 5), // Krak Rocket decoupled upper torsos (uniform waist scale)
    rowRange(1, 6, 7), // Krak Rocket full-body crouch & jump-down
  ],
  // Anchor decoupled torsos by bottom waist band so wide muzzle blasts don't shift body left!
  getBandMode: (r, c) => (c <= 5 ? 'bottom' : 'center'),
})

// 33. Multi-Angle Vehicle Aiming: Hover Gunship & Flame-Siege Tank (8x2, 64x64)
await processSheet({
  srcPath: SOURCES.vehiclesAim,
  outName: 'vehicles_aim_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 60,
  scaleGroups: [
    rowRange(0, 0, 7), // M3 Hover Gunship 4-angle aiming + plasma + boost + hit + parked
    rowRange(1, 0, 7), // M4 Flame-Siege Tank 4-angle aiming + cannon + plow + hit + parked
  ],
  // Anchor by bottom tread/thruster band so long flame jets don't yank hull backwards!
  getBandMode: () => 'bottom',
})

// 34. Faction Projectiles & Telegraph VFX Sheet (8x2, 48x48)
await processSheet({
  srcPath: SOURCES.vfxExtra,
  outName: 'vfx_extra_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 48,
  baselineY: 46,
  maxDim: 44,
  scaleGroups: [
    rowRange(0, 0, 1), // Tzeentch Warp Bolt
    rowRange(0, 2, 3), // Nurgle Toxic Bile Glob
    rowRange(0, 4, 5), // Khorne Hellfire Wave
    rowRange(0, 6, 7), // Warmaster Warp Lightning Orb
    rowRange(1, 0, 1), // Orbital Drop-Pod Target Reticle & Laser
    rowRange(1, 2, 3), // Nurgle Spore Miasma Cloud
    rowRange(1, 4, 5), // Tzeentch Teleport-Blink Sigil
    rowRange(1, 6, 7), // Khorne Blood-Frenzy Rage Aura
  ],
  getVAnchor: (r, c) => (r === 0 || (r === 1 && c >= 4 && c <= 5) ? 'center' : 'bottom'),
})

// 35. Interactive Level-Design Set-Pieces: Destructible Barricades & Hazards (8x2, 64x64)
await processSheet({
  srcPath: SOURCES.hazardsBarricades,
  outName: 'hazards_barricades_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 60,
  scaleGroups: [
    rowRange(0, 0, 2), // Sandbag & Steel Trench Barricade (3 damage states)
    rowRange(0, 3, 5), // Chaos Iron Pillbox Bunker (3 damage states)
    rowRange(0, 6, 7), // Explosive Promethium Fuel Barrels (2 states)
    rowRange(1, 0, 2), // Active Lava Geyser (3 eruption frames)
    rowRange(1, 3, 5), // Bubbling Toxic Acid Pool (3 frames)
    rowRange(1, 6, 7), // Moving Industrial Hover-Elevator Platform (2 frames)
  ],
  getVAnchor: (r, c) => (r === 1 && c >= 6 ? 'center' : 'bottom'),
})

// 36. Mission 5 Plague Mire Backdrop (native 480x270 WebP)
await sharp(SOURCES.backdropPlague)
  .resize(480, 270, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
  .webp({ quality: 90 })
  .toFile(path.join(OUT_DIR, 'backdrop_plague.webp'))
console.log(
  `  -> Saved backdrop_plague.webp (480x270, ${(fs.statSync(path.join(OUT_DIR, 'backdrop_plague.webp')).size / 1024).toFixed(1)} KB)`
)

// 37. Mission 5 Plague Mire Tileset & Props (8x2, 512x128)
{
  const { data, info } = await sharp(SOURCES.plagueTiles)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const { rowBands, colBands } = detectGrid(data, W, H, C, 8, 2, true)
  const composites = []

  for (let c = 0; c < 4; c++) {
    const inset = 4
    const x0 = colBands[c].start + inset
    const y0 = rowBands[0].start + inset
    const cw = Math.max(1, colBands[c].end - colBands[c].start - inset * 2)
    const ch = Math.max(1, rowBands[0].end - rowBands[0].start - inset * 2)
    const bgR = data[(y0 * W + x0) * C]
    const bgG = data[(y0 * W + x0) * C + 1]
    const bgB = data[(y0 * W + x0) * C + 2]
    let groundTop = Math.round(ch * 0.5)
    for (let y = 0; y < ch; y++) {
      let solid = 0
      for (let x = 0; x < cw; x++) {
        const idx = ((y0 + y) * W + (x0 + x)) * C
        const dr = data[idx] - bgR
        const dg = data[idx + 1] - bgG
        const db = data[idx + 2] - bgB
        if (Math.sqrt(dr * dr + dg * dg + db * db) > 24) solid++
      }
      if (solid > cw * 0.4) {
        groundTop = y
        break
      }
    }
    const tilePng = await sharp(SOURCES.plagueTiles)
      .extract({
        left: x0,
        top: y0 + groundTop,
        width: cw,
        height: Math.max(1, ch - groundTop),
      })
      .resize(64, 64, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    composites.push({ input: tilePng, left: c * 64, top: 0 })
  }

  let bMinY = 9999
  let bMaxY = 0
  const bCleaned = []
  for (let c = 4; c <= 6; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[0])
    bCleaned.push(cl)
    if (!cl.empty) {
      if (cl.minY < bMinY) bMinY = cl.minY
      if (cl.minY + cl.cropH > bMaxY) bMaxY = cl.minY + cl.cropH
    }
  }
  const bH = Math.max(1, bMaxY - bMinY)
  for (let i = 0; i < 3; i++) {
    const cl = bCleaned[i]
    const segPng = await sharp(cl.cell, {
      raw: { width: cl.cw, height: cl.ch, channels: 4 },
    })
      .extract({
        left: 0,
        top: bMinY,
        width: cl.cw,
        height: Math.min(cl.ch - bMinY, bH),
      })
      .resize(64, 42, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer()
    const cellBuf = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: segPng, left: 0, top: 0 }])
      .png()
      .toBuffer()
    composites.push({ input: cellBuf, left: (4 + i) * 64, top: 0 })
  }

  {
    const cl = cleanCell(data, W, C, colBands[7], rowBands[0])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: 7 * 64, top: 0 })
  }

  for (let c = 0; c < 8; c++) {
    const cl = cleanCell(data, W, C, colBands[c], rowBands[1])
    const sc = Math.min(1, 60 / Math.max(1, cl.cropW), 60 / Math.max(1, cl.cropH))
    const { buf } = await renderNormalizedCell(cl, 64, 62, sc, 'center', 'bottom')
    composites.push({ input: buf, left: c * 64, top: 64 })
  }

  const plOut = path.join(OUT_DIR, 'plague_tiles_sheet.webp')
  await sharp({
    create: {
      width: 512,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ lossless: true, effort: 6 })
    .toFile(plOut)
  console.log(
    `  -> Saved plague_tiles_sheet.png (512x128, ${(fs.statSync(plOut).size / 1024).toFixed(1)} KB)`
  )
}

// 38. Mission 5 Plague Legion Enemies & Chem-Purifier Tank (8x4, 64x64)
await processSheet({
  srcPath: SOURCES.plagueUnits,
  outName: 'plague_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 7), // Blight-Crawler
    rowRange(1, 0, 7), // Blight-Guard Heavy Trooper
    rowRange(2, 0, 7), // Plague-Scythe Siege Terminator
    rowRange(3, 0, 3), // Blight Vat Spawner
    rowRange(3, 4, 7), // Chem-Purifier Heavy Flame Tank
  ],
  getBandMode: (r, c) => (r === 3 && c >= 4 ? 'bottom' : 'center'),
})

// 39. Mission 5 Boss: The Blight Colossus (6x1 centered strip, 96x96)
await processSheet({
  srcPath: SOURCES.bossPlague,
  outName: 'boss_plague_sheet.webp',
  cols: 6,
  rows: 1,
  cellSize: 96,
  baselineY: 93,
  maxDim: 90,
  scaleGroups: [allCells(1, 6)],
})

// 40. Player Crouch-Walk Legs Strip (4x1, 64x64 — matched to player_sheet crouch leg height ~22px!)
await processSheet({
  srcPath: SOURCES.playerCrouchWalk,
  outName: 'player_crouch_walk_sheet.webp',
  cols: 4,
  rows: 1,
  cellSize: 64,
  baselineY: 62,
  maxDim: 28,
  scaleGroups: [allCells(1, 4)],
  getBandMode: () => 'top',
})

// 41. IP-Safe Enemy & Mech Polish Sheet (8x4, 64x64)
await processSheet({
  srcPath: SOURCES.ipSafePolish,
  outName: 'ip_safe_polish_sheet.webp',
  cols: 8,
  rows: 4,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 7), // Gilded Astrolabe Automaton (M3 spitter)
    rowRange(1, 0, 7), // Iron-Helm Siege Berserker (M4 spitter)
    rowRange(2, 0, 7), // Rift-Iron Chosen (M6 chosen)
    rowRange(3, 0, 3), // Strider Mech clean chevron plate
  ],
  getBandMode: (r) => (r === 3 ? 'bottom' : 'center'),
})

// 42. Animated Parallax Backdrop Ambient FX (8x2, 48x48)
await processSheet({
  srcPath: SOURCES.ambientBackdropFx,
  outName: 'ambient_backdrop_fx_sheet.webp',
  cols: 8,
  rows: 2,
  cellSize: 48,
  baselineY: 46,
  maxDim: 44,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 3), // Distant ruin fire plume
    rowRange(0, 4, 7), // Distant AA flak burst
    rowRange(1, 0, 3), // Winged bio-flyer / rift-bat
    rowRange(1, 4, 7), // Swirling toxic fly swarm & spore cloud
  ],
  getVAnchor: (r, c) => (r === 0 && c <= 3 ? 'bottom' : 'center'),
})

// 43. Bosses M1-M3 Distinct Aerial Leap-Slam & Ground Impact (6x1, 96x96)
await processSheet({
  srcPath: SOURCES.bossLeapSlams,
  outName: 'boss_leap_slams_sheet.webp',
  cols: 6,
  rows: 1,
  cellSize: 96,
  baselineY: 93,
  maxDim: 90,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 1), // M1 Dread Carapace leap + smash
    rowRange(0, 2, 3), // M2 Iron Abomination leap + stomp
    rowRange(0, 4, 5), // M3 Arch-Augur dive + psychic burst
  ],
})

// 44. Player Jump Takeoff / Apex / Fall / Land Legs Strip (4x1, 64x64)
await processSheet({
  srcPath: SOURCES.playerJumpLegs,
  outName: 'player_jump_legs_sheet.webp',
  cols: 4,
  rows: 1,
  cellSize: 64,
  baselineY: 62,
  maxDim: 33,
  forceUniform: true,
  scaleGroups: [allCells(1, 4)],
  getBandMode: () => 'top',
})

// 45. Player 6-Frame Melee Slash & 6-Frame Grenade Throw Upper-Body Pack (6x2, 64x64)
await processSheet({
  srcPath: SOURCES.playerMeleeGrenade,
  outName: 'player_melee_grenade_sheet.webp',
  cols: 6,
  rows: 2,
  cellSize: 64,
  baselineY: 62,
  maxDim: 56,
  forceUniform: true,
  scaleGroups: [
    rowRange(0, 0, 5), // 6-frame melee slash
    rowRange(1, 0, 5), // 6-frame grenade throw
  ],
  getBandMode: () => 'bottom',
})

// 46. Player 6-Frame Hit-Flinch & Arcade KO Tumble Sequence (6x1, 64x64)
await processSheet({
  srcPath: SOURCES.playerHitDeath,
  outName: 'player_hit_death_sheet.webp',
  cols: 6,
  rows: 1,
  cellSize: 64,
  baselineY: 62,
  maxDim: 58,
  forceUniform: true,
  scaleGroups: [allCells(1, 6)],
})

// 47. Clean Non-Glowing Safe-Floor Tilesets for M2, M3, M5, M6 (4x2, 64x64 flush edge-to-edge)
{
  const { data, info } = await sharp(SOURCES.cleanSafeFloors)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const { rowBands, colBands } = detectGrid(data, W, H, C, 4, 2, true)
  const composites = []

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const cl = cleanCell(data, W, C, colBands[c], rowBands[r])
      if (cl.empty) continue
      const tilePng = await sharp(SOURCES.cleanSafeFloors)
        .extract({
          left: colBands[c].start + 4 + cl.minX,
          top: rowBands[r].start + 4 + cl.minY,
          width: cl.cropW,
          height: cl.cropH,
        })
        .resize(64, 64, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
        .png()
        .toBuffer()
      composites.push({ input: tilePng, left: c * 64, top: r * 64 })
    }
  }
  const floorOut = path.join(OUT_DIR, 'clean_safe_floors_sheet.webp')
  await sharp({
    create: {
      width: 256,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ lossless: true, effort: 6 })
    .toFile(floorOut)
  console.log(
    `  -> Saved clean_safe_floors_sheet.png (256x128, ${(fs.statSync(floorOut).size / 1024).toFixed(1)} KB)`
  )
}

// 48. 3-Act Landmark Props & M3 Industrial Airlock Bulkhead (4x2, 96x96)
await processSheet({
  srcPath: SOURCES.landmarkProps,
  outName: 'landmark_props_sheet.webp',
  cols: 4,
  rows: 2,
  cellSize: 96,
  baselineY: 94,
  maxDim: 92,
  forceUniform: true,
  scaleGroups: [allCells(2, 4)],
})

// 49. Rescued POW Falling Flail & Landing Recovery (4x1, 64x64)
await processSheet({
  srcPath: SOURCES.comradeFall,
  outName: 'comrade_fall_sheet.webp',
  cols: 4,
  rows: 1,
  cellSize: 64,
  baselineY: 62,
  maxDim: 56,
  forceUniform: true,
  scaleGroups: [allCells(1, 4)],
})

// 50. Boss 4, Boss 5 & Boss 6 Dedicated Attack Wind-Up & Phase 2 Telegraphs (6x1, 96x96)
await processSheet({
  srcPath: SOURCES.boss456Telegraphs,
  outName: 'boss456_telegraphs_sheet.webp',
  cols: 6,
  rows: 1,
  cellSize: 96,
  baselineY: 93,
  maxDim: 92,
  forceUniform: true,
  scaleGroups: [allCells(1, 6)],
})

// 51. Mission Transition Set-Pieces: Friendly VTOL Dropship & M1 Citadel Gate (4x1, 96x96)
await processSheet({
  srcPath: SOURCES.transitionSetpieces,
  outName: 'transition_setpieces_sheet.webp',
  cols: 4,
  rows: 1,
  cellSize: 96,
  baselineY: 93,
  maxDim: 92,
  forceUniform: true,
  scaleGroups: [allCells(1, 4)],
})

// Remove legacy placeholder drone_sheet.png if present
const legacyDrone = path.join(OUT_DIR, 'drone_sheet.webp')
if (fs.existsSync(legacyDrone)) {
  fs.unlinkSync(legacyDrone)
  console.log('Removed legacy drone_sheet.webp')
}

// Compute exact leg waist heights (pixels above baselineY) for seamless 2-layer torso anchoring!
const legHeightAboveBaseline = (r, c) =>
  Math.max(10, 62 - playerMeta[r][c].topY)

const manifest = {
  player: {
    sheet: '/iron-bastion/player_sheet.webp',
    cellSize: 64,
    baselineY: 62,
    cols: 8,
    rows: 4,
    // Measured leg height (waist top to feet baseline) per leg frame for pixel-accurate torso docking
    legWaistHeights: {
      idle: legHeightAboveBaseline(0, 0),
      run: [1, 2, 3, 4, 5, 6].map((c) => legHeightAboveBaseline(0, c)),
      jump: legHeightAboveBaseline(0, 7),
      fall: legHeightAboveBaseline(1, 0),
      land: legHeightAboveBaseline(1, 1),
      crouch: legHeightAboveBaseline(1, 2),
    },
  },
  swarm: {
    sheet: '/iron-bastion/swarm_sheet.webp',
    cellSize: 64,
    baselineY: 62,
    cols: 8,
    rows: 4,
  },
  heretics: {
    sheet: '/iron-bastion/heretics_sheet.webp',
    cellSize: 64,
    baselineY: 62,
    cols: 8,
    rows: 4,
  },
  bosses: {
    sheet: '/iron-bastion/bosses_sheet.webp',
    cellSize: 96,
    baselineY: 93,
    cols: 6,
    rows: 2,
  },
}

fs.writeFileSync(
  path.join(OUT_DIR, 'sprites_manifest.json'),
  JSON.stringify(manifest, null, 2) + '\n'
)
console.log('Updated sprites_manifest.json with legWaistHeights:', manifest.player.legWaistHeights)
