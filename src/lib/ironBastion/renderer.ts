import {
  SpriteSheetCharacterRenderer,
  type CharacterRenderer,
} from './characterRenderer'
import { getLoadedSprite } from './spriteAssets'
import { CRATE_PALETTE, drawPixelSprite, SUPPLY_CRATE } from './sprites'
import {
  GROUND_Y,
  VIEW_H,
  VIEW_W,
  type CrateState,
  type GameState,
  type PickupState,
  type PlayerState,
  type ProjectileState,
} from './types'

const defaultCharacterRenderer: CharacterRenderer =
  new SpriteSheetCharacterRenderer()

let level2BgBuf: {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
} | null = null

function getLevel2BgBuf() {
  if (typeof document === 'undefined') return null
  if (!level2BgBuf) {
    const canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 135
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.imageSmoothingEnabled = false
    level2BgBuf = { canvas, ctx }
  }
  return level2BgBuf
}

function drawLevel2Backdrop(ctx: CanvasRenderingContext2D, state: GameState) {
  const buf = getLevel2BgBuf()
  const t = state.elapsedTime
  const cam = state.cameraX
  if (!buf) return

  const bctx = buf.ctx
  const W = 240
  const GY = 112

  // Pixelated stepped crimson sky bands (true 16-bit palette banding + dithering!)
  const bands = [
    '#12050a',
    '#240812',
    '#3c0b16',
    '#5e131a',
    '#861c1d',
    '#b0281f',
  ]
  const bandH = Math.ceil(GY / bands.length)
  for (let i = 0; i < bands.length; i++) {
    const y0 = i * bandH
    bctx.fillStyle = bands[i]
    bctx.fillRect(0, y0, W, bandH)
    // 1px checkerboard dither strip between sky bands
    if (i > 0) {
      bctx.fillStyle = bands[i - 1]
      for (let x = 0; x < W; x += 2) {
        bctx.fillRect(x, y0, 1, 1)
      }
    }
  }

  // Pixelated crimson rift sun
  bctx.fillStyle = '#dc2626'
  bctx.fillRect(166, 22, 22, 22)
  bctx.fillStyle = '#f97316'
  bctx.fillRect(169, 25, 16, 16)
  bctx.fillStyle = '#fde047'
  bctx.fillRect(173, 29, 8, 8)

  // Crisp jagged 1px crimson-amber warp lightning flash in the upper sky
  if (Math.sin(t * 3.7) > 0.91) {
    let lx = 36 + ((Math.floor(t * 2) * 71) % 168)
    for (let y = 0; y < 52; y += 2) {
      if (y % 10 === 0) lx += y % 20 === 0 ? 3 : -2
      bctx.fillStyle = '#fde68a'
      bctx.fillRect(lx, y, 1, 2)
      bctx.fillStyle = '#f97316'
      bctx.fillRect(lx + 1, y, 1, 2)
    }
  }

  // Far pixelated obsidian citadel spires (stepped pixel roofs, no anti-aliased diagonals!)
  const farOffset = -Math.floor((cam * 0.07) % 100)
  for (let x = farOffset - 100; x < W + 100; x += 100) {
    const bx = Math.floor(x)
    bctx.fillStyle = '#180b12'
    bctx.fillRect(bx + 8, 44, 28, GY - 44)
    // Stepped pixel spire
    for (let s = 0; s < 12; s++) {
      bctx.fillRect(bx + 10 + s, 42 - s * 2, 24 - s * 2, 2)
    }
    bctx.fillRect(bx + 54, 54, 24, GY - 54)
    for (let s = 0; s < 8; s++) {
      bctx.fillRect(bx + 56 + s, 52 - s * 2, 20 - s * 2, 2)
    }
    // Glowing forge lancet windows
    bctx.fillStyle = '#f97316'
    bctx.fillRect(bx + 20, 56, 4, 9)
    bctx.fillRect(bx + 64, 64, 4, 8)
    bctx.fillStyle = '#fde047'
    bctx.fillRect(bx + 21, 58, 2, 5)
  }

  // Mid-ground pixelated iron fortress arches & braziers
  const midOffset = -Math.floor((cam * 0.17) % 72)
  for (let x = midOffset - 72; x < W + 72; x += 72) {
    const mx = Math.floor(x)
    bctx.fillStyle = '#24141a'
    bctx.fillRect(mx, 66, 13, GY - 66)
    bctx.fillRect(mx + 49, 64, 15, GY - 64)
    bctx.fillRect(mx + 11, 68, 40, 9)
    // Stepped pixel arch corners
    bctx.fillRect(mx + 13, 77, 4, 4)
    bctx.fillRect(mx + 45, 77, 4, 4)
    // Stone top highlight & iron spikes
    bctx.fillStyle = '#523438'
    bctx.fillRect(mx + 1, 66, 11, 2)
    bctx.fillRect(mx + 50, 64, 13, 2)
    bctx.fillStyle = '#52525b'
    bctx.fillRect(mx + 20, 63, 2, 5)
    bctx.fillRect(mx + 31, 61, 2, 7)
    bctx.fillRect(mx + 42, 63, 2, 5)
    // Flickering pixel fire
    const flick = 1 + Math.floor(Math.sin(t * 14 + mx) * 1.5)
    bctx.fillStyle = '#ea580c'
    bctx.fillRect(mx + 28, GY - 5 - flick, 6, 5 + flick)
    bctx.fillStyle = '#fde047'
    bctx.fillRect(mx + 29, GY - 3 - flick, 4, 3 + flick)
  }

  // Drifting pixel embers
  for (let i = 0; i < 16; i++) {
    const ex =
      (((i * 37 + Math.floor(t * (10 + (i % 3) * 4)) - Math.floor(cam * 0.12)) %
        W) +
        W) %
      W
    const ey =
      (((i * 23 - Math.floor(t * (7 + (i % 3) * 3))) % (GY - 8)) + (GY - 8)) %
      (GY - 8)
    bctx.fillStyle = i % 2 === 0 ? '#fca5a5' : '#f97316'
    bctx.fillRect(ex, ey, 1, 1)
  }

  // Blit crisp 2x nearest-neighbor onto main viewport
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(buf.canvas, 0, 0, VIEW_W, VIEW_H)
}

