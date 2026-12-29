#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const ASSETS_DIR = path.resolve(process.cwd(), 'public/iron-bastion')
const OUTPUT_DIR = path.resolve(process.cwd(), 'review-sheets')

const MAX_DIM = 2048
const MAX_ASSETS_PER_SHEET = 9
const BG_COLOR = { r: 0x22, g: 0x22, b: 0x26, alpha: 1 }
const PAD_X = 20
const PAD_TOP = 18
const LABEL_H = 22
const ROW_GAP = 14
const DIVIDER_COLOR = '#3a3a42'

const GROUPS = [
  {
    baseName: 'review_sheet_player',
    match: (f) => f.startsWith('player_'),
  },
  {
    baseName: 'review_sheet_enemies',
    match: (f) =>
      [
        'swarm_sheet.webp',
        'heretics_sheet.webp',
        'arcane_sheet.webp',
        'blood_sheet.webp',
        'plague_sheet.webp',
        'bastion_sheet.webp',
        'daemons_sheet.webp',
        'ip_safe_polish_sheet.webp',
        'plasma_cover_sheet.webp',
        'shielded_troopers_sheet.webp',
      ].includes(f) ||
      f.startsWith('enemy_death') ||
      f.startsWith('rusher_leap') ||
      f.startsWith('ranged_windup'),
  },
  {
    baseName: 'review_sheet_vehicles_bosses',
    match: (f) =>
      f.startsWith('tank_') ||
      f.startsWith('walker_') ||
      f.startsWith('vehicle') ||
      f.startsWith('hover_') ||
      f.startsWith('allies_') ||
      f.startsWith('comrade_') ||
      f.startsWith('pow_') ||
      f.startsWith('boss'),
  },
  {
    baseName: 'review_sheet_fx_backdrops',
    match: () => true, // Catch-all: VFX, HUD, tiles, props, setpieces & backdrops
  },
]

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function chooseScale(w, h, isBackdrop) {
  if (isBackdrop) {
    // Keep backdrops at 1x (never upscale > 2048); if wider than MAX_DIM - 2*PAD_X, scale down cleanly
    return w > MAX_DIM - PAD_X * 2 ? (MAX_DIM - PAD_X * 2) / w : 1
  }
  // Prefer crisp integer 2x for small sprite strips if it fits well within MAX_DIM width and height
  if (w * 2 <= MAX_DIM - PAD_X * 2 && h * 2 <= 420) {
    return 2
  }
  if (w <= MAX_DIM - PAD_X * 2) {
    return 1
  }
  return (MAX_DIM - PAD_X * 2) / w
}

async function renderContactSheet(outPath, items) {
  let contentW = 640
  let totalH = PAD_TOP
  const prepared = []

  for (const item of items) {
    const drawW = Math.max(1, Math.round(item.w * item.scale))
    const drawH = Math.max(1, Math.round(item.h * item.scale))
    const buf =
      item.scale === 1
        ? await sharp(item.fullPath).ensureAlpha().png().toBuffer()
        : await sharp(item.fullPath)
            .ensureAlpha()
            .resize(drawW, drawH, { kernel: sharp.kernel.nearest })
            .png()
            .toBuffer()

    contentW = Math.max(contentW, drawW + PAD_X * 2)
    prepared.push({
      ...item,
      drawW,
      drawH,
      buf,
      y: totalH,
    })
    totalH += LABEL_H + drawH + ROW_GAP
  }

  const canvasW = Math.min(MAX_DIM, contentW)
  const canvasH = Math.min(MAX_DIM, Math.max(64, totalH + 6))

  // Build one crisp SVG overlay for all text labels and 1px row dividers
  const svgParts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasW}" height="${canvasH}">`,
  ]
  const composites = []

  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i]
    const scaleTag = p.scale === 2 ? ' [2×]' : p.scale < 1 ? ` [${p.scale.toFixed(2)}×]` : ' [1×]'
    const label = `${p.file} (${p.w}×${p.h})${scaleTag}`
    svgParts.push(
      `<text x="${PAD_X}" y="${p.y + 15}" fill="#f8fafc" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="13" font-weight="700">${escapeXml(label)}</text>`
    )
    composites.push({
      input: p.buf,
      left: PAD_X,
      top: p.y + LABEL_H,
    })
    if (i < prepared.length - 1) {
      const divY = p.y + LABEL_H + p.drawH + Math.floor(ROW_GAP / 2)
      svgParts.push(
        `<line x1="0" y1="${divY}" x2="${canvasW}" y2="${divY}" stroke="${DIVIDER_COLOR}" stroke-width="1" />`
      )
    }
  }
  svgParts.push('</svg>')

  composites.push({
    input: Buffer.from(svgParts.join('')),
    left: 0,
    top: 0,
  })

  await sharp({
    create: {
      width: canvasW,
      height: canvasH,
      channels: 4,
      background: BG_COLOR,
    },
  })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toFile(outPath)

  return { width: canvasW, height: canvasH, count: prepared.length }
}

