import {
  SpriteSheetCharacterRenderer,
  type CharacterRenderer,
} from './characterRenderer'
import {
  getBossName,
  getPlayerMuzzle,
  getPlayerShellEject,
  getTankCannonMuzzle,
  getTankMuzzle,
} from './engine'
import { getLoadedSprite } from './spriteAssets'
import { CRATE_PALETTE, drawPixelSprite, SUPPLY_CRATE } from './sprites'
import {
  GROUND_Y,
  VIEW_H,
  VIEW_W,
  type AllyState,
  type BarricadeState,
  type CrateState,
  type GameState,
  type HazardZone,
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
  const cam = Math.round(state.cameraX)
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

function drawLivingAtmosphere(ctx: CanvasRenderingContext2D, state: GameState) {
  const t = state.elapsedTime
  const cam = Math.round(state.cameraX)
  const lvl = state.level
  const ambFx = getLoadedSprite('ambientBackdropFxSheet')

  // Distant animated winged silhouettes (M1 bio-flyers & M6 rift-bats)
  if (ambFx && (lvl === 1 || lvl === 6)) {
    ctx.save()
    ctx.globalAlpha = lvl === 6 ? 0.52 : 0.44
    const f = Math.floor(t * 7) % 4
    for (let i = 0; i < 3; i++) {
      const bx = Math.floor(
        ((VIEW_W +
          60 -
          ((t * (22 + i * 7) + i * 170 + cam * 0.16) % (VIEW_W + 90)) +
          (VIEW_W + 90)) %
          (VIEW_W + 90)) -
          30
      )
      const by = Math.floor(42 + i * 20 + Math.sin(t * 3 + i * 2) * 6)
      ctx.drawImage(ambFx, f * 48, 48, 48, 48, bx, by, 22, 22)
    }
    ctx.restore()
  }

  // 1. Mission 2 (Citadel) & Mission 6 (Last Bastion): Sweeping searchlights + AA tracers + artillery flashes
  if (lvl === 2 || lvl === 6) {
    const flashWave = Math.sin(t * 2.1) * Math.sin(t * 5.7)
    if (flashWave > 0.78) {
      const alpha = Math.min(0.2, (flashWave - 0.78) * 0.85)
      ctx.fillStyle =
        lvl === 6
          ? `rgba(253, 224, 71, ${alpha.toFixed(3)})`
          : `rgba(251, 146, 60, ${alpha.toFixed(3)})`
      ctx.fillRect(0, 0, VIEW_W, GROUND_Y)
    }

    // Sweeping fortress searchlight beams
    ctx.save()
    ctx.globalAlpha = lvl === 6 ? 0.09 : 0.06
    ctx.fillStyle = lvl === 6 ? '#fef3c7' : '#fca5a5'
    for (let i = 0; i < (lvl === 6 ? 3 : 2); i++) {
      const baseX =
        ((((i * 190 + 70 - cam * 0.14) % (VIEW_W + 140)) + (VIEW_W + 140)) %
          (VIEW_W + 140)) -
        70
      const sweep = Math.sin(t * (0.55 + i * 0.22) + i * 2.1) * 58
      ctx.beginPath()
      ctx.moveTo(Math.floor(baseX), GROUND_Y - 12)
      ctx.lineTo(Math.floor(baseX + sweep - 22), 24)
      ctx.lineTo(Math.floor(baseX + sweep + 22), 24)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()

    // Anti-air tracer streaks
    for (let i = 0; i < (lvl === 6 ? 4 : 2); i++) {
      const cycle = (t * (0.55 + i * 0.17) + i * 0.31) % 1
      if (cycle < 0.35) {
        const p = cycle / 0.35
        const sx =
          ((((90 + i * 135 - cam * 0.12) % VIEW_W) + VIEW_W) % VIEW_W) + p * 68
        const sy = GROUND_Y - 48 - p * 128
        ctx.fillStyle = lvl === 6 ? '#fde047' : '#fb7185'
        ctx.fillRect(Math.floor(sx), Math.floor(sy), 3, 1)
        ctx.fillStyle = 'rgba(255,255,255,0.7)'
        ctx.fillRect(Math.floor(sx + 2), Math.floor(sy - 1), 2, 1)
      }
    }

    // Mission 6 bonus: Flaming orbital drop-pods + intermittent distant AA flak bursts!
    if (lvl === 6) {
      for (let i = 0; i < 3; i++) {
        const cycle = (t * (0.34 + i * 0.11) + i * 0.42) % 1
        if (cycle < 0.5) {
          const p = cycle / 0.5
          const dx = Math.floor(
            ((((360 - i * 110 - cam * 0.1) % VIEW_W) + VIEW_W) % VIEW_W) -
              p * 120
          )
          const dy = Math.floor(28 + p * 140)
          ctx.fillStyle = '#f97316'
          ctx.fillRect(dx + 3, dy - 3, 3, 2)
          ctx.fillStyle = '#fde047'
          ctx.fillRect(dx, dy, 3, 3)
        }
      }
      // Animated distant AA flak bursts in the upper sky (uses ambient_backdrop_fx_sheet Row 0 Col 4..7!)
      for (let i = 0; i < 3; i++) {
        const cycle = (t * (0.48 + i * 0.19) + i * 0.37) % 1
        if (cycle < 0.32) {
          const p = cycle / 0.32
          const fx = Math.floor(
            ((((75 + i * 145 - cam * 0.12) % (VIEW_W - 40)) + (VIEW_W - 40)) %
              (VIEW_W - 40)) +
              20
          )
          const fy = 40 + ((i * 23) % 42)
          if (ambFx) {
            const fCol = 4 + Math.min(3, Math.floor(p * 4))
            ctx.save()
            ctx.globalAlpha = 0.65
            ctx.drawImage(ambFx, fCol * 48, 0, 48, 48, fx - 14, fy - 14, 28, 28)
            ctx.restore()
          } else {
            const r = 3 + Math.floor(p * 7)
            ctx.fillStyle =
              p < 0.35
                ? `rgba(253, 224, 71, ${(0.55 - p).toFixed(2)})`
                : `rgba(120, 113, 108, ${((1 - p) * 0.38).toFixed(2)})`
            ctx.fillRect(
              fx - r,
              fy - Math.floor(r * 0.7),
              r * 2,
              Math.max(3, Math.floor(r * 1.4))
            )
          }
        }
      }
    }
  }

  // 2. Mission 1 (Overgrown Jungle Ruins): Subtle god-ray shimmer, low mist bands & drifting alien spores
  if (lvl === 1) {
    // Gentle diagonal sunbeam shimmer (very low opacity)
    ctx.save()
    ctx.globalAlpha = 0.045 + Math.sin(t * 0.9) * 0.015
    ctx.fillStyle = '#fef3c7'
    for (let i = 0; i < 2; i++) {
      const bx = Math.floor(
        ((((110 + i * 210 - cam * 0.16) % (VIEW_W + 120)) + (VIEW_W + 120)) %
          (VIEW_W + 120)) -
          60
      )
      ctx.beginPath()
      ctx.moveTo(bx, 30)
      ctx.lineTo(bx + 36, 30)
      ctx.lineTo(bx + 92, GROUND_Y)
      ctx.lineTo(bx + 42, GROUND_Y)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()

    // Slow-drifting low-opacity jungle mist bands near the ruin floor
    for (let i = 0; i < 5; i++) {
      const mx = Math.floor(
        ((((i * 120 + t * 9 - cam * 0.28) % (VIEW_W + 100)) + (VIEW_W + 100)) %
          (VIEW_W + 100)) -
          50
      )
      const my = GROUND_Y - 18 - (i % 2) * 10
      ctx.fillStyle = 'rgba(203, 213, 225, 0.09)'
      ctx.fillRect(mx, my, 64, 12)
    }

    for (let i = 0; i < 22; i++) {
      const depth = i % 2 === 0 ? 0.25 : 0.42
      const sx =
        (((i * 67 + Math.sin(t * 1.3 + i) * 14 - cam * depth) % VIEW_W) +
          VIEW_W) %
        VIEW_W
      const sy =
        (((i * 39 + t * (7 + (i % 3) * 3)) % (GROUND_Y - 22)) +
          (GROUND_Y - 22)) %
        (GROUND_Y - 22)
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(163, 230, 53, 0.7)'
          : i % 3 === 1
            ? 'rgba(192, 132, 252, 0.65)'
            : 'rgba(134, 239, 172, 0.5)'
      ctx.fillRect(Math.floor(sx), Math.floor(sy), i % 4 === 0 ? 2 : 1, 1)
    }
    return
  }

  // 3. Mission 3 (Void Barge Spaceship): Brief window lightning illumination wash + pulsing rune glow + dust motes
  if (lvl === 3) {
    const boltPulse = Math.sin(t * 2.9) * Math.sin(t * 7.1)
    if (boltPulse > 0.78) {
      // Soft window illumination flash behind the arched hull (no hard distracting foreground clutter)
      const alpha = Math.min(0.16, (boltPulse - 0.78) * 0.7)
      ctx.fillStyle = `rgba(192, 132, 252, ${alpha.toFixed(3)})`
      ctx.fillRect(0, 30, VIEW_W, GROUND_Y - 30)
      let lx = Math.floor(((120 + Math.floor(t * 3) * 97) % (VIEW_W - 80)) + 40)
      for (let y = 34; y < 126; y += 4) {
        lx += (((y + Math.floor(t * 20)) % 3) - 1) * 4
        ctx.fillStyle = 'rgba(232, 121, 249, 0.55)'
        ctx.fillRect(lx - 1, y, 3, 4)
        ctx.fillStyle = 'rgba(56, 189, 248, 0.75)'
        ctx.fillRect(lx, y, 1, 4)
      }
    }
    for (let i = 0; i < 26; i++) {
      const sx =
        (((i * 79 - t * (10 + (i % 4) * 4) - cam * 0.25) % VIEW_W) + VIEW_W) %
        VIEW_W
      const sy =
        ((((i * 43 + Math.sin(t * 2.2 + i) * 10) % (GROUND_Y - 34)) +
          (GROUND_Y - 34)) %
          (GROUND_Y - 34)) +
        30
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(56, 189, 248, 0.7)' : 'rgba(232, 121, 249, 0.65)'
      ctx.fillRect(Math.floor(sx), Math.floor(sy), i % 5 === 0 ? 2 : 1, 1)
    }
    return
  }

  // 4. Mission 5 (Plague Mire): Creeping toxic green marsh fog + animated fly swarms + rising spores
  if (lvl === 5) {
    if (ambFx) {
      ctx.save()
      ctx.globalAlpha = 0.55
      const f = 4 + (Math.floor(t * 7) % 4)
      for (let i = 0; i < 3; i++) {
        const sx = Math.floor(
          ((((80 + i * 165 - cam * 0.26) % (VIEW_W + 40)) + (VIEW_W + 40)) %
            (VIEW_W + 40)) -
            20
        )
        const sy = Math.floor(
          GROUND_Y - 64 - (i % 2) * 24 + Math.sin(t * 2 + i) * 5
        )
        ctx.drawImage(ambFx, f * 48, 48, 48, 48, sx, sy, 34, 34)
      }
      ctx.restore()
    }
    // Rolling low-lying toxic fog wisps along the swamp floor
    for (let i = 0; i < 6; i++) {
      const fx =
        ((((i * 110 + t * 14 - cam * 0.3) % (VIEW_W + 90)) + (VIEW_W + 90)) %
          (VIEW_W + 90)) -
        45
      const fy = GROUND_Y - 14 - (i % 2) * 8 + Math.sin(t * 1.4 + i) * 2
      ctx.fillStyle = 'rgba(132, 204, 22, 0.14)'
      ctx.fillRect(Math.floor(fx), Math.floor(fy), 52, 10)
    }
    // Darting dark pixel fly clusters + glowing green spore motes
    for (let i = 0; i < 22; i++) {
      const baseX = (((i * 63 - cam * 0.32) % VIEW_W) + VIEW_W) % VIEW_W
      const fx = baseX + Math.sin(t * (5 + (i % 4)) + i * 2) * 12
      const fy =
        GROUND_Y - 28 - ((i * 31) % 120) + Math.cos(t * (6 + (i % 3)) + i) * 7
      if (i % 2 === 0) {
        ctx.fillStyle = '#18181b'
        ctx.fillRect(Math.floor(fx), Math.floor(fy), 2, 1)
      } else {
        ctx.fillStyle = 'rgba(163, 230, 53, 0.72)'
        ctx.fillRect(Math.floor(fx), Math.floor(fy), 1, 1)
      }
    }
    return
  }

  // 5. Mission 2, Mission 4 (Hellscape) & Mission 6: Animated distant ruin flames + smoke + hot embers
  if (ambFx) {
    ctx.save()
    ctx.globalAlpha = 0.48
    const f = Math.floor(t * 8) % 4
    for (let i = 0; i < 3; i++) {
      const fx = Math.floor(
        ((((64 + i * 170 - cam * 0.22) % (VIEW_W + 60)) + (VIEW_W + 60)) %
          (VIEW_W + 60)) -
          30
      )
      ctx.drawImage(
        ambFx,
        f * 48,
        0,
        48,
        48,
        fx,
        GROUND_Y - 46 - (i % 2) * 14,
        34,
        34
      )
    }
    ctx.restore()
  }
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

  const emberCount = lvl === 4 ? 32 : 24
  for (let i = 0; i < emberCount; i++) {
    const depth = i % 2 === 0 ? 0.28 : 0.45
    const ex =
      (((i * 73 + t * (12 + (i % 4) * 5) - cam * depth) % VIEW_W) + VIEW_W) %
      VIEW_W
    const ey =
      (((i * 41 - t * (11 + (i % 3) * 5) + Math.sin(t * 2 + i) * 6) %
        (GROUND_Y - 18)) +
        (GROUND_Y - 18)) %
      (GROUND_Y - 18)
    if (lvl !== 4 && i % 3 === 0) {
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
  const isL5 = state.level === 5
  const isL6 = state.level === 6
  const cam = Math.round(state.cameraX)
  const bg = getLoadedSprite(
    isL6
      ? 'backdropLevel5'
      : isL5
        ? 'backdropPlague'
        : isL4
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
    // Global Background Contrast Pass + 3-Act Environmental Progression Veil
    const progress = Math.max(
      0,
      Math.min(1, cam / Math.max(1, state.levelWidth - VIEW_W))
    )
    const act = progress < 0.34 ? 1 : progress < 0.68 ? 2 : 3
    const haze = ctx.createLinearGradient(0, 30, 0, GROUND_Y)
    if (isL6) {
      // M6: Smoky siege -> Act 3 sickly violet/green warp-storm tint after x=3000
      haze.addColorStop(
        0,
        act === 3 ? 'rgba(32, 12, 46, 0.34)' : 'rgba(14, 12, 24, 0.24)'
      )
      haze.addColorStop(
        1,
        act === 3 ? 'rgba(18, 34, 24, 0.44)' : 'rgba(14, 14, 22, 0.40)'
      )
    } else if (isL5) {
      // M5: Murky olive outskirts -> darkened Act 3 horizon so neon-green bile pops
      haze.addColorStop(
        0,
        act === 3 ? 'rgba(10, 16, 10, 0.38)' : 'rgba(14, 22, 12, 0.26)'
      )
      haze.addColorStop(
        1,
        act === 3 ? 'rgba(10, 16, 10, 0.48)' : 'rgba(14, 22, 12, 0.40)'
      )
    } else if (isL4) {
      // M4: Warm soot -> Act 3 dims bright lava waterfalls by an extra 25% for Boss 4 readability
      haze.addColorStop(
        0,
        act === 3 ? 'rgba(18, 6, 8, 0.44)' : 'rgba(22, 8, 8, 0.28)'
      )
      haze.addColorStop(
        1,
        act === 3 ? 'rgba(16, 6, 8, 0.54)' : 'rgba(20, 8, 10, 0.42)'
      )
    } else if (isL3) {
      // M3: Deep indigo voidship veil
      haze.addColorStop(
        0,
        act === 3 ? 'rgba(18, 8, 36, 0.32)' : 'rgba(10, 10, 26, 0.24)'
      )
      haze.addColorStop(
        1,
        act === 3 ? 'rgba(14, 8, 32, 0.42)' : 'rgba(10, 12, 28, 0.38)'
      )
    } else if (isL2) {
      // M2: Industrial soot -> fiery orange smelter warmth in Act 3
      haze.addColorStop(
        0,
        act === 3 ? 'rgba(38, 14, 8, 0.30)' : 'rgba(16, 12, 16, 0.26)'
      )
      haze.addColorStop(
        1,
        act === 3 ? 'rgba(42, 16, 10, 0.40)' : 'rgba(16, 12, 16, 0.40)'
      )
    } else {
      // M1: Sunlit-mist ruins -> Act 2 darker overgrown jungle canopy -> Act 3 clearing
      haze.addColorStop(
        0,
        act === 2 ? 'rgba(10, 22, 16, 0.32)' : 'rgba(12, 14, 20, 0.24)'
      )
      haze.addColorStop(
        1,
        act === 2 ? 'rgba(10, 24, 16, 0.44)' : 'rgba(14, 14, 20, 0.38)'
      )
    }
    ctx.fillStyle = haze
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y)
  } else if (isL2) {
    drawLevel2Backdrop(ctx, state)
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
    sky.addColorStop(
      0,
      isL6
        ? '#120d22'
        : isL5
          ? '#162210'
          : isL4
            ? '#1c0505'
            : isL3
              ? '#0f1030'
              : '#18222e'
    )
    sky.addColorStop(
      0.5,
      isL6
        ? '#2d1c3d'
        : isL5
          ? '#2f461e'
          : isL4
            ? '#5c110d'
            : isL3
              ? '#3b1566'
              : '#3b2c35'
    )
    sky.addColorStop(
      1,
      isL6
        ? '#7c2d12'
        : isL5
          ? '#4d7c0f'
          : isL4
            ? '#c2410c'
            : isL3
              ? '#0e7490'
              : '#9a4128'
    )
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y)
  }

  drawLivingAtmosphere(ctx, state)

  // M3 Boss Phase 2 (< 50% HP) & M3 Outro: background-only red emergency strobes (strictly behind entities!)
  if (
    state.level === 3 &&
    ((state.boss.active && !state.boss.defeated && state.boss.phase === 2) ||
      state.status === 'missionOutro')
  ) {
    const strobeFreq = state.status === 'missionOutro' ? 14 : 6.5
    const pulse = Math.max(0, Math.sin(state.elapsedTime * strobeFreq))
    const maxAlpha = state.status === 'missionOutro' ? 0.2 : 0.11
    if (pulse > 0.1) {
      ctx.fillStyle = `rgba(220, 38, 38, ${(pulse * maxAlpha).toFixed(3)})`
      ctx.fillRect(0, 30, VIEW_W, GROUND_Y - 30)
    }
  }
}

function drawWorldTerrain(ctx: CanvasRenderingContext2D, state: GameState) {
  const cam = Math.round(state.cameraX)
  const isL2 = state.level === 2
  const isL3 = state.level === 3
  const isL4 = state.level === 4
  const isL5 = state.level === 5
  const isL6 = state.level === 6

  // Ground trench / dark iron floor
  ctx.fillStyle = isL6
    ? '#1d1c22'
    : isL5
      ? '#1b2214'
      : isL4
        ? '#1a0c0c'
        : isL3
          ? '#151828'
          : isL2
            ? '#231c1e'
            : '#302622'
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y)
  ctx.fillStyle = isL6
    ? '#47454f'
    : isL5
      ? '#365314'
      : isL4
        ? '#451a14'
        : isL2
          ? '#4a3d42'
          : '#574a42'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 6)
  ctx.fillStyle = isL6
    ? '#71717a'
    : isL5
      ? '#65a30d'
      : isL4
        ? '#9a3412'
        : isL2
          ? '#716167'
          : '#78685c'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 2)
  ctx.fillStyle = '#161113'
  ctx.fillRect(0, GROUND_Y + 18, VIEW_W, VIEW_H - GROUND_Y - 18)

  const propsSheet = getLoadedSprite('propsSheet')
  const tilesSheet = getLoadedSprite('tilesSheet')
  const jungleSheet = getLoadedSprite('jungleTilesSheet')
  const chaosPropsSheet = getLoadedSprite('chaosPropsSheet')
  const voidSheet = getLoadedSprite('voidshipTilesSheet')
  const hellSheet = getLoadedSprite('hellTilesSheet')
  const plagueSheet = getLoadedSprite('plagueTilesSheet')
  const homeworldSheet = getLoadedSprite('homeworldTilesSheet')
  const safeFloorsSheet = getLoadedSprite('cleanSafeFloorsSheet')
  const landmarksSheet = getLoadedSprite('landmarkPropsSheet')

  const tileStep = VIEW_H - GROUND_Y
  const startTile = Math.floor(cam / tileStep) * tileStep
  const hasPlatformOverhead = (wx: number) =>
    state.platforms.some((p) => wx + 28 > p.x && wx - 12 < p.x + p.w)

  for (let wx = startTile; wx < cam + VIEW_W + tileStep; wx += tileStep) {
    const sx = Math.floor(wx - cam)
    const idx = Math.abs(Math.floor(wx / tileStep))

    // Clean non-glowing safe-floor tiles (M2, M3, M5, M6 use dedicated clean_safe_floors_sheet.png!)
    if (isL6 && safeFloorsSheet) {
      const tileCol = 2 + (idx % 2) // Row 1 Col 2-3: Concrete fortress slab & bunker hatch
      ctx.drawImage(
        safeFloorsSheet,
        tileCol * 64,
        64,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (isL6 && homeworldSheet) {
      const tileCol = idx % 3
      ctx.drawImage(
        homeworldSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (isL5 && safeFloorsSheet) {
      const tileCol = idx % 2 // Row 1 Col 0-1: Timber duckboards & mossy cracked stone
      ctx.drawImage(
        safeFloorsSheet,
        tileCol * 64,
        64,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (isL5 && plagueSheet) {
      const tileCol = idx % 2 === 0 ? 0 : 3
      ctx.drawImage(
        plagueSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (isL4 && hellSheet) {
      const tileCol = idx % 2 === 0 ? 1 : 3
      ctx.drawImage(
        hellSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (isL3 && safeFloorsSheet) {
      const tileCol = 2 + (idx % 2) // Row 0 Col 2-3: Matte steel deck & brass floor grate
      ctx.drawImage(
        safeFloorsSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (isL3 && voidSheet) {
      const safeCols = [0, 1, 3]
      const tileCol = safeCols[idx % safeCols.length]
      ctx.drawImage(
        voidSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (isL2 && safeFloorsSheet) {
      const tileCol = idx % 2 // Row 0 Col 0-1: Riveted industrial iron & basalt flagstones
      ctx.drawImage(
        safeFloorsSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (!isL2 && !isL3 && !isL4 && !isL5 && !isL6 && jungleSheet) {
      const tileCol = idx % 3 // Skip Col 3 (harsh purple bio-square seam)
      ctx.drawImage(
        jungleSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (tilesSheet) {
      const tileCol = isL2 ? (idx % 2 === 0 ? 4 : 6) : 1 + (idx % 3)
      ctx.drawImage(
        tilesSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else if (propsSheet) {
      const tileCol = isL2 ? (idx % 2 === 0 ? 2 : 3) : idx % 4
      ctx.drawImage(
        propsSheet,
        tileCol * 64,
        0,
        64,
        64,
        sx,
        GROUND_Y,
        tileStep,
        tileStep
      )
    } else {
      ctx.fillStyle = '#1f181a'
      ctx.fillRect(sx, GROUND_Y, 1, 7)
      ctx.fillRect(sx + 16, GROUND_Y + 2, 1, 5)
      ctx.fillStyle = isL2 ? '#342a2e' : '#463830'
      ctx.fillRect(sx + 3, GROUND_Y + 8, 12, 4)
      ctx.fillRect(sx + 19, GROUND_Y + 10, 10, 4)
    }

    // Distinct biome midground props (recessed alpha so decorative props never read as solid barricades!)
    if (idx <= 2) continue
    const underPlat = hasPlatformOverhead(wx)
    ctx.save()
    ctx.globalAlpha = 0.58
    if (isL6 && homeworldSheet) {
      if (idx % 9 === 1) {
        const c = idx % 18 === 1 ? 0 : 7
        ctx.drawImage(
          homeworldSheet,
          c * 64,
          64,
          64,
          64,
          sx - 6,
          GROUND_Y - 40,
          42,
          42
        )
      } else if (idx % 9 === 3 && !underPlat) {
        const c = idx % 18 === 3 ? 1 : 4
        ctx.drawImage(
          homeworldSheet,
          c * 64,
          64,
          64,
          64,
          sx - 10,
          GROUND_Y - 56,
          58,
          58
        )
      } else if (idx % 9 === 5) {
        const c = idx % 18 === 5 ? 2 : 6
        ctx.drawImage(
          homeworldSheet,
          c * 64,
          64,
          64,
          64,
          sx - 8,
          GROUND_Y - 44,
          46,
          46
        )
      } else if (idx % 9 === 7 && !underPlat) {
        const c = idx % 18 === 7 ? 3 : 5
        ctx.drawImage(
          homeworldSheet,
          c * 64,
          64,
          64,
          64,
          sx - 8,
          GROUND_Y - 42,
          44,
          44
        )
      }
    } else if (isL5 && plagueSheet) {
      if (idx % 9 === 1) {
        const c = idx % 18 === 1 ? 0 : 7
        ctx.drawImage(
          plagueSheet,
          c * 64,
          64,
          64,
          64,
          sx - 6,
          GROUND_Y - 40,
          42,
          42
        )
      } else if (idx % 9 === 3 && !underPlat) {
        const c = idx % 18 === 3 ? 1 : 4
        ctx.drawImage(
          plagueSheet,
          c * 64,
          64,
          64,
          64,
          sx - 10,
          GROUND_Y - 56,
          58,
          58
        )
      } else if (idx % 9 === 5) {
        const c = idx % 18 === 5 ? 2 : 5
        ctx.drawImage(
          plagueSheet,
          c * 64,
          64,
          64,
          64,
          sx - 8,
          GROUND_Y - 42,
          44,
          44
        )
      } else if (idx % 9 === 7) {
        const c = idx % 18 === 7 ? 3 : 6
        ctx.drawImage(
          plagueSheet,
          c * 64,
          64,
          64,
          64,
          sx - 8,
          GROUND_Y - 42,
          44,
          44
        )
      }
    } else if (isL4 && hellSheet) {
      if (idx % 12 === 1) {
        const c = idx % 24 === 1 ? 0 : 7
        ctx.drawImage(
          hellSheet,
          c * 64,
          64,
          64,
          64,
          sx - 6,
          GROUND_Y - 38,
          40,
          40
        )
      } else if (idx % 12 === 4) {
        const c = idx % 24 === 4 ? 1 : 3
        const sz = c === 1 ? 56 : 44
        ctx.drawImage(
          hellSheet,
          c * 64,
          64,
          64,
          64,
          sx - 10,
          GROUND_Y - sz + 2,
          sz,
          sz
        )
      } else if (idx % 12 === 7 && !underPlat) {
        const c = idx % 24 === 7 ? 5 : 4
        ctx.drawImage(
          hellSheet,
          c * 64,
          64,
          64,
          64,
          sx - 10,
          GROUND_Y - 54,
          56,
          56
        )
      } else if (idx % 12 === 10) {
        const c = idx % 24 === 10 ? 6 : 2
        ctx.drawImage(
          hellSheet,
          c * 64,
          64,
          64,
          64,
          sx - 8,
          GROUND_Y - 46,
          48,
          48
        )
      }
    } else if (isL3 && voidSheet) {
      if (idx % 12 === 1) {
        const c = idx % 24 === 1 ? 0 : 7
        ctx.drawImage(
          voidSheet,
          c * 64,
          64,
          64,
          64,
          sx - 6,
          GROUND_Y - 36,
          38,
          38
        )
      } else if (idx % 12 === 4) {
        const c = idx % 24 === 4 ? 1 : 4
        const sz = c === 1 ? 54 : 38
        ctx.drawImage(
          voidSheet,
          c * 64,
          64,
          64,
          64,
          sx - 10,
          GROUND_Y - sz + 2,
          sz,
          sz
        )
      } else if (idx % 12 === 7 && !underPlat) {
        const c = idx % 24 === 7 ? 2 : 5
        ctx.drawImage(
          voidSheet,
          c * 64,
          64,
          64,
          64,
          sx - 10,
          GROUND_Y - 52,
          54,
          54
        )
      } else if (idx % 12 === 10) {
        const c = idx % 24 === 10 ? 6 : 3
        ctx.drawImage(
          voidSheet,
          c * 64,
          64,
          64,
          64,
          sx - 8,
          GROUND_Y - 46,
          48,
          48
        )
      }
    } else if (!isL2 && !isL3 && !isL4 && jungleSheet) {
      if (idx % 12 === 1) {
        const c = idx % 24 === 1 ? 0 : 7
        ctx.drawImage(
          jungleSheet,
          c * 64,
          64,
          64,
          64,
          sx - 6,
          GROUND_Y - 32,
          36,
          36
        )
      } else if (idx % 12 === 4) {
        const c = idx % 24 === 4 ? 1 : 5
        const sz = c === 1 ? 54 : 36
        ctx.drawImage(
          jungleSheet,
          c * 64,
          64,
          64,
          64,
          sx - 8,
          GROUND_Y - sz + 2,
          sz,
          sz
        )
      } else if (idx % 12 === 7 && !underPlat) {
        // Use alien spire (Col 3) rather than solid-looking stone archway (Col 2) on ground floor
        ctx.drawImage(
          jungleSheet,
          3 * 64,
          64,
          64,
          64,
          sx - 12,
          GROUND_Y - 58,
          60,
          60
        )
      } else if (idx % 12 === 10) {
        const c = idx % 24 === 10 ? 4 : 6
        ctx.drawImage(
          jungleSheet,
          c * 64,
          64,
          64,
          64,
          sx - 10,
          GROUND_Y - 50,
          52,
          52
        )
      }
    } else if (isL2 && chaosPropsSheet) {
      if (idx % 12 === 1) {
        const c = idx % 24 === 1 ? 0 : 6
        ctx.drawImage(
          chaosPropsSheet,
          c * 64,
          0,
          64,
          64,
          sx - 6,
          GROUND_Y - 34,
          38,
          38
        )
      } else if (idx % 12 === 4) {
        const c = idx % 24 === 4 ? 1 : 3
        ctx.drawImage(
          chaosPropsSheet,
          c * 64,
          0,
          64,
          64,
          sx - 10,
          GROUND_Y - 52,
          54,
          54
        )
      } else if (idx % 12 === 7 && !underPlat) {
        const c = idx % 24 === 7 ? 5 : 4
        ctx.drawImage(
          chaosPropsSheet,
          c * 64,
          0,
          64,
          64,
          sx - 12,
          GROUND_Y - 56,
          58,
          58
        )
      } else if (idx % 12 === 10) {
        const c = idx % 24 === 10 ? 2 : 7
        ctx.drawImage(
          chaosPropsSheet,
          c * 64,
          0,
          64,
          64,
          sx - 10,
          GROUND_Y - 46,
          48,
          48
        )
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
    ctx.restore()
  }

  // Platforms: M1..M6 biome-specific elevated decks, ramparts & Moving Hover-Elevators!
  const hzBarSheet = getLoadedSprite('hazardsBarricadesSheet')
  for (const p of state.platforms) {
    const sx = Math.floor(p.x - cam)
    if (sx + p.w < -12 || sx > VIEW_W + 12) continue

    // Moving Industrial Hover-Elevator Platform (hazards_barricades_sheet.png Row 1 Col 6..7)
    if (p.moveX && hzBarSheet) {
      const f = 6 + (Math.floor(state.elapsedTime * 10) % 2)
      ctx.drawImage(hzBarSheet, f * 64, 64, 64, 64, sx, p.y - 6, p.w, 34)
      continue
    }

    if (isL6 && homeworldSheet) {
      ctx.drawImage(
        homeworldSheet,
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
        homeworldSheet,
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
          homeworldSheet,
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
    } else if (isL5 && plagueSheet) {
      ctx.drawImage(
        plagueSheet,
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
        plagueSheet,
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
          plagueSheet,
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
    } else if (isL4 && hellSheet) {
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

    // Standardized 2px bright top-edge highlight so every jump-through ledge reads instantly
    const topHi = isL3
      ? 'rgba(56, 189, 248, 0.85)'
      : isL4
        ? 'rgba(251, 191, 36, 0.78)'
        : isL5
          ? 'rgba(163, 230, 53, 0.65)'
          : 'rgba(241, 245, 249, 0.82)'
    ctx.fillStyle = topHi
    ctx.fillRect(sx + 1, p.y, p.w - 2, 2)
    ctx.fillStyle = 'rgba(9, 9, 11, 0.55)'
    ctx.fillRect(sx + 1, p.y + 2, p.w - 2, 1)
  }

  // 3-Act Environmental Landmark Props (recessed behind gameplay contrast so closed gates read as background architecture)
  if (landmarksSheet) {
    const landmarks: Array<{
      level: GameState['level']
      x: number
      row: number
      col: number
      size: number
    }> = [
      { level: 1, x: 1360, row: 0, col: 0, size: 112 }, // M1 Act 2: Crashed Dropship Hull
      { level: 1, x: 3080, row: 1, col: 2, size: 108 }, // M1 Act 3: Alien Nest Husk
      { level: 2, x: 2420, row: 0, col: 1, size: 116 }, // M2 Act 2/3: Giant Forge Furnace Gate
      { level: 3, x: 1450, row: 1, col: 3, size: 112 }, // M3 Act 2: Shattered Voidship Relay Pillar
      { level: 4, x: 1740, row: 0, col: 3, size: 118 }, // M4 Act 2: Chained Iron Skull-Archway (Armory)
      { level: 5, x: 1780, row: 1, col: 0, size: 116 }, // M5 Act 2: Breached Toxic Chemical Vat
      { level: 6, x: 1720, row: 1, col: 1, size: 106 }, // M6 Act 2: Shattered Fortress Merlon Bastion (Left)
      { level: 6, x: 2180, row: 1, col: 1, size: 106 }, // M6 Act 2: Shattered Fortress Merlon Bastion (Right)
    ]
    ctx.save()
    ctx.globalAlpha = 0.52
    for (const lm of landmarks) {
      if (lm.level !== state.level) continue
      const lx = Math.floor(lm.x - cam - lm.size / 2)
      if (lx + lm.size < -16 || lx > VIEW_W + 16) continue
      ctx.drawImage(
        landmarksSheet,
        lm.col * 96,
        lm.row * 96,
        96,
        96,
        lx,
        GROUND_Y - lm.size + 4,
        lm.size,
        lm.size
      )
    }
    ctx.restore()
  }

  // Mission 3 Visual Airlock Bulkhead at x = 2560 (explains forced Hover Gunship disembark)
  if (isL3) {
    const bx = Math.floor(2560 - cam)
    if (bx > -96 && bx < VIEW_W + 96) {
      if (landmarksSheet) {
        // Dedicated pixel-art Industrial Airlock Bulkhead Gate (Row 0 Col 2)
        const gateSize = 148
        ctx.drawImage(
          landmarksSheet,
          2 * 96,
          0,
          96,
          96,
          bx - 36,
          GROUND_Y - gateSize + 4,
          gateSize,
          gateSize
        )
      } else {
        const bw = 48
        const bh = 132
        ctx.fillStyle = '#0f172a'
        ctx.fillRect(bx - 2, 30, bw + 4, bh + 2)
        ctx.fillStyle = '#334155'
        ctx.fillRect(bx, 30, bw, bh)
        for (let cx = 0; cx < bw; cx += 8) {
          ctx.fillStyle = (cx / 8) % 2 === 0 ? '#eab308' : '#09090b'
          ctx.fillRect(bx + cx, 154, Math.min(8, bw - cx), 8)
        }
      }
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
  const shakeX =
    (c.hitFlash ?? 0) > 0
      ? Math.floor((c.hitFlash ?? 0) * 60) % 2 === 0
        ? 2
        : -2
      : 0
  const vfx = getLoadedSprite('vfxSheet')
  if (vfx) {
    // Row 3 Col 0: intact crate, Col 1: splintered broken crate rubble
    const col = c.broken ? 1 : 0
    ctx.save()
    if ((c.hitFlash ?? 0) > 0) ctx.filter = 'brightness(2.2)'
    ctx.drawImage(
      vfx,
      col * 48,
      3 * 48,
      48,
      48,
      sx - 4 + shakeX,
      c.y - 6,
      28,
      28
    )
    ctx.restore()
    return
  }
  if (c.broken) return
  drawPixelSprite(
    ctx,
    'crate',
    SUPPLY_CRATE,
    CRATE_PALETTE,
    sx + shakeX,
    c.y + 4
  )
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
      thermic: 3,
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
    thermic: { bg: '#ea580c', hi: '#fdba74', letter: 'T' },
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
  if (p.inTankId !== null || p.muzzleFlashTimer <= 0) {
    return
  }
  const hasSpriteFlashes =
    Boolean(getLoadedSprite('playerWeaponsSheet')) ||
    (p.weapon === 'las' && Boolean(getLoadedSprite('playerSheet')))
  const isHeavyWeapon =
    p.weapon === 'rocket' || p.weapon === 'plasma' || p.weapon === 'thermic'
  if (hasSpriteFlashes && !isHeavyWeapon) {
    return
  }

  // Anchor flash to the exact same per-stance/per-aim muzzle pixel as projectile spawns!
  const m = getPlayerMuzzle(p)
  const mx = Math.round(m.muzzleX - cam)
  const my = Math.round(m.muzzleY)

  const outer =
    p.weapon === 'plasma'
      ? '#38bdf8'
      : p.weapon === 'thermic'
        ? '#fb923c'
        : '#f97316'
  const mid =
    p.weapon === 'plasma'
      ? '#bae6fd'
      : p.weapon === 'rocket'
        ? '#fde047'
        : '#facc15'

  ctx.save()
  ctx.translate(mx, my)
  ctx.rotate(m.worldAngle)
  if (p.weapon === 'thermic') {
    // Vivid tapered flame cone bridge connecting the rifle barrel tip to the 5-pellet flame arc!
    ctx.fillStyle = 'rgba(234, 88, 12, 0.85)'
    ctx.fillRect(-1, -4, 14, 8)
    ctx.fillRect(11, -6, 9, 12)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(0, -3, 12, 6)
    ctx.fillRect(10, -4, 6, 8)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, -1, 7, 2)
  } else {
    const scale = isHeavyWeapon && hasSpriteFlashes ? 0.72 : 1
    ctx.scale(scale, scale)
    ctx.fillStyle = outer
    ctx.fillRect(0, -3, 9, 6)
    ctx.fillRect(7, -1, 4, 2)
    ctx.fillStyle = mid
    ctx.fillRect(1, -2, 6, 4)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, -1, 3, 2)
  }
  ctx.restore()
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  pr: ProjectileState,
  cam: number,
  elapsedTime: number,
  level: GameState['level'] = 1
) {
  const sx = Math.floor(pr.x - cam)
  const sy = Math.floor(pr.y)
  const angle = Math.atan2(pr.vy, pr.vx)
  const vfxExtra = getLoadedSprite('vfxExtraSheet')

  if (pr.kind === 'acid' && vfxExtra) {
    const f = Math.floor(elapsedTime * 12 + pr.id) % 2
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    ctx.drawImage(vfxExtra, (2 + f) * 48, 0, 48, 48, -12, -12, 24, 24)
    ctx.restore()
    return
  }
  if (
    pr.kind === 'boss_mortar' &&
    vfxExtra &&
    (level === 4 || level === 5 || level === 6)
  ) {
    const f = Math.floor(elapsedTime * 12 + pr.id) % 2
    const baseCol = level === 5 ? 2 : level === 4 ? 4 : 6
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    ctx.drawImage(vfxExtra, (baseCol + f) * 48, 0, 48, 48, -15, -15, 30, 30)
    ctx.restore()
    return
  }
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
  if (pr.kind === 'ally_tracer') {
    // Distinct thin cool-cyan allied suppressing tracer (never confused with lethal red/green/purple enemy shots!)
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)'
    ctx.fillRect(-7, -2, 14, 3)
    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(-5, -1, 10, 2)
    ctx.fillStyle = '#e0f2fe'
    ctx.fillRect(0, -1, 5, 1)
    ctx.restore()
    return
  }
  if (pr.kind === 'warp_bolt') {
    const vfxExtra = getLoadedSprite('vfxExtraSheet')
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    if (vfxExtra) {
      const f = Math.floor(elapsedTime * 14 + pr.id) % 2
      ctx.drawImage(vfxExtra, f * 48, 0, 48, 48, -14, -14, 28, 28)
    } else {
      ctx.fillStyle = '#c026d3'
      ctx.fillRect(-8, -4, 16, 8)
      ctx.fillStyle = '#38bdf8'
      ctx.fillRect(-6, -2, 12, 4)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(-3, -1, 6, 2)
    }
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
    } else if (pr.kind === 'thermic') {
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
  } else if (pr.kind === 'thermic') {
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
    // Trooper portrait (normal Col 0, hurt Col 1)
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

  const weaponNames: Record<PlayerState['weapon'], string> = {
    las: 'PULSE',
    heavy: 'AUTO',
    thermic: 'THERM',
    rocket: 'RKT',
    plasma: 'PLASMA',
  }
  const ammoText = p.weapon === 'las' ? 'INF' : String(p.ammo)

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
    const weaponCols: Record<PlayerState['weapon'], number> = {
      las: 1,
      heavy: 2,
      thermic: 3,
      rocket: 4,
      plasma: 3,
    }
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
    // Secondary compact indicator showing equipped on-foot weapon while piloting
    ctx.fillStyle = '#94a3b8'
    ctx.fillText('ON-FOOT:', 228, 11)
    ctx.fillStyle = p.weapon === 'plasma' ? '#38bdf8' : '#facc15'
    ctx.fillText(`${weaponNames[p.weapon]} [${ammoText}]`, 228, 25)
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
    // Compact 1-slot Weapon Reserve indicator ([Q] SWAP) when carrying a stashed weapon!
    if (p.reserveWeapon && (p.reserveAmmo ?? 0) > 0) {
      ctx.fillStyle = '#94a3b8'
      ctx.fillText('[Q] RES:', 224, 11)
      ctx.fillStyle = p.reserveWeapon === 'plasma' ? '#38bdf8' : '#fde047'
      ctx.fillText(
        `${weaponNames[p.reserveWeapon]} [${p.reserveAmmo}]`,
        224,
        25
      )
    }
  }

  ctx.fillStyle = '#fde047'
  ctx.textAlign = 'right'
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, VIEW_W - 8, 11)
  if (state.comboMultiplier > 1 && state.comboTimer > 0) {
    ctx.fillStyle = state.comboMultiplier >= 4 ? '#f43f5e' : '#fb923c'
    ctx.fillText(`x${state.comboMultiplier} CHAIN`, VIEW_W - 102, 11)
  }
  const pct = state.maxProgressPct
  ctx.fillStyle = '#94a3b8'
  const stageLabel =
    state.level === 6
      ? 'M6 BASTION'
      : state.level === 5
        ? 'M5 PLAGUE'
        : state.level === 4
          ? 'M4 HELLSCAPE'
          : state.level === 3
            ? 'M3 VOIDSHIP'
            : state.level === 2
              ? 'M2 CITADEL'
              : 'M1 BASILICA'
  ctx.fillText(`${stageLabel}  ${pct}%`, VIEW_W - 8, 25)
  ctx.textAlign = 'left'

  if (
    !state.bossArenaLocked &&
    state.activeAmbushLockX === null &&
    state.status === 'playing'
  ) {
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
    const bossName = getBossName(state.level)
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

function drawBarricade(
  ctx: CanvasRenderingContext2D,
  bar: BarricadeState,
  cam: number
) {
  const sx = Math.floor(bar.x - cam)
  if (sx + bar.w < -24 || sx > VIEW_W + 24) return
  const sheet = getLoadedSprite('hazardsBarricadesSheet')
  if (sheet) {
    let col = 0
    if (bar.kind === 'sandbag') {
      col = bar.destroyed ? 2 : bar.hp <= bar.maxHp * 0.5 ? 1 : 0
    } else if (bar.kind === 'bunker') {
      col = bar.destroyed ? 5 : bar.hp <= bar.maxHp * 0.5 ? 4 : 3
    } else {
      if (bar.destroyed) return
      col = bar.hp <= bar.maxHp * 0.5 ? 7 : 6
    }
    const drawSz = bar.kind === 'bunker' ? 48 : 42
    ctx.save()
    if (bar.hitFlash > 0) ctx.filter = 'brightness(2.5)'
    ctx.drawImage(
      sheet,
      col * 64,
      0,
      64,
      64,
      Math.round(sx + bar.w / 2 - drawSz / 2),
      Math.round(bar.y + bar.h - drawSz + 2),
      drawSz,
      drawSz
    )
    ctx.restore()
    return
  }
  if (bar.destroyed) return
  ctx.fillStyle = bar.kind === 'barrel' ? '#dc2626' : '#57534e'
  ctx.fillRect(sx, bar.y, bar.w, bar.h)
}

function drawHazard(
  ctx: CanvasRenderingContext2D,
  hz: HazardZone,
  cam: number,
  t: number
) {
  if (
    hz.phase === 'idle' &&
    hz.kind !== 'acid_pool' &&
    hz.kind !== 'plasma_deck'
  )
    return
  const sx = Math.floor(hz.x - cam)
  if (sx + hz.w < -24 || sx > VIEW_W + 24) return
  const hzSheet = getLoadedSprite('hazardsBarricadesSheet')
  const vfxExtra = getLoadedSprite('vfxExtraSheet')

  if (hz.kind === 'orbital_strike') {
    if (vfxExtra) {
      const col = hz.phase === 'active' ? 1 : 0
      const pulse =
        hz.phase === 'telegraph' ? 0.55 + Math.sin(t * 24) * 0.35 : 1
      ctx.save()
      ctx.globalAlpha = pulse
      ctx.drawImage(
        vfxExtra,
        col * 48,
        48,
        48,
        48,
        Math.round(sx + hz.w / 2 - 36),
        GROUND_Y - 72,
        72,
        72
      )
      ctx.restore()
    } else {
      ctx.fillStyle =
        hz.phase === 'active'
          ? 'rgba(249, 115, 22, 0.7)'
          : 'rgba(239, 68, 68, 0.35)'
      ctx.fillRect(sx, hz.y, hz.w, hz.h)
    }
    return
  }

  if (hz.kind === 'lava_vent' && hzSheet) {
    const col =
      hz.phase === 'telegraph' ? 0 : Math.floor(t * 10) % 2 === 0 ? 1 : 2
    const drawSz = 56
    ctx.drawImage(
      hzSheet,
      col * 64,
      64,
      64,
      64,
      Math.round(sx + hz.w / 2 - drawSz / 2),
      GROUND_Y - drawSz + 6,
      drawSz,
      drawSz
    )
    return
  }

  if (hz.kind === 'acid_pool' && hzSheet) {
    const col =
      hz.phase === 'idle'
        ? 3
        : hz.phase === 'telegraph'
          ? 4
          : Math.floor(t * 9) % 2 === 0
            ? 4
            : 5
    const tileW = 44
    for (let ox = 0; ox < hz.w; ox += tileW) {
      ctx.drawImage(
        hzSheet,
        col * 64,
        64,
        64,
        64,
        sx + ox,
        GROUND_Y - 38,
        Math.min(tileW, hz.w - ox) + 8,
        44
      )
    }
    return
  }

  // Pixel-art electrified plasma-deck conduit & crackling arc strip (zero flat magenta box!)
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(sx, GROUND_Y - 3, hz.w, 5)
  ctx.fillStyle = '#334155'
  ctx.fillRect(sx, GROUND_Y - 3, hz.w, 1)

  // Riveted plasma emitter nodes every 28px along the deck
  for (let ox = 4; ox < hz.w - 6; ox += 28) {
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(sx + ox, GROUND_Y - 5, 8, 5)
    ctx.fillStyle =
      hz.phase === 'active'
        ? '#f0abfc'
        : hz.phase === 'telegraph'
          ? '#fde047'
          : '#581c87'
    ctx.fillRect(sx + ox + 2, GROUND_Y - 4, 4, 2)
  }

  if (hz.phase === 'idle') return

  if (hz.phase === 'telegraph') {
    const pulse = 0.45 + Math.sin(t * 22) * 0.35
    ctx.fillStyle = `rgba(250, 204, 21, ${pulse.toFixed(2)})`
    for (let ox = 0; ox < hz.w; ox += 14) {
      ctx.fillRect(sx + ox, GROUND_Y - 4, 7, 2)
    }
    // Rising charge sparks above emitter nodes
    const tick = Math.floor(t * 18)
    for (let ox = 6; ox < hz.w - 6; ox += 28) {
      const sparkY = GROUND_Y - 7 - ((tick + ox) % 8)
      ctx.fillStyle = (tick + ox) % 2 === 0 ? '#fde047' : '#e879f9'
      ctx.fillRect(sx + ox, sparkY, 2, 2)
    }
  } else {
    // Active crackling plasma lightning: dual jagged pixel arcs + vertical discharge spikes + sparks!
    const step = 5
    const phase = Math.floor(t * 26)
    ctx.fillStyle = 'rgba(217, 70, 239, 0.32)'
    ctx.fillRect(sx, GROUND_Y - 4, hz.w, 3)

    let prevY1 = GROUND_Y - 7
    let prevY2 = GROUND_Y - 12
    for (let ox = 0; ox < hz.w; ox += step) {
      const segW = Math.min(step, hz.w - ox)
      const y1 = GROUND_Y - 6 - (((ox * 11 + phase * 17) % 5) - 1)
      const y2 = GROUND_Y - 11 - (((ox * 7 + phase * 23) % 7) - 2)

      // Lower magenta-violet plasma strand + vertical connector
      ctx.fillStyle = '#d946ef'
      ctx.fillRect(sx + ox, y1, segW, 2)
      ctx.fillRect(sx + ox, Math.min(y1, prevY1), 1, Math.abs(y1 - prevY1) + 2)

      // Upper high-voltage cyan-white strand + vertical connector
      ctx.fillStyle = '#38bdf8'
      ctx.fillRect(sx + ox, y2, segW, 2)
      ctx.fillRect(sx + ox, Math.min(y2, prevY2), 1, Math.abs(y2 - prevY2) + 2)

      // Bright white hot-spot nodes & occasional upward plasma discharge spikes
      if ((ox + phase * 3) % 15 === 0) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(sx + ox + 1, y2 - 1, 2, 3)
        const spikeH = 6 + ((ox + phase) % 7)
        ctx.fillStyle = '#e879f9'
        ctx.fillRect(sx + ox + 1, y2 - spikeH, 1, spikeH)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(sx + ox + 1, y2 - spikeH, 2, 2)
      }
      prevY1 = y1
      prevY2 = y2
    }
  }
}

function drawForegroundSilhouettes(
  ctx: CanvasRenderingContext2D,
  state: GameState
) {
  const cam = Math.round(state.cameraX)
  const lvl = state.level
  const fgScroll = cam * 1.25
  const progress = Math.max(
    0,
    Math.min(1, cam / Math.max(1, state.levelWidth - VIEW_W))
  )

  ctx.save()
  // M2 Act 1 (x < 950): Low-ceiling industrial pipes framing top edge (y=30..50)
  if (lvl === 2 && cam < 950) {
    ctx.globalAlpha = 0.55
    ctx.fillStyle = '#120d10'
    ctx.fillRect(0, 30, VIEW_W, 10)
    ctx.fillStyle = '#271e22'
    ctx.fillRect(0, 38, VIEW_W, 3)
    const span = 96
    const start = -(fgScroll % span)
    for (let x = start; x < VIEW_W + span; x += span) {
      const ix = Math.floor(x)
      ctx.fillStyle = '#120d10'
      ctx.fillRect(ix, 30, 14, 22)
      ctx.fillStyle = '#3f2e34'
      ctx.fillRect(ix + 2, 30, 2, 20)
    }
  } else {
    // Sparse top-edge passing I-beams / gothic ribs (y=30..44) for depth without blocking gameplay
    ctx.globalAlpha = 0.34
    const span = lvl === 1 && progress > 0.33 && progress < 0.7 ? 180 : 260
    const start = -(fgScroll % span)
    for (let x = start; x < VIEW_W + span; x += span) {
      const ix = Math.floor(x)
      ctx.fillStyle = lvl === 5 ? '#0b140a' : '#09090d'
      ctx.fillRect(ix, 30, 16, 15)
      ctx.fillRect(ix - 3, 30, 22, 4)
    }
  }

  // Bottom-edge foreground parallax silhouettes (y=248..270, safely below GROUND_Y=224!)
  ctx.globalAlpha = 0.42
  const botSpan = 160
  const botStart = -((fgScroll + 60) % botSpan)
  for (let x = botStart; x < VIEW_W + botSpan; x += botSpan) {
    const ix = Math.floor(x)
    ctx.fillStyle = lvl === 4 ? '#140707' : lvl === 5 ? '#0b1208' : '#090a0f'
    ctx.fillRect(ix, VIEW_H - 18, 28, 18)
    ctx.fillRect(ix + 4, VIEW_H - 22, 18, 4)
  }
  ctx.restore()
}

function drawAlly(
  ctx: CanvasRenderingContext2D,
  ally: AllyState,
  cam: number,
  t: number
) {
  if (!ally.alive && ally.deathTimer <= 0) return
  const sx = Math.floor(ally.x - cam)
  if (sx + ally.width < -30 || sx > VIEW_W + 30) return
  const sheet =
    getLoadedSprite('alliesSheet') ?? getLoadedSprite('bastionSheet')
  if (!sheet) return
  const isAlliesSheet = Boolean(getLoadedSprite('alliesSheet'))
  const row =
    ally.kind === 'trooper' ? (isAlliesSheet ? 0 : 2) : isAlliesSheet ? 1 : 3
  let col = 0
  if (ally.kind === 'trooper') {
    if (!ally.alive) col = 7
    else if (ally.hitFlash > 0) col = 6
    else if (ally.fireCooldown > 0.55)
      col = Math.floor(t * 12) % 2 === 0 ? 4 : 5
    else if (Math.abs(ally.vx) > 2) col = Math.floor(ally.animTime * 10) % 4
    else col = 4
  } else if (ally.kind === 'apc') {
    if (!ally.alive) col = 3
    else if (ally.fireCooldown > 0.28) col = 2
    else col = Math.floor(ally.animTime * 6) % 2
  } else {
    if (!ally.alive) col = 7
    else if (ally.fireCooldown > 0.45) col = 6
    else if (Math.abs(ally.vx) > 2) col = 4
    else col = 5
  }

  const drawSz = ally.kind === 'apc' ? 62 : 46
  const anchorX = sx + ally.width / 2
  const anchorY = ally.y + ally.height
  ctx.save()
  if (!ally.alive) ctx.globalAlpha = Math.min(1, ally.deathTimer)
  if (ally.hitFlash > 0) ctx.filter = 'brightness(2.5)'
  ctx.translate(Math.round(anchorX), Math.round(anchorY))
  if (ally.facing === -1) ctx.scale(-1, 1)
  ctx.drawImage(
    sheet,
    col * 64,
    row * 64,
    64,
    64,
    -drawSz / 2,
    -drawSz,
    drawSz,
    drawSz
  )
  ctx.restore()

  if (ally.alive) {
    ctx.fillStyle = '#09090b'
    ctx.fillRect(sx, ally.y - 6, ally.width, 3)
    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(
      sx + 1,
      ally.y - 5,
      Math.max(0, Math.round((ally.width - 2) * (ally.hp / ally.maxHp))),
      1
    )
  }
}

function drawDebugOverlay(ctx: CanvasRenderingContext2D, state: GameState) {
  const cam = Math.round(state.cameraX)
  const drawCross = (x: number, y: number, color: string, size = 3) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(Math.round(x) - size, Math.round(y))
    ctx.lineTo(Math.round(x) + size, Math.round(y))
    ctx.moveTo(Math.round(x), Math.round(y) - size)
    ctx.lineTo(Math.round(x), Math.round(y) + size)
    ctx.stroke()
  }

  ctx.save()
  ctx.lineWidth = 1

  // 1. Ground line & one-way platform collision ledges
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)'
  ctx.beginPath()
  ctx.moveTo(0, GROUND_Y + 0.5)
  ctx.lineTo(VIEW_W, GROUND_Y + 0.5)
  ctx.stroke()
  for (const plat of state.platforms) {
    const px = Math.floor(plat.x - cam)
    if (px + plat.w < 0 || px > VIEW_W) continue
    ctx.strokeStyle = '#facc15'
    ctx.strokeRect(px + 0.5, plat.y + 0.5, plat.w - 1, plat.h - 1)
  }

  // 2. Player hitbox, sprite bounds, bottom-center anchor, muzzle spawn & shell eject
  const p = state.player
  if (p.inTankId === null) {
    const px = Math.floor(p.x - cam)
    const py = Math.floor(p.y)
    const anchorX = px + p.width / 2
    const anchorY = py + p.height
    const drawSize = 46

    // Cyan dashed sprite bounding box
    ctx.setLineDash([2, 2])
    ctx.strokeStyle = '#22d3ee'
    ctx.strokeRect(
      Math.round(anchorX - drawSize / 2) + 0.5,
      Math.round(anchorY - drawSize) + 0.5,
      drawSize,
      drawSize
    )
    ctx.setLineDash([])

    // Lime collision hitbox
    ctx.strokeStyle = '#4ade80'
    ctx.strokeRect(px + 0.5, py + 0.5, p.width - 1, p.height - 1)

    // Magenta bottom-center anchor
    drawCross(anchorX, anchorY, '#e879f9', 3)

    // Exact projectile muzzle spawn point & aim ray (shared with engine.ts!)
    const m = getPlayerMuzzle(p)
    const sh = getPlayerShellEject(p)
    const shoulderX = m.shoulderX - cam
    const shoulderY = m.shoulderY
    const muzzleX = m.muzzleX - cam
    const muzzleY = m.muzzleY

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)'
    ctx.beginPath()
    ctx.moveTo(shoulderX, shoulderY)
    ctx.lineTo(muzzleX + m.dirX * 12, muzzleY + m.dirY * 12)
    ctx.stroke()
    drawCross(muzzleX, muzzleY, '#fde047', 3)
    drawCross(sh.x - cam, sh.y, '#fb923c', 2)

    ctx.fillStyle = 'rgba(9, 9, 11, 0.8)'
    ctx.fillRect(px - 22, py - 22, 92, 10)
    ctx.fillStyle = '#fef08a'
    ctx.font = 'bold 6px monospace'
    ctx.fillText(
      `${p.lowerState}/${p.upperState} ${p.weapon} ${p.aim}`,
      px - 20,
      py - 15
    )
  }

  // 3. Vehicles (hitbox, sprite bounds, anchor, turret & cannon muzzle spawns)
  for (const t of state.tanks) {
    if (t.destroyed) continue
    const tx = Math.floor(t.x - cam)
    const ty = Math.floor(t.y)
    if (tx + t.width < -20 || tx > VIEW_W + 20) continue
    const drawSize =
      t.kind === 'chem_tank'
        ? 74
        : t.kind === 'flame_tank'
          ? 68
          : t.kind === 'walker'
            ? 66
            : t.kind === 'hover'
              ? 62
              : 64
    const anchorX = tx + t.width / 2
    const anchorY = ty + t.height + (t.kind === 'hover' ? 0 : 2)

    ctx.setLineDash([2, 2])
    ctx.strokeStyle = '#22d3ee'
    ctx.strokeRect(
      Math.round(anchorX - drawSize / 2) + 0.5,
      Math.round(anchorY - drawSize) + 0.5,
      drawSize,
      drawSize
    )
    ctx.setLineDash([])
    ctx.strokeStyle = '#4ade80'
    ctx.strokeRect(tx + 0.5, ty + 0.5, t.width - 1, t.height - 1)
    drawCross(anchorX, anchorY, '#e879f9', 3)

    // Primary turret muzzle + main cannon muzzle (shared with engine.ts!)
    const mg = getTankMuzzle(t)
    const can = getTankCannonMuzzle(t)
    drawCross(mg.x - cam, mg.y, '#fde047', 3)
    drawCross(can.x - cam, can.y, '#fb923c', 3)
  }

  // 4. Enemies (hitbox, sprite bounds, anchor, ranged muzzle)
  for (const e of state.enemies) {
    if (!e.alive) continue
    const ex = Math.floor(e.x - cam)
    const ey = Math.floor(e.y)
    if (ex + e.width < -20 || ex > VIEW_W + 20) continue
    const drawSize = e.type === 'brute' ? 56 : e.type === 'skitterer' ? 42 : 44
    const anchorX = ex + e.width / 2
    const anchorY = ey + e.height

    ctx.setLineDash([2, 2])
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)'
    ctx.strokeRect(
      Math.round(anchorX - drawSize / 2) + 0.5,
      Math.round(anchorY - drawSize) + 0.5,
      drawSize,
      drawSize
    )
    ctx.setLineDash([])
    ctx.strokeStyle = e.inCover ? '#a855f7' : '#f87171'
    ctx.strokeRect(ex + 0.5, ey + 0.5, e.width - 1, e.height - 1)
    drawCross(anchorX, anchorY, '#e879f9', 2)
    if (e.type === 'spitter') {
      drawCross(ex + e.width / 2 + e.facing * 15, ey + 7, '#fde047', 2)
    }
  }

  // 5. Boss hitbox, sprite bounds & anchor
  const boss = state.boss
  if (boss.active && !boss.defeated) {
    const bx = Math.floor(boss.x - cam)
    const by = Math.floor(boss.y)
    const drawSize = state.level === 3 ? 104 : 98
    const anchorX = bx + boss.width / 2
    const anchorY = by + boss.height + 2
    ctx.setLineDash([2, 2])
    ctx.strokeStyle = '#22d3ee'
    ctx.strokeRect(
      Math.round(anchorX - drawSize / 2) + 0.5,
      Math.round(anchorY - drawSize) + 0.5,
      drawSize,
      drawSize
    )
    ctx.setLineDash([])
    ctx.strokeStyle = '#ef4444'
    ctx.strokeRect(bx + 2.5, by - 9.5, boss.width - 4, boss.height + 10)
    drawCross(anchorX, anchorY, '#e879f9', 4)
    ctx.fillStyle = '#fca5a5'
    ctx.font = 'bold 6px monospace'
    ctx.fillText(`BOSS:${boss.state} P${boss.phase}`, bx, by - 12)
  }

  // 6. Crates & Projectiles
  for (const c of state.crates) {
    if (c.broken) continue
    const cx = Math.floor(c.x - cam)
    if (cx + c.w < 0 || cx > VIEW_W) continue
    ctx.strokeStyle = '#fbbf24'
    ctx.strokeRect(cx + 0.5, c.y + 0.5, c.w - 1, c.h - 1)
  }
  for (const pr of state.projectiles) {
    const px = Math.floor(pr.x - cam)
    const py = Math.floor(pr.y)
    ctx.strokeStyle = pr.fromPlayer ? '#fde047' : '#f43f5e'
    ctx.strokeRect(
      px - pr.radius + 0.5,
      py - pr.radius + 0.5,
      pr.radius * 2,
      pr.radius * 2
    )
  }

  // Legend pill
  ctx.fillStyle = 'rgba(9, 9, 11, 0.85)'
  ctx.fillRect(4, VIEW_H - 13, 310, 10)
  ctx.font = 'bold 6px monospace'
  ctx.fillStyle = '#4ade80'
  ctx.fillText('GRN:Hitbox', 8, VIEW_H - 6)
  ctx.fillStyle = '#22d3ee'
  ctx.fillText('CYN:Sprite', 56, VIEW_H - 6)
  ctx.fillStyle = '#e879f9'
  ctx.fillText('MAG:Anchor', 104, VIEW_H - 6)
  ctx.fillStyle = '#fde047'
  ctx.fillText('YEL:Muzzle', 156, VIEW_H - 6)
  ctx.fillStyle = '#fb923c'
  ctx.fillText('ORG:Shell/Cannon', 206, VIEW_H - 6)
  ctx.fillStyle = '#94a3b8'
  ctx.fillText('[F3/`]', 280, VIEW_H - 6)

  ctx.restore()
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  characterRenderer: CharacterRenderer = defaultCharacterRenderer,
  debug = false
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

  const cam = Math.round(state.cameraX)
  for (const hz of state.hazards) drawHazard(ctx, hz, cam, state.elapsedTime)
  // M6 Siege Wave 2/3 Portal & Drop-Pod 0.85s warning telegraphs (pulsing reticle before spawn!)
  for (const ps of state.pendingSpawns) {
    const px = Math.floor(ps.x - cam)
    const py = Math.floor(ps.y)
    const prog = 1 - ps.timer / Math.max(0.01, ps.maxTimer)
    const blink = Math.floor(state.elapsedTime * 18) % 2 === 0
    ctx.save()
    ctx.strokeStyle = blink ? '#facc15' : '#e879f9'
    ctx.lineWidth = 1.5
    const r = Math.max(5, Math.round(18 * (1 - prog * 0.45)))
    ctx.strokeRect(px + 14 - r, py - 16 - r, r * 2, r * 2)
    ctx.fillStyle = blink
      ? 'rgba(250, 204, 21, 0.28)'
      : 'rgba(217, 70, 239, 0.28)'
    ctx.fillRect(px + 14 - r, py - 16 - r, r * 2, r * 2)
    ctx.fillStyle = '#fef08a'
    ctx.font = 'bold 7px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('!', px + 14, py - 14)
    ctx.textAlign = 'left'
    ctx.restore()
  }
  for (const bar of state.barricades) drawBarricade(ctx, bar, cam)
  for (const crate of state.crates) drawCrate(ctx, crate, cam)
  for (const ally of state.allies) drawAlly(ctx, ally, cam, state.elapsedTime)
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
    const esx = Math.floor(enemy.x - cam)
    const esy = Math.floor(enemy.y)
    characterRenderer.drawEnemy(
      ctx,
      enemy,
      state.level,
      esx,
      esy,
      state.elapsedTime
    )
    // Fallback frontal shield bar only while shieldedTroopersSheet is still loading
    if (
      enemy.alive &&
      enemy.shielded &&
      !getLoadedSprite('shieldedTroopersSheet')
    ) {
      const shX = enemy.facing === -1 ? esx - 3 : esx + enemy.width
      ctx.fillStyle = '#334155'
      ctx.fillRect(shX, esy + 3, 4, enemy.height - 6)
      ctx.fillStyle = '#38bdf8'
      ctx.fillRect(
        shX + (enemy.facing === -1 ? 0 : 2),
        esy + 5,
        2,
        enemy.height - 10
      )
    }
    // Telegraphed head-height horizontal beam/bolt sightline (M3/M6) — forces crouch-ducking!
    if (enemy.alive && (enemy.duckSweepTimer ?? 0) > 0) {
      const sweepY = Math.floor(enemy.duckSweepY ?? esy + enemy.height - 22)
      const blink = Math.floor(state.elapsedTime * 22) % 2 === 0
      const startX = esx + enemy.width / 2 + enemy.facing * 14
      const endX = enemy.facing === -1 ? 0 : VIEW_W
      ctx.save()
      ctx.strokeStyle = blink
        ? 'rgba(232, 121, 249, 0.85)'
        : 'rgba(56, 189, 248, 0.55)'
      ctx.lineWidth = blink ? 2 : 1
      ctx.beginPath()
      ctx.moveTo(startX, sweepY)
      ctx.lineTo(endX, sweepY)
      ctx.stroke()
      ctx.fillStyle = '#fde047'
      ctx.font = 'bold 6px monospace'
      ctx.fillText('DUCK!', Math.max(8, Math.min(VIEW_W - 28, esx)), sweepY - 5)
      ctx.restore()
    }
  }
  characterRenderer.drawBoss(
    ctx,
    state.boss,
    state.level,
    Math.floor(state.boss.x - cam),
    Math.floor(state.boss.y),
    state.elapsedTime
  )
  // Grounding contact shadow + subtle rim-contrast pop so the player never blends into olive/stone backgrounds
  if (state.player.inTankId === null && !state.transition?.playerHidden) {
    const px = Math.floor(state.player.x - cam)
    const py = Math.floor(state.player.y)
    if (state.player.grounded) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)'
      ctx.fillRect(
        px + 1,
        py + state.player.height - 2,
        state.player.width - 2,
        3
      )
    }
    ctx.save()
    ctx.shadowColor =
      state.level === 5 || state.level === 1 || state.level === 6
        ? 'rgba(254, 243, 199, 0.55)'
        : 'rgba(9, 9, 11, 0.75)'
    ctx.shadowBlur = 2
    characterRenderer.drawPlayer(ctx, state.player, px, py, state.elapsedTime)
    ctx.restore()
  }
  drawMuzzleFlash(ctx, state.player, cam)
  for (const pr of state.projectiles) {
    drawProjectile(ctx, pr, cam, state.elapsedTime, state.level)
  }

  // Crisp 6-frame Metal Slug fireball explosions, bullet bursts, teleport sigils & spore miasma
  const vfx = getLoadedSprite('vfxSheet')
  const vfxExtra = getLoadedSprite('vfxExtraSheet')
  for (const ex of state.explosions) {
    const sx = Math.floor(ex.x - cam)
    const sy = Math.floor(ex.y)
    const prog = Math.min(0.999, ex.age / ex.duration)
    if ((ex.kind === 'teleport' || ex.kind === 'spore') && vfxExtra) {
      const baseCol = ex.kind === 'teleport' ? 4 : 2
      const f = Math.floor(state.elapsedTime * 10) % 2
      const arming = ex.kind === 'spore' && ex.age < 0.45
      ctx.save()
      ctx.globalAlpha = arming
        ? 0.28 + Math.sin(state.elapsedTime * 28) * 0.14
        : ex.kind === 'spore'
          ? Math.max(0.18, (1 - prog) * 0.78)
          : 1 - prog * 0.5
      ctx.drawImage(
        vfxExtra,
        (baseCol + f) * 48,
        48,
        48,
        48,
        Math.round(sx - ex.size / 2),
        Math.round(sy - ex.size / 2),
        ex.size,
        ex.size
      )
      if (arming) {
        ctx.strokeStyle = '#bef264'
        ctx.lineWidth = 1
        ctx.strokeRect(
          Math.round(sx - ex.size * 0.3),
          Math.round(sy - ex.size * 0.3),
          Math.round(ex.size * 0.6),
          Math.round(ex.size * 0.6)
        )
      }
      ctx.restore()
      continue
    }
    if (!vfx) continue
    const col =
      ex.kind === 'fireball'
        ? Math.floor(prog * 6)
        : ex.kind === 'spark'
          ? 6
          : 7
    const isHitBurst = ex.kind === 'spark' || ex.kind === 'ichor'
    if (isHitBurst) {
      ctx.save()
      ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.7)
    }
    ctx.drawImage(
      vfx,
      col * 48,
      2 * 48,
      48,
      48,
      Math.round(sx - ex.size / 2),
      Math.round(sy - ex.size / 2),
      ex.size,
      ex.size
    )
    if (isHitBurst) {
      ctx.restore()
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
    const textW = ctx.measureText(ft.text).width
    const drawX = Math.max(
      6,
      Math.min(VIEW_W - Math.ceil(textW) - 6, Math.floor(ft.x - cam))
    )
    const maxCalloutY = state.boss.active && !state.boss.defeated ? 228 : 254
    const drawY = Math.min(maxCalloutY, Math.max(36, Math.floor(ft.y)))
    ctx.globalAlpha = Math.min(1, ft.life * 1.4)
    ctx.fillStyle = '#09090b'
    ctx.fillText(ft.text, drawX + 1, drawY + 1)
    ctx.fillStyle = ft.color
    ctx.fillText(ft.text, drawX, drawY)
  }
  ctx.globalAlpha = 1

  drawForegroundSilhouettes(ctx, state)

  if (debug) {
    drawDebugOverlay(ctx, state)
  }

  ctx.restore()
  if (state.transition) {
    drawTransitionSetPieces(ctx, state)
  }
  drawHud(ctx, state)
  if (state.transition) {
    drawTransitionOverlay(ctx, state)
  }
}

function drawTransitionSetPieces(
  ctx: CanvasRenderingContext2D,
  state: GameState
) {
  const tr = state.transition
  if (!tr) return
  const cam = Math.round(state.cameraX)
  const t = state.elapsedTime

  const trSheet = getLoadedSprite('transitionSetpiecesSheet')

  // 1. M1 Outro: Heavy iron Citadel Gate sliding open at lockX + 440
  if (state.level === 1 && tr.gateOpen !== undefined) {
    const gx = Math.floor(state.bossArenaLockX + 412 - cam)
    if (trSheet) {
      const gateCol = tr.gateOpen > 0.35 ? 3 : 2
      ctx.drawImage(
        trSheet,
        gateCol * 96,
        0,
        96,
        96,
        gx,
        GROUND_Y - 104,
        108,
        108
      )
    } else {
      const openPx = Math.round(tr.gateOpen * 54)
      ctx.save()
      ctx.fillStyle = '#09090b'
      ctx.fillRect(gx + 20, GROUND_Y - 76, 48, 76)
      ctx.fillStyle = '#3f3f46'
      ctx.fillRect(gx + 14, GROUND_Y - 82, 8, 82)
      ctx.fillRect(gx + 14, GROUND_Y - 84, 56, 10)
      const doorH = Math.max(4, 72 - openPx)
      ctx.fillStyle = '#27272a'
      ctx.fillRect(gx + 22, GROUND_Y - 74, 44, doorH)
      ctx.restore()
    }
  }

  // 2. M2 Outro / M3 Intro: Pulsing purple/cyan tractor-beam column (w = 44px)
  if (tr.beamX !== undefined && (tr.beamAlpha ?? 0) > 0.02) {
    const bx = Math.floor(tr.beamX - cam)
    const a = tr.beamAlpha ?? 0.8
    ctx.save()
    ctx.fillStyle = `rgba(192, 38, 211, ${(a * 0.28).toFixed(3)})`
    ctx.fillRect(bx - 22, 30, 44, GROUND_Y - 30)
    ctx.fillStyle = `rgba(56, 189, 248, ${(a * 0.34).toFixed(3)})`
    ctx.fillRect(bx - 12, 30, 24, GROUND_Y - 30)
    // Animated upward energy rings inside beam
    for (let i = 0; i < 5; i++) {
      const ry = GROUND_Y - (((t * 110 + i * 38) % (GROUND_Y - 36)) + 6)
      ctx.fillStyle = `rgba(240, 171, 252, ${(a * 0.7).toFixed(3)})`
      ctx.fillRect(bx - 18, Math.floor(ry), 36, 2)
    }
    ctx.restore()
  }

  // 3. M4 Outro / M5 Intro: Crackling crimson-violet Dimensional Portal
  if (tr.portalX !== undefined && (tr.portalScale ?? 0) > 0.04) {
    const px = Math.floor(tr.portalX - cam)
    const py = Math.floor(tr.portalY ?? GROUND_Y - 34)
    const sc = tr.portalScale ?? 1
    const rx = Math.max(4, Math.round(18 * sc))
    const ry = Math.max(6, Math.round(30 * sc))
    ctx.save()
    ctx.fillStyle = '#581c87'
    ctx.fillRect(px - rx, py - ry, rx * 2, ry * 2)
    ctx.fillStyle = '#e11d48'
    ctx.fillRect(px - rx + 3, py - ry + 4, (rx - 3) * 2, (ry - 4) * 2)
    ctx.fillStyle = '#f0abfc'
    ctx.fillRect(
      px - Math.max(2, rx - 7),
      py - Math.max(4, ry - 9),
      Math.max(4, (rx - 7) * 2),
      Math.max(8, (ry - 9) * 2)
    )
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(
      px - 2,
      py - Math.max(3, ry - 14),
      4,
      Math.max(6, (ry - 14) * 2)
    )
    ctx.restore()
  }

  // 4. M5 Outro / M6 Intro & Outro: Friendly Armored VTOL Troop Dropship!
  if (tr.dropshipX !== undefined && tr.dropshipY !== undefined) {
    const dx = Math.floor(tr.dropshipX - cam)
    const dy = Math.floor(tr.dropshipY)
    const thrust = tr.dropshipThrust ?? 1
    if (trSheet) {
      // Col 0: Hover / Open Ramp | Col 1: Full Forward Afterburner Burn
      const col =
        thrust > 1.1 || (state.level === 6 && state.status === 'missionOutro')
          ? 1
          : 0
      const sz = 108
      ctx.drawImage(
        trSheet,
        col * 96,
        0,
        96,
        96,
        Math.round(dx - sz / 2),
        Math.round(dy - sz / 2),
        sz,
        sz
      )
    } else {
      const flick = Math.floor(t * 32) % 2
      ctx.save()
      const flameH = Math.round((12 + flick * 5) * thrust)
      ctx.fillStyle = '#f97316'
      ctx.fillRect(dx - 24, dy + 14, 10, flameH)
      ctx.fillRect(dx + 14, dy + 14, 10, flameH)
      ctx.fillStyle = '#4b5563'
      ctx.fillRect(dx - 36, dy - 14, 72, 26)
      ctx.fillStyle = '#38bdf8'
      ctx.fillRect(dx + 16, dy - 8, 16, 8)
      ctx.restore()
    }
  }
}

function drawTransitionOverlay(
  ctx: CanvasRenderingContext2D,
  state: GameState
) {
  const tr = state.transition
  if (!tr) return

  // Cinematic 14px letterbox bars
  if (tr.letterbox > 0) {
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, VIEW_W, tr.letterbox)
    ctx.fillRect(0, VIEW_H - tr.letterbox, VIEW_W, tr.letterbox)
  }

  // Subtle [SPACE / ENTER] SKIP prompt in bottom-right
  ctx.save()
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)'
  ctx.font = 'bold 7px monospace'
  ctx.textAlign = 'right'
  ctx.fillText('[SPACE / ENTER] SKIP', VIEW_W - 8, VIEW_H - 4)
  ctx.textAlign = 'left'
  ctx.restore()

  // Fade to black (or M3 crash blinding white-orange washout)
  if (tr.fadeAlpha > 0.01) {
    ctx.save()
    ctx.globalAlpha = Math.min(1, tr.fadeAlpha)
    ctx.fillStyle = tr.fadeColor
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
    ctx.restore()
  }
}