function drawLivingAtmosphere(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  isL2: boolean
) {
  const t = state.elapsedTime
  const cam = state.cameraX

  // 1. Periodic distant artillery flash lighting up the smoky horizon
  const flashWave = Math.sin(t * 2.1) * Math.sin(t * 5.7)
  if (flashWave > 0.78) {
    const alpha = Math.min(0.22, (flashWave - 0.78) * 0.9)
    ctx.fillStyle = isL2
      ? `rgba(251, 146, 60, ${alpha.toFixed(3)})`
      : `rgba(253, 186, 116, ${alpha.toFixed(3)})`
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y)
  }

  // 2. Sweeping grimdark searchlight beams cutting through the distant haze
  ctx.save()
  ctx.globalAlpha = isL2 ? 0.07 : 0.08
  ctx.fillStyle = isL2 ? '#fca5a5' : '#fef3c7'
  for (let i = 0; i < 2; i++) {
    const baseX =
      ((((i * 250 + 90 - cam * 0.14) % (VIEW_W + 140)) + (VIEW_W + 140)) %
        (VIEW_W + 140)) -
      70
    const sweep = Math.sin(t * (0.55 + i * 0.25) + i * 2.2) * 56
    ctx.beginPath()
    ctx.moveTo(Math.floor(baseX), GROUND_Y - 12)
    ctx.lineTo(Math.floor(baseX + sweep - 26), 24)
    ctx.lineTo(Math.floor(baseX + sweep + 26), 24)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // 3. Distant anti-air tracer streaks arcing across the upper warzone sky
  for (let i = 0; i < 3; i++) {
    const cycle = (t * (0.55 + i * 0.18) + i * 0.37) % 1
    if (cycle < 0.35) {
      const p = cycle / 0.35
      const sx =
        ((((110 + i * 165 - cam * 0.12) % VIEW_W) + VIEW_W) % VIEW_W) + p * 68
      const sy = GROUND_Y - 48 - p * 125
      ctx.fillStyle = isL2 ? '#fb7185' : '#fde047'
      ctx.fillRect(Math.floor(sx), Math.floor(sy), 3, 1)
      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      ctx.fillRect(Math.floor(sx + 2), Math.floor(sy - 1), 2, 1)
    }
  }

  // 4. Rising pixel smoke plumes from burning ruins along the midground
  for (let i = 0; i < 6; i++) {
    const baseX =
      ((((i * 94 + 32 - cam * 0.22) % (VIEW_W + 60)) + (VIEW_W + 60)) %
        (VIEW_W + 60)) -
      30
    for (let puff = 0; puff < 4; puff++) {
      const prog = (t * 0.28 + puff * 0.25 + i * 0.13) % 1
      const px = baseX + Math.sin(t * 1.4 + puff + i) * 7 + prog * 14
      const py = GROUND_Y - 14 - prog * 74
      const size = 6 + Math.floor(prog * 10)
      ctx.fillStyle = `rgba(22, 18, 24, ${((1 - prog) * 0.32).toFixed(3)})`
      ctx.fillRect(Math.floor(px), Math.floor(py), size, Math.max(4, size - 2))
    }
  }

  // 5. Drifting grey ash flakes + glowing hot embers at two parallax depths
  for (let i = 0; i < 24; i++) {
    const depth = i % 2 === 0 ? 0.28 : 0.45
    const ex =
      (((i * 73 + t * (12 + (i % 4) * 5) - cam * depth) % VIEW_W) + VIEW_W) %
      VIEW_W
    const ey =
      (((i * 41 - t * (9 + (i % 3) * 4) + Math.sin(t * 2 + i) * 6) %
        (GROUND_Y - 18)) +
        (GROUND_Y - 18)) %
      (GROUND_Y - 18)
    if (i % 3 === 0) {
      // Soft falling ash flake
      ctx.fillStyle = 'rgba(214, 211, 209, 0.55)'
      ctx.fillRect(Math.floor(ex), Math.floor(ey), 2, 1)
    } else {
      ctx.fillStyle = i % 2 === 0 ? '#fdba74' : '#f97316'
      ctx.fillRect(Math.floor(ex), Math.floor(ey), i % 4 === 0 ? 2 : 1, 1)
    }
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D, state: GameState) {
  const isL2 = state.level === 2
  const isL3 = state.level === 3
  const isL4 = state.level === 4
  const cam = state.cameraX
  const bg = getLoadedSprite(
    isL4
      ? 'backdropLevel4'
      : isL3
        ? 'backdropLevel3'
        : isL2
          ? 'backdropLevel2'
          : 'backdrop'
  )
  if (bg) {
    const tileW = VIEW_W
    const scroll = cam * 0.22
    const firstTile = Math.floor(scroll / tileW)
    const offsetX = -(scroll % tileW)
    for (let i = 0; i <= 1; i++) {
      const tileIdx = firstTile + i
      const drawX = Math.floor(offsetX + i * tileW)
      ctx.save()
      if (tileIdx % 2 !== 0) {
        ctx.translate(drawX + tileW, 0)
        ctx.scale(-1, 1)
        ctx.drawImage(bg, 0, 0, tileW, VIEW_H)
      } else {
        ctx.drawImage(bg, drawX, 0, tileW, VIEW_H)
      }
      ctx.restore()
    }
    ctx.fillStyle = isL4
      ? 'rgba(26, 6, 4, 0.20)'
      : isL3
        ? 'rgba(10, 8, 28, 0.22)'
        : isL2
          ? 'rgba(18, 6, 10, 0.20)'
          : 'rgba(12, 10, 14, 0.24)'
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y)
  } else if (isL2) {
    drawLevel2Backdrop(ctx, state)
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
    sky.addColorStop(0, isL4 ? '#1c0505' : isL3 ? '#0f1030' : '#18222e')
    sky.addColorStop(0.5, isL4 ? '#5c110d' : isL3 ? '#3b1566' : '#3b2c35')
    sky.addColorStop(1, isL4 ? '#c2410c' : isL3 ? '#0e7490' : '#9a4128')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y)
  }

  drawLivingAtmosphere(ctx, state, isL2 || isL4)
}