async function main() {
  if (!fs.existsSync(ASSETS_DIR)) {
    console.error(`Assets folder not found: ${ASSETS_DIR}`)
    process.exit(1)
  }
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })

  // Clear old review sheets
  for (const old of fs.readdirSync(OUTPUT_DIR)) {
    if (old.endsWith('.png')) fs.unlinkSync(path.join(OUTPUT_DIR, old))
  }

  const allFiles = fs
    .readdirSync(ASSETS_DIR)
    .filter((f) => /\.(webp|png)$/i.test(f))
    .sort()

  // Bucket files into logical groups without duplicates
  const assigned = new Set()
  const buckets = GROUPS.map((g) => ({ baseName: g.baseName, files: [] }))

  for (const file of allFiles) {
    for (let i = 0; i < GROUPS.length; i++) {
      if (!assigned.has(file) && GROUPS[i].match(file)) {
        buckets[i].files.push(file)
        assigned.add(file)
        break
      }
    }
  }

  const summary = []

  for (const bucket of buckets) {
    if (bucket.files.length === 0) continue

    // Read metadata & pre-calculate scaled heights so we pack cleanly within MAX_DIM & MAX_ASSETS_PER_SHEET
    const items = []
    for (const file of bucket.files) {
      const fullPath = path.join(ASSETS_DIR, file)
      const meta = await sharp(fullPath).metadata()
      const w = meta.width ?? 64
      const h = meta.height ?? 64
      const isBackdrop = file.startsWith('backdrop')
      const scale = chooseScale(w, h, isBackdrop)
      items.push({ file, fullPath, w, h, scale, isBackdrop })
    }

    // Partition into pages respecting MAX_ASSETS_PER_SHEET and MAX_DIM height
    const pages = []
    let currentPage = []
    let currentH = PAD_TOP

    for (const item of items) {
      const rowH = LABEL_H + Math.max(1, Math.round(item.h * item.scale)) + ROW_GAP
      if (
        currentPage.length > 0 &&
        (currentPage.length >= MAX_ASSETS_PER_SHEET ||
          currentH + rowH + 6 > MAX_DIM)
      ) {
        pages.push(currentPage)
        currentPage = []
        currentH = PAD_TOP
      }
      currentPage.push(item)
      currentH += rowH
    }
    if (currentPage.length > 0) pages.push(currentPage)

    for (let p = 0; p < pages.length; p++) {
      const suffix = pages.length > 1 ? `_${p + 1}` : ''
      const outName = `${bucket.baseName}${suffix}.png`
      const outPath = path.join(OUTPUT_DIR, outName)
      const info = await renderContactSheet(outPath, pages[p])
      summary.push({
        file: `review-sheets/${outName}`,
        assets: info.count,
        dims: `${info.width}×${info.height}`,
        sizeKb: (fs.statSync(outPath).size / 1024).toFixed(1),
      })
    }
  }

  console.log(`\nGenerated ${summary.length} master review sheets (${allFiles.length} total assets packed):`)
  for (const row of summary) {
    console.log(`  - ${row.file} — ${row.assets} assets (${row.dims}, ${row.sizeKb} KB)`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