function drawWorldTerrain(ctx: CanvasRenderingContext2D, state: GameState) {
  const cam = state.cameraX
  const isL2 = state.level === 2
  const isL3 = state.level === 3
  const isL4 = state.level === 4

  // Ground trench / dark iron floor
  ctx.fillStyle = isL4 ? '#1a0c0c' : isL3 ? '#151828' : isL2 ? '#231c1e' : '#302622'
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y)
  ctx.fillStyle = isL4 ? '#451a14' : isL2 ? '#4a3d42' : '#574a42'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 6)
  ctx.fillStyle = isL4 ? '#9a3412' : isL2 ? '#716167' : '#78685c'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 2)
  ctx.fillStyle = '#161113'
  ctx.fillRect(0, GROUND_Y + 18, VIEW_W, VIEW_H - GROUND_Y - 18)

  const propsSheet = getLoadedSprite('propsSheet')
  const tilesSheet = getLoadedSprite('tilesSheet')
  const jungleSheet = getLoadedSprite('jungleTilesSheet')
  const chaosPropsSheet = getLoadedSprite('chaosPropsSheet')
  const voidSheet = getLoadedSprite('voidshipTilesSheet')
  const hellSheet = getLoadedSprite('hellTilesSheet')

  const startTile = Math.floor(cam / 32) * 32
  for (let wx = startTile; wx < cam + VIEW_W + 32; wx += 32) {
    const sx = Math.floor(wx - cam)
    const idx = Math.abs(Math.floor(wx / 32))

    if (isL4 && hellSheet) {
      // Mission 4: Cracked obsidian, glowing lava cracks, brass iron grate (Row 0 Col 0..3)
      const tileCol = idx % 4
      ctx.drawImage(
        hellSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        32,
        VIEW_H - GROUND_Y
      )
    } else if (isL3 && voidSheet) {
      const tileCol = idx % 4
      ctx.drawImage(
        voidSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        32,
        VIEW_H - GROUND_Y
      )
    } else if (!isL2 && !isL3 && !isL4 && jungleSheet) {
      // Mission 1: Overgrown Jungle City & Alien Bio-Growth ground cross-section (Row 0 Col 0..3)
      const tileCol = idx % 4
      ctx.drawImage(
        jungleSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        32,
        VIEW_H - GROUND_Y
      )
    } else if (tilesSheet) {
      // Mission 2: Crimson Citadel dark steel & glowing forge-grate cross-section (Row 0 Col 4..7)
      const tileCol = isL2 ? 4 + (idx % 4) : 1 + (idx % 3)
      ctx.drawImage(
        tilesSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        32,
        VIEW_H - GROUND_Y
      )
    } else if (propsSheet) {
      const tileCol = isL2 ? (idx % 2 === 0 ? 2 : 3) : idx % 4
      ctx.drawImage(propsSheet, tileCol * 64, 0, 64, 64, sx, GROUND_Y, 32, 32)
    } else {
      ctx.fillStyle = '#1f181a'
      ctx.fillRect(sx, GROUND_Y, 1, 7)
      ctx.fillRect(sx + 16, GROUND_Y + 2, 1, 5)
      ctx.fillStyle = isL2 ? '#342a2e' : '#463830'
      ctx.fillRect(sx + 3, GROUND_Y + 8, 12, 4)
      ctx.fillRect(sx + 19, GROUND_Y + 10, 10, 4)
    }

    // Distinct biome midground props:
    // Mission 1 -> Overgrown Jungle City (jungle_tiles_sheet.png Row 1)
    // Mission 2 -> Volcanic Chaos Forge (chaos_props_sheet.png Row 0)
    // Mission 3 -> Astral Voidship (voidship_tiles_sheet.png Row 1)
    // Mission 4 -> Khorne Blood Foundry (hell_tiles_sheet.png Row 1)
    if (isL4 && hellSheet) {
      if (idx % 12 === 1) {
        const c = idx % 24 === 1 ? 0 : 7
        ctx.drawImage(hellSheet, c * 64, 64, 64, 64, sx - 6, GROUND_Y - 38, 40, 40)
      } else if (idx % 12 === 4) {
        const c = idx % 24 === 4 ? 1 : 3
        const sz = c === 1 ? 56 : 44
        ctx.drawImage(hellSheet, c * 64, 64, 64, 64, sx - 10, GROUND_Y - sz + 2, sz, sz)
      } else if (idx % 12 === 7) {
        const c = idx % 24 === 7 ? 5 : 4
        ctx.drawImage(hellSheet, c * 64, 64, 64, 64, sx - 10, GROUND_Y - 54, 56, 56)
      } else if (idx % 12 === 10) {
        const c = idx % 24 === 10 ? 6 : 2
        ctx.drawImage(hellSheet, c * 64, 64, 64, 64, sx - 8, GROUND_Y - 46, 48, 48)
      }
    } else if (isL3 && voidSheet) {
      if (idx % 12 === 1) {
        const c = idx % 24 === 1 ? 0 : 7
        ctx.drawImage(voidSheet, c * 64, 64, 64, 64, sx - 6, GROUND_Y - 36, 38, 38)
      } else if (idx % 12 === 4) {
        const c = idx % 24 === 4 ? 1 : 4
        const sz = c === 1 ? 54 : 38
        ctx.drawImage(voidSheet, c * 64, 64, 64, 64, sx - 10, GROUND_Y - sz + 2, sz, sz)
      } else if (idx % 12 === 7) {
        const c = idx % 24 === 7 ? 2 : 5
        ctx.drawImage(voidSheet, c * 64, 64, 64, 64, sx - 10, GROUND_Y - 52, 54, 54)
      } else if (idx % 12 === 10) {
        const c = idx % 24 === 10 ? 6 : 3
        ctx.drawImage(voidSheet, c * 64, 64, 64, 64, sx - 8, GROUND_Y - 46, 48, 48)
      }
    } else if (!isL2 && !isL3 && !isL4 && jungleSheet) {
      if (idx % 12 === 1) {
        const c = idx % 24 === 1 ? 0 : 7
        ctx.drawImage(jungleSheet, c * 64, 64, 64, 64, sx - 6, GROUND_Y - 32, 36, 36)
      } else if (idx % 12 === 4) {
        const c = idx % 24 === 4 ? 1 : 5
        const sz = c === 1 ? 54 : 36
        ctx.drawImage(jungleSheet, c * 64, 64, 64, 64, sx - 8, GROUND_Y - sz + 2, sz, sz)
      } else if (idx % 12 === 7) {
        const c = idx % 24 === 7 ? 3 : 2
        ctx.drawImage(jungleSheet, c * 64, 64, 64, 64, sx - 12, GROUND_Y - 58, 60, 60)
      } else if (idx % 12 === 10) {
        const c = idx % 24 === 10 ? 4 : 6
        ctx.drawImage(jungleSheet, c * 64, 64, 64, 64, sx - 10, GROUND_Y - 50, 52, 52)
      }
    } else if (isL2 && chaosPropsSheet) {
      if (idx % 12 === 1) {
        const c = idx % 24 === 1 ? 0 : 6
        ctx.drawImage(chaosPropsSheet, c * 64, 0, 64, 64, sx - 6, GROUND_Y - 34, 38, 38)
      } else if (idx % 12 === 4) {
        const c = idx % 24 === 4 ? 1 : 3
        ctx.drawImage(chaosPropsSheet, c * 64, 0, 64, 64, sx - 10, GROUND_Y - 52, 54, 54)
      } else if (idx % 12 === 7) {
        const c = idx % 24 === 7 ? 5 : 4
        ctx.drawImage(chaosPropsSheet, c * 64, 0, 64, 64, sx - 12, GROUND_Y - 56, 58, 58)
      } else if (idx % 12 === 10) {
        const c = idx % 24 === 10 ? 2 : 7
        ctx.drawImage(chaosPropsSheet, c * 64, 0, 64, 64, sx - 10, GROUND_Y - 46, 48, 48)
      }
    } else if (propsSheet) {
      if (idx % 12 === 1) {
        ctx.drawImage(propsSheet, 0, 64, 64, 64, sx - 6, GROUND_Y - 30, 34, 34)
      } else if (idx % 12 === 4) {
        ctx.drawImage(propsSheet, 64, 64, 64, 64, sx - 6, GROUND_Y - 30, 34, 34)
      } else if (idx % 12 === 6) {
        const propCol = idx % 24 === 6 ? 2 : 3
        ctx.drawImage(
          propsSheet,
          propCol * 64,
          64,
          64,
          64,
          sx - 12,
          GROUND_Y - 54,
          56,
          56
        )
      } else if (idx % 12 === 9) {
        const propCol = idx % 24 === 9 ? 7 : 4
        const size = propCol === 4 ? 54 : 36
        ctx.drawImage(
          propsSheet,
          propCol * 64,
          64,
          64,
          64,
          sx - 8,
          GROUND_Y - size + 2,
          size,
          size
        )
      }
    }
  }

  // Platforms: M1 overgrown concrete viaducts, M2 riveted steel forge catwalks, M3 cyan energy hover-catwalks, M4 spiked brass chain-bridges!
  for (const p of state.platforms) {
    const sx = Math.floor(p.x - cam)
    if (sx + p.w < -12 || sx > VIEW_W + 12) continue

    if (isL4 && hellSheet) {
      ctx.drawImage(
        hellSheet,
        7 * 64,
        0,
        64,
        64,
        sx + 4,
        p.y + 8,
        18,
        Math.min(54, GROUND_Y - p.y - 6)
      )
      ctx.drawImage(
        hellSheet,
        7 * 64,
        0,
        64,
        64,
        sx + p.w - 22,
        p.y + 8,
        18,
        Math.min(54, GROUND_Y - p.y - 6)
      )
      const segW = 32
      for (let ox = 0; ox < p.w; ox += segW) {
        const drawW = Math.min(segW, p.w - ox)
        const col = ox === 0 ? 4 : ox + segW >= p.w ? 6 : 5
        ctx.drawImage(
          hellSheet,
          col * 64,
          0,
          64,
          44,
          sx + ox,
          p.y - 2,
          drawW,
          22
        )
      }
    } else if (isL3 && voidSheet) {
      ctx.drawImage(
        voidSheet,
        7 * 64,
        0,
        64,
        64,
        sx + 4,
        p.y + 8,
        18,
        Math.min(54, GROUND_Y - p.y - 6)
      )
      ctx.drawImage(
        voidSheet,
        7 * 64,
        0,
        64,
        64,
        sx + p.w - 22,
        p.y + 8,
        18,
        Math.min(54, GROUND_Y - p.y - 6)
      )
      const segW = 32
      for (let ox = 0; ox < p.w; ox += segW) {
        const drawW = Math.min(segW, p.w - ox)
        const col = ox === 0 ? 4 : ox + segW >= p.w ? 6 : 5
        ctx.drawImage(
          voidSheet,
          col * 64,
          0,
          64,
          36,
          sx + ox,
          p.y - 2,
          drawW,
          18
        )
      }
    } else if (!isL2 && !isL3 && !isL4 && jungleSheet) {
      ctx.drawImage(
        jungleSheet,
        7 * 64,
        0,
        64,
        64,
        sx + 4,
        p.y + 8,
        18,
        Math.min(54, GROUND_Y - p.y - 6)
      )
      ctx.drawImage(
        jungleSheet,
        7 * 64,
        0,
        64,
        64,
        sx + p.w - 22,
        p.y + 8,
        18,
        Math.min(54, GROUND_Y - p.y - 6)
      )
      const segW = 32
      for (let ox = 0; ox < p.w; ox += segW) {
        const drawW = Math.min(segW, p.w - ox)
        const col = ox === 0 ? 4 : ox + segW >= p.w ? 6 : 5
        ctx.drawImage(
          jungleSheet,
          col * 64,
          0,
          64,
          48,
          sx + ox,
          p.y - 2,
          drawW,
          24
        )
      }
    } else if (tilesSheet) {
      // Support pillars underneath (Col 4 steel truss for L2, Col 5 stone pillar for L1)
      const pillarCol = isL2 ? 4 : 5
      ctx.drawImage(
        tilesSheet,
        pillarCol * 64,
        64,
        64,
        64,
        sx + 4,
        p.y + 8,
        18,
        Math.min(48, GROUND_Y - p.y - 6)
      )
      ctx.drawImage(
        tilesSheet,
        pillarCol * 64,
        64,
        64,
        64,
        sx + p.w - 22,
        p.y + 8,
        18,
        Math.min(48, GROUND_Y - p.y - 6)
      )
      // Seamless flat steel bridge deck (Row 1 Col 0 left cap, Col 1-2 mid beams, Col 3 right cap)
      const segW = 32
      let segIdx = 0
      for (let ox = 0; ox < p.w; ox += segW) {
        const drawW = Math.min(segW, p.w - ox)
        const col =
          ox === 0 ? 0 : ox + segW >= p.w ? 3 : segIdx % 2 === 0 ? 1 : 2
        ctx.drawImage(
          tilesSheet,
          col * 64,
          64,
          64,
          44,
          sx + ox,
          p.y - 2,
          drawW,
          22
        )
        segIdx++
      }
    } else if (propsSheet) {
      // Riveted iron support pillars underneath
      ctx.drawImage(propsSheet, 7 * 64, 0, 64, 64, sx + 2, p.y + 4, 18, 22)
      ctx.drawImage(
        propsSheet,
        7 * 64,
        0,
        64,
        64,
        sx + p.w - 20,
        p.y + 4,
        18,
        22
      )
      // Tiled steel catwalk surface (left cap, middle beams, right cap)
      const segW = 28
      for (let ox = 0; ox < p.w; ox += segW) {
        const drawW = Math.min(segW, p.w - ox)
        const col = ox === 0 ? 4 : ox + segW >= p.w ? 6 : 5
        ctx.drawImage(
          propsSheet,
          col * 64,
          0,
          64,
          64,
          sx + ox,
          p.y - 16,
          drawW,
          28
        )
      }
    } else {
      ctx.fillStyle = '#120d10'
      ctx.fillRect(sx - 1, p.y - 1, p.w + 2, p.h + 4)
      ctx.fillStyle = isL2 ? '#3f383d' : '#4b4540'
      ctx.fillRect(sx, p.y, p.w, p.h + 2)
      ctx.fillStyle = isL2 ? '#786b73' : '#8b8178'
      ctx.fillRect(sx, p.y, p.w, 3)
      ctx.fillStyle = '#292524'
      ctx.fillRect(sx, p.y + p.h - 1, p.w, 3)
      for (let bx = sx + 12; bx < sx + p.w - 4; bx += 14) {
        ctx.fillRect(bx, p.y, 1, p.h)
      }
      ctx.fillRect(sx + 5, p.y + p.h + 2, 7, 11)
      ctx.fillRect(sx + p.w - 12, p.y + p.h + 2, 7, 11)
    }
  }

  // Checkpoint gothic iron standard (crimson tattered banner -> glowing emerald banner)
  const cpx = Math.floor(state.checkpointX - cam)
  if (cpx > -36 && cpx < VIEW_W + 36) {
    if (propsSheet) {
      const flagCol = state.checkpointReached ? 6 : 5
      ctx.drawImage(
        propsSheet,
        flagCol * 64,
        64,
        64,
        64,
        cpx - 28,
        GROUND_Y - 58,
        60,
        60
      )
    } else {
      ctx.fillStyle = '#1f2937'
      ctx.fillRect(cpx - 1, GROUND_Y - 50, 5, 50)
      ctx.fillStyle = '#9ca3af'
      ctx.fillRect(cpx, GROUND_Y - 49, 3, 49)
      ctx.fillStyle = '#eab308'
      ctx.fillRect(cpx - 4, GROUND_Y - 52, 11, 3)
      ctx.fillStyle = state.checkpointReached ? '#16a34a' : '#991b1b'
      ctx.fillRect(cpx + 3, GROUND_Y - 46, 22, 16)
      ctx.fillStyle = state.checkpointReached ? '#4ade80' : '#dc2626'
      ctx.fillRect(cpx + 5, GROUND_Y - 44, 18, 12)
      ctx.fillStyle = '#facc15'
      ctx.fillRect(cpx + 11, GROUND_Y - 40, 6, 5)
    }
  }
}

function drawCrate(ctx: CanvasRenderingContext2D, c: CrateState, cam: number) {
  const sx = Math.floor(c.x - cam)
  if (sx + c.w < -24 || sx > VIEW_W + 24) return
  const vfx = getLoadedSprite('vfxSheet')
  if (vfx) {
    // Row 3 Col 0: intact crate, Col 1: splintered broken crate rubble
    const col = c.broken ? 1 : 0
    ctx.drawImage(vfx, col * 48, 3 * 48, 48, 48, sx - 4, c.y - 6, 28, 28)
    return
  }
  if (c.broken) return
  drawPixelSprite(ctx, 'crate', SUPPLY_CRATE, CRATE_PALETTE, sx, c.y + 4)
}

function drawPickup(
  ctx: CanvasRenderingContext2D,
  pk: PickupState,
  cam: number,
  t: number
) {
  const sx = Math.floor(pk.x - cam)
  const bob = Math.round(Math.sin(t * 7 + pk.id) * 2)
  const sy = Math.floor(pk.y + bob)

  const plasmaCover = getLoadedSprite('plasmaCoverSheet')
  if (pk.type === 'plasma' && plasmaCover) {
    // Glowing cyan [P] arcade weapon pickup badge (Row 0 Col 6)
    ctx.drawImage(plasmaCover, 6 * 64, 0, 64, 64, sx - 4, sy - 6, 24, 24)
    return
  }

  const vfx = getLoadedSprite('vfxSheet')
  if (vfx && pk.type !== 'plasma') {
    const colMap: Record<Exclude<PickupState['type'], 'plasma'>, number> = {
      heavy: 2,
      melta: 3,
      rocket: 4,
      medkit: 5,
      ammo: 6,
      shells: 7,
    }
    ctx.drawImage(
      vfx,
      colMap[pk.type] * 48,
      3 * 48,
      48,
      48,
      sx - 3,
      sy - 6,
      22,
      22
    )
    return
  }

  const badge: Record<
    PickupState['type'],
    { bg: string; hi: string; letter: string }
  > = {
    heavy: { bg: '#ca8a04', hi: '#fde047', letter: 'H' },
    melta: { bg: '#ea580c', hi: '#fdba74', letter: 'M' },
    rocket: { bg: '#dc2626', hi: '#fca5a5', letter: 'R' },
    plasma: { bg: '#0284c7', hi: '#7dd3fc', letter: 'P' },
    medkit: { bg: '#16a34a', hi: '#86efac', letter: '+' },
    ammo: { bg: '#2563eb', hi: '#93c5fd', letter: 'A' },
    shells: { bg: '#0891b2', hi: '#67e8f9', letter: 'S' },
  }
  const style = badge[pk.type]

  ctx.fillStyle = '#09090b'
  ctx.fillRect(sx - 1, sy - 1, 18, 15)
  ctx.fillStyle = style.bg
  ctx.fillRect(sx, sy, 16, 13)
  ctx.fillStyle = style.hi
  ctx.fillRect(sx + 1, sy + 1, 14, 2)
  ctx.fillStyle = '#09090b'
  ctx.font = 'bold 9px monospace'
  ctx.fillText(style.letter, sx + 5, sy + 10)
}

function drawMuzzleFlash(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  cam: number
) {
  // All weapon firing frames on player_sheet.png + player_weapons_sheet.png now include
  // crisp baked pixel-art muzzle blasts; only draw procedural flash in fallback mode.
  if (
    p.inTankId !== null ||
    p.muzzleFlashTimer <= 0 ||
    getLoadedSprite('playerWeaponsSheet') ||
    (p.weapon === 'las' && getLoadedSprite('playerSheet'))
  ) {
    return
  }
  const sx = Math.floor(p.x - cam)
  const sy = Math.floor(p.y)
  const worldAngle = p.facing === 1 ? p.aimElevation : Math.PI - p.aimElevation
  const shoulderX = sx + p.width / 2
  const shoulderY = p.crouching ? sy + 17 : sy + 12
  const mx = shoulderX + Math.cos(worldAngle) * 14
  const my = shoulderY + Math.sin(worldAngle) * 14

  const outer = '#f97316'
  const mid = '#facc15'

  ctx.save()
  ctx.translate(Math.floor(mx), Math.floor(my))
  ctx.rotate(worldAngle)
  ctx.fillStyle = outer
  ctx.fillRect(0, -3, 10, 6)
  ctx.fillRect(8, -1, 5, 2)
  ctx.fillStyle = mid
  ctx.fillRect(1, -2, 7, 4)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, -1, 4, 2)
  ctx.restore()
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  pr: ProjectileState,
  cam: number,
  elapsedTime: number
) {
  const sx = Math.floor(pr.x - cam)
  const sy = Math.floor(pr.y)
  const angle = Math.atan2(pr.vy, pr.vx)
  if (pr.kind === 'plasma') {
    const plasmaCover = getLoadedSprite('plasmaCoverSheet')
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    if (plasmaCover) {
      ctx.drawImage(plasmaCover, 5 * 64, 0, 64, 64, -14, -14, 28, 28)
    } else {
      ctx.fillStyle = '#0284c7'
      ctx.fillRect(-10, -4, 20, 8)
      ctx.fillStyle = '#38bdf8'
      ctx.fillRect(-8, -2, 16, 4)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(-4, -1, 9, 2)
    }
    ctx.restore()
    return
  }
  if (pr.kind === 'warp_bolt') {
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    ctx.fillStyle = '#c026d3'
    ctx.fillRect(-8, -4, 16, 8)
    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(-6, -2, 12, 4)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-3, -1, 6, 2)
    ctx.restore()
    return
  }
  const vfx = getLoadedSprite('vfxSheet')

  if (vfx) {
    const f = Math.floor(elapsedTime * 16 + pr.id) % 2
    let row = 0
    let col = f
    let size = 18
    let rotate = true

    if (pr.kind === 'las') {
      row = 0
      col = 0 + f
      size = 18
    } else if (pr.kind === 'heavy' || pr.kind === 'tank_bullet') {
      row = 0
      col = 2 + f
      size = 16
    } else if (pr.kind === 'melta') {
      row = 0
      col = 4 + f
      size = 18
    } else if (pr.kind === 'rocket') {
      row = 0
      col = 6 + f
      size = 24
    } else if (pr.kind === 'grenade') {
      row = 1
      col = 0 + f
      size = 16
      rotate = false
    } else if (pr.kind === 'tank_shell') {
      row = 1
      col = 2 + f
      size = 24
    } else if (pr.kind === 'heretic_bolt') {
      row = 1
      col = 6 + f
      size = 20
    } else {
      // acid / boss_mortar
      row = 1
      col = 4 + f
      size = pr.kind === 'boss_mortar' ? 22 : 16
    }

    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.translate(sx, sy)
    if (rotate) {
      ctx.rotate(angle)
    } else {
      ctx.rotate(elapsedTime * 10)
    }
    ctx.drawImage(
      vfx,
      col * 48,
      row * 48,
      48,
      48,
      -size / 2,
      -size / 2,
      size,
      size
    )
    ctx.restore()
    return
  }

  if (pr.kind === 'las' || pr.kind === 'heretic_bolt') {
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    ctx.fillStyle = pr.kind === 'heretic_bolt' ? '#7f1d1d' : '#991b1b'
    ctx.fillRect(-7, -2, 14, 4)
    ctx.fillStyle = pr.kind === 'heretic_bolt' ? '#f97316' : '#ef4444'
    ctx.fillRect(-6, -1, 12, 2)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-3, -1, 6, 1)
    ctx.restore()
  } else if (pr.kind === 'heavy' || pr.kind === 'tank_bullet') {
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    ctx.fillStyle = '#b45309'
    ctx.fillRect(-5, -2, 10, 4)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(-4, -1, 8, 2)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-1, -1, 4, 2)
    ctx.restore()
  } else if (pr.kind === 'melta') {
    ctx.fillStyle = '#ea580c'
    ctx.fillRect(sx - 5, sy - 5, 10, 10)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(sx - 3, sy - 3, 6, 6)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(sx - 1, sy - 1, 3, 3)
  } else if (pr.kind === 'rocket' || pr.kind === 'tank_shell') {
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    ctx.fillStyle = '#111827'
    ctx.fillRect(-6, -4, 12, 8)
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(-5, -3, 10, 6)
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(2, -2, 3, 4)
    ctx.fillStyle = '#f97316'
    ctx.fillRect(-9, -2, 4, 4)
    ctx.restore()
  } else if (pr.kind === 'grenade') {
    ctx.fillStyle = '#111827'
    ctx.fillRect(sx - 4, sy - 4, 8, 8)
    ctx.fillStyle = '#4d7c0f'
    ctx.fillRect(sx - 3, sy - 3, 6, 6)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(sx - 1, sy - 4, 2, 2)
  } else {
    // Bio-acid / mortar
    ctx.fillStyle = '#365314'
    ctx.fillRect(
      sx - pr.radius - 1,
      sy - pr.radius - 1,
      pr.radius * 2 + 2,
      pr.radius * 2 + 2
    )
    ctx.fillStyle = '#84cc16'
    ctx.fillRect(sx - pr.radius, sy - pr.radius, pr.radius * 2, pr.radius * 2)
    ctx.fillStyle = '#ecfccb'
    ctx.fillRect(sx - 2, sy - 2, 4, 4)
  }
}

function drawHud(ctx: CanvasRenderingContext2D, state: GameState) {
  const p = state.player
  const tank =
    p.inTankId !== null
      ? (state.tanks.find((t) => t.id === p.inTankId && !t.destroyed) ?? null)
      : null
  const hud = getLoadedSprite('hudSheet')

  ctx.fillStyle = 'rgba(10, 12, 18, 0.82)'
  ctx.fillRect(0, 0, VIEW_W, 30)
  ctx.fillStyle = 'rgba(148, 163, 184, 0.22)'
  ctx.fillRect(0, 30, VIEW_W, 1)

  const xOff = hud ? 32 : 8
  if (hud) {
    // Guardsman portrait (normal Col 0, hurt Col 1)
    const portCol = p.invulnTimer > 0.65 ? 1 : 0
    ctx.drawImage(hud, portCol * 48, 0, 48, 48, 4, 2, 26, 26)
  }

  ctx.fillStyle = '#cbd5e1'
  ctx.font = 'bold 8px monospace'
  if (!hud) ctx.fillText('HP', 8, 11)
  for (let i = 0; i < p.maxHp; i++) {
    if (hud) {
      const pipCol = i < p.hp ? 2 : 3
      ctx.drawImage(hud, pipCol * 48, 0, 48, 48, xOff + i * 15, 1, 14, 14)
    } else {
      ctx.fillStyle = '#09090b'
      ctx.fillRect(23 + i * 10, 3, 10, 10)
      ctx.fillStyle = i < p.hp ? '#ef4444' : '#334155'
      ctx.fillRect(24 + i * 10, 4, 8, 8)
      if (i < p.hp) {
        ctx.fillStyle = '#fca5a5'
        ctx.fillRect(25 + i * 10, 5, 6, 2)
      }
    }
  }

  if (tank) {
    if (hud) {
      for (let i = 0; i < tank.maxHp; i++) {
        const shieldCol = i < tank.hp ? 4 : 5
        ctx.drawImage(hud, shieldCol * 48, 0, 48, 48, xOff + i * 11, 15, 11, 13)
      }
    } else {
      ctx.fillStyle = '#60a5fa'
      ctx.fillText('ARMOR', 8, 23)
      for (let i = 0; i < tank.maxHp; i++) {
        ctx.fillStyle = i < tank.hp ? '#38bdf8' : '#1e293b'
        ctx.fillRect(42 + i * 7, 16, 5, 7)
      }
    }
  } else {
    const weaponNames: Record<PlayerState['weapon'], string> = {
      las: 'LAS',
      heavy: 'AUTO',
      melta: 'MELTA',
      rocket: 'KRAK',
      plasma: 'PLASMA',
    }
    const weaponCols: Record<PlayerState['weapon'], number> = {
      las: 1,
      heavy: 2,
      melta: 3,
      rocket: 4,
      plasma: 3,
    }
    const ammoText = p.weapon === 'las' ? 'INF' : String(p.ammo)
    const plasmaCover = getLoadedSprite('plasmaCoverSheet')
    if (p.weapon === 'plasma' && plasmaCover) {
      ctx.drawImage(plasmaCover, 7 * 64, 0, 64, 64, xOff - 2, 13, 18, 17)
      ctx.fillStyle = '#38bdf8'
      ctx.fillText(`PLASMA [${ammoText}]`, xOff + 17, 25)
    } else if (hud) {
      ctx.drawImage(
        hud,
        weaponCols[p.weapon] * 48,
        48,
        48,
        48,
        xOff - 1,
        14,
        16,
        15
      )
      ctx.fillStyle = '#facc15'
      ctx.fillText(`${weaponNames[p.weapon]} [${ammoText}]`, xOff + 17, 25)
    } else {
      ctx.fillStyle = '#facc15'
      ctx.fillText(`${weaponNames[p.weapon]} [${ammoText}]`, 8, 23)
    }
  }

  ctx.fillStyle = '#e2e8f0'
  if (tank) {
    if (hud) {
      ctx.drawImage(hud, 0, 48, 48, 48, 164, 1, 13, 13)
      ctx.fillText(`x${tank.shells}`, 179, 11)
    } else {
      ctx.fillText(`SHELLS: ${tank.shells}`, 160, 11)
    }
    ctx.fillStyle = '#93c5fd'
    ctx.fillText('[E] EJECT', 166, 25)
  } else {
    if (hud) {
      ctx.drawImage(hud, 6 * 48, 0, 48, 48, 164, 1, 13, 13)
      ctx.fillText(`x${p.grenades}`, 179, 11)
      ctx.drawImage(hud, 7 * 48, 0, 48, 48, 164, 15, 13, 13)
      ctx.fillStyle = '#94a3b8'
      ctx.fillText(`${state.comradesRescued}/${state.totalComrades}`, 179, 25)
    } else {
      ctx.fillText(`GRENADES: ${p.grenades}`, 160, 11)
      ctx.fillStyle = '#94a3b8'
      ctx.fillText(
        `SAVED: ${state.comradesRescued}/${state.totalComrades}`,
        160,
        23
      )
    }
  }

  ctx.fillStyle = '#fde047'
  ctx.textAlign = 'right'
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, VIEW_W - 8, 11)
  const pct = Math.min(
    100,
    Math.round((state.player.x / (state.levelWidth - 180)) * 100)
  )
  ctx.fillStyle = '#94a3b8'
  const stageLabel =
    state.level === 4
      ? 'M4 HELLSCAPE'
      : state.level === 3
        ? 'M3 VOIDSHIP'
        : state.level === 2
          ? 'M2 CITADEL'
          : 'M1 BASILICA'
  ctx.fillText(`${stageLabel}  ${pct}%`, VIEW_W - 8, 25)
  ctx.textAlign = 'left'

  if (!state.bossArenaLocked && state.status === 'playing') {
    const enemiesOnScreen = state.enemies.some(
      (e) =>
        e.alive && e.x > state.cameraX + 20 && e.x < state.cameraX + VIEW_W - 10
    )
    if (!enemiesOnScreen && Math.floor(state.elapsedTime * 3) % 2 === 0) {
      if (hud) {
        const goCol = Math.floor(state.elapsedTime * 6) % 2 === 0 ? 6 : 7
        ctx.drawImage(hud, goCol * 48, 48, 48, 48, VIEW_W - 44, 38, 34, 34)
      } else {
        ctx.fillStyle = '#09090b'
        ctx.font = 'bold 12px monospace'
        ctx.fillText('GO →', VIEW_W - 47, 57)
        ctx.fillStyle = '#facc15'
        ctx.fillText('GO →', VIEW_W - 48, 56)
      }
    }
  }

  if (state.bannerText && state.bannerTimer > 0) {
    ctx.fillStyle = 'rgba(15, 10, 16, 0.82)'
    ctx.fillRect(0, 62, VIEW_W, 24)
    ctx.fillStyle =
      state.bannerText.includes('WARNING') ||
      state.bannerText.includes('ENRAGED')
        ? '#f87171'
        : '#fde047'
    ctx.font = 'bold 11px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(state.bannerText, VIEW_W / 2, 78)
    ctx.textAlign = 'left'
  }

  if (state.boss.active && !state.boss.defeated) {
    const barW = 260
    const barX = (VIEW_W - barW) / 2
    const barY = VIEW_H - 22
    const bossName =
      state.level === 4
        ? 'LORD OF SKULLS'
        : state.level === 3
          ? 'LORD OF CHANGE'
          : state.level === 2
            ? 'IRON ABOMINATION'
            : 'DREAD CARAPACE'
    ctx.fillStyle = 'rgba(10, 12, 18, 0.88)'
    ctx.fillRect(barX - 4, barY - 12, barW + 8, 22)
    if (hud) {
      ctx.drawImage(hud, 5 * 48, 48, 48, 48, barX - 24, barY - 12, 22, 22)
    }
    ctx.fillStyle = state.boss.phase === 2 ? '#f87171' : '#e2e8f0'
    ctx.font = 'bold 8px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(
      state.boss.phase === 2 ? `${bossName} [ENRAGED]` : bossName,
      VIEW_W / 2,
      barY - 3
    )
    ctx.textAlign = 'left'
    ctx.fillStyle = '#1f2937'
    ctx.fillRect(barX, barY, barW, 7)
    const ratio = Math.max(0, state.boss.hp / state.boss.maxHp)
    ctx.fillStyle =
      state.boss.phase === 2
        ? '#dc2626'
        : state.level === 2
          ? '#ea580c'
          : '#a855f7'
    ctx.fillRect(barX, barY, Math.round(barW * ratio), 7)
  }
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  characterRenderer: CharacterRenderer = defaultCharacterRenderer
) {
  const scaleX = ctx.canvas.width / VIEW_W
  const scaleY = ctx.canvas.height / VIEW_H
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.save()

  if (state.shakeTimer > 0 && state.shakeIntensity > 0) {
    const sx = Math.round(
      Math.sin(state.elapsedTime * 75) * state.shakeIntensity
    )
    const sy = Math.round(
      Math.cos(state.elapsedTime * 63) * state.shakeIntensity
    )
    ctx.translate(sx, sy)
  }

  drawBackdrop(ctx, state)
  drawWorldTerrain(ctx, state)

  const cam = state.cameraX
  for (const crate of state.crates) drawCrate(ctx, crate, cam)
  for (const comrade of state.comrades) {
    characterRenderer.drawComrade(
      ctx,
      comrade,
      Math.floor(comrade.x - cam),
      Math.floor(comrade.y),
      state.elapsedTime
    )
  }
  for (const pk of state.pickups) drawPickup(ctx, pk, cam, state.elapsedTime)
  for (const tank of state.tanks) {
    characterRenderer.drawTank(
      ctx,
      tank,
      state.player,
      Math.floor(tank.x - cam),
      Math.floor(tank.y),
      state.elapsedTime
    )
  }
  for (const enemy of state.enemies) {
    characterRenderer.drawEnemy(
      ctx,
      enemy,
      state.level,
      Math.floor(enemy.x - cam),
      Math.floor(enemy.y),
      state.elapsedTime
    )
  }
  characterRenderer.drawBoss(
    ctx,
    state.boss,
    state.level,
    Math.floor(state.boss.x - cam),
    Math.floor(state.boss.y),
    state.elapsedTime
  )
  characterRenderer.drawPlayer(
    ctx,
    state.player,
    Math.floor(state.player.x - cam),
    Math.floor(state.player.y),
    state.elapsedTime
  )
  drawMuzzleFlash(ctx, state.player, cam)
  for (const pr of state.projectiles) {
    drawProjectile(ctx, pr, cam, state.elapsedTime)
  }

  // Crisp 6-frame Metal Slug fireball explosions & bullet impact bursts (vfx_sheet.png Row 2)
  const vfx = getLoadedSprite('vfxSheet')
  if (vfx) {
    for (const ex of state.explosions) {
      const sx = Math.floor(ex.x - cam)
      const sy = Math.floor(ex.y)
      const prog = Math.min(0.999, ex.age / ex.duration)
      const col =
        ex.kind === 'fireball'
          ? Math.floor(prog * 6)
          : ex.kind === 'spark'
            ? 6
            : 7
      ctx.drawImage(
        vfx,
        col * 48,
        2 * 48,
        48,
        48,
        sx - ex.size / 2,
        sy - ex.size / 2,
        ex.size,
        ex.size
      )
    }
  }

  for (const pt of state.particles) {
    const sx = Math.floor(pt.x - cam)
    const sy = Math.floor(pt.y)
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife)
    ctx.fillStyle = pt.color
    ctx.fillRect(sx, sy, pt.size, pt.size)
  }
  ctx.globalAlpha = 1

  ctx.font = 'bold 8px monospace'
  for (const ft of state.floatingTexts) {
    ctx.globalAlpha = Math.min(1, ft.life * 1.4)
    ctx.fillStyle = '#09090b'
    ctx.fillText(ft.text, Math.floor(ft.x - cam) + 1, Math.floor(ft.y) + 1)
    ctx.fillStyle = ft.color
    ctx.fillText(ft.text, Math.floor(ft.x - cam), Math.floor(ft.y))
  }
  ctx.globalAlpha = 1

  ctx.restore()
  drawHud(ctx, state)
}
