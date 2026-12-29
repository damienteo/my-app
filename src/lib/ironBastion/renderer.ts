import { getLoadedSprite, type SpriteAssetKey } from './spriteAssets'
import {
  BOSS_ENRAGED_PALETTE,
  BOSS_TYRANT_1,
  BOSS_TYRANT_2,
  BRUTE_1,
  BRUTE_2,
  BRUTE_3,
  BRUTE_4,
  COMRADE_FREED,
  COMRADE_TIED,
  CRATE_PALETTE,
  drawPixelSprite,
  SKITTERER_1,
  SKITTERER_2,
  SKITTERER_3,
  SKITTERER_4,
  SPITTER_1,
  SPITTER_2,
  SPORE_POD_1,
  SUPPLY_CRATE,
  SWARM_PALETTE,
  TANK_PALETTE,
  TANKETTE_1,
  TANKETTE_2,
  TROOPER_AIM_DOWN_DIAG,
  TROOPER_AIM_UP,
  TROOPER_AIM_UP_DIAG,
  TROOPER_CROUCH_1,
  TROOPER_CROUCH_2,
  TROOPER_IDLE_1,
  TROOPER_IDLE_2,
  TROOPER_JUMP,
  TROOPER_PALETTE,
  TROOPER_RUN_1,
  TROOPER_RUN_2,
  TROOPER_RUN_3,
  TROOPER_RUN_4,
  type Palette,
} from './sprites'
import {
  GROUND_Y,
  VIEW_H,
  VIEW_W,
  type BossState,
  type ComradeState,
  type CrateState,
  type EnemyState,
  type GameState,
  type PickupState,
  type PlayerState,
  type ProjectileState,
  type TankState,
} from './types'

const COMRADE_PALETTE: Palette = {
  ...TROOPER_PALETTE,
  y: '#92400e',
  Y: '#d97706',
}

/**
 * Draws a high-detail transparent WebP sprite anchored at its bottom-center
 * `(anchorX, anchorY)` with optional horizontal flip, rotation, squash/stretch,
 * and hit-flash brightness pulse. Returns `false` if the asset hasn't loaded yet.
 */
function drawRichSprite(
  ctx: CanvasRenderingContext2D,
  key: SpriteAssetKey,
  anchorX: number,
  anchorY: number,
  targetH: number,
  options?: {
    flipX?: boolean
    rotation?: number
    scaleX?: number
    scaleY?: number
    flash?: boolean
    enraged?: boolean
  }
): boolean {
  const img = getLoadedSprite(key)
  if (!img) return false

  const aspect = img.naturalWidth / img.naturalHeight
  const drawH = targetH
  const drawW = drawH * aspect

  ctx.save()
  ctx.translate(anchorX, anchorY)
  if (options?.rotation) ctx.rotate(options.rotation)
  const sx = (options?.scaleX ?? 1) * (options?.flipX ? -1 : 1)
  const sy = options?.scaleY ?? 1
  ctx.scale(sx, sy)

  if (options?.flash) {
    ctx.filter = 'brightness(3.2) contrast(1.2)'
  } else if (options?.enraged) {
    ctx.filter = 'hue-rotate(-35deg) saturate(1.8) brightness(1.15)'
  }

  ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH)
  ctx.restore()
  return true
}

function getTrooperPalette(weapon: PlayerState['weapon']): Palette {
  if (weapon === 'heavy') return { ...TROOPER_PALETTE, W: '#ca8a04' }
  if (weapon === 'melta') return { ...TROOPER_PALETTE, W: '#ea580c' }
  if (weapon === 'rocket') return { ...TROOPER_PALETTE, W: '#b91c1c' }
  return TROOPER_PALETTE
}

function drawStormSkyAndRuins(ctx: CanvasRenderingContext2D, state: GameState) {
  const t = state.elapsedTime
  const cam = state.cameraX

  // If the painted 16-bit gothic siege backdrop has loaded, tile it seamlessly
  // with alternating mirrored panels for smooth parallax scrolling.
  const bg = getLoadedSprite('backdrop')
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
    // Subtle readability wash so foreground characters & projectiles pop sharply
    ctx.fillStyle = 'rgba(12, 10, 14, 0.22)'
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y)

    // Drifting glowing embers on top of painted backdrop
    for (let i = 0; i < 22; i++) {
      const ex =
        (((i * 73 + t * (16 + (i % 4) * 5) - cam * 0.25) % VIEW_W) + VIEW_W) %
        VIEW_W
      const ey =
        (((i * 41 - t * (12 + (i % 3) * 4)) % (GROUND_Y - 18)) +
          (GROUND_Y - 18)) %
        (GROUND_Y - 18)
      ctx.fillStyle = i % 2 === 0 ? '#fdba74' : '#f97316'
      ctx.fillRect(Math.floor(ex), Math.floor(ey), i % 3 === 0 ? 2 : 1, 1)
    }
    return
  }

  // Fallback procedural gothic siege sky while backdrop preloads
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
  sky.addColorStop(0, '#18222e')
  sky.addColorStop(0.32, '#2d3a47')
  sky.addColorStop(0.62, '#4d3a3c')
  sky.addColorStop(0.86, '#7c3a2d')
  sky.addColorStop(1, '#a94b2b')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y)

  // Painterly layered storm clouds with warm amber undersides
  const cloudOffset = -(cam * 0.05 + t * 2.5) % 180
  for (let x = cloudOffset - 180; x < VIEW_W + 180; x += 180) {
    const cx = Math.floor(x)
    ctx.fillStyle = '#253240'
    ctx.fillRect(cx + 10, 26, 96, 16)
    ctx.fillRect(cx + 28, 18, 62, 12)
    ctx.fillRect(cx + 112, 34, 58, 12)
    // Amber rim-light on underside of clouds
    ctx.fillStyle = '#8b684f'
    ctx.fillRect(cx + 14, 40, 88, 3)
    ctx.fillRect(cx + 116, 44, 50, 2)
  }

  // Sweeping searchlights in the misty distance
  ctx.save()
  ctx.globalAlpha = 0.08
  ctx.fillStyle = '#fef3c7'
  for (let i = 0; i < 3; i++) {
    const baseX =
      ((((i * 185 - cam * 0.08) % (VIEW_W + 160)) + VIEW_W + 160) %
        (VIEW_W + 160)) -
      80
    const sway = Math.sin(t * 0.5 + i * 2.1) * 44
    ctx.beginPath()
    ctx.moveTo(baseX - 6, GROUND_Y)
    ctx.lineTo(baseX + sway - 26, 0)
    ctx.lineTo(baseX + sway + 26, 0)
    ctx.lineTo(baseX + 6, GROUND_Y)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // 2. Far misty gothic skyline + iconic tilted ruined bell-tower
  const farOffset = -(cam * 0.14) % 240
  for (let x = farOffset - 240; x < VIEW_W + 240; x += 240) {
    const bx = Math.floor(x)

    // Distant gothic cathedral silhouette
    ctx.fillStyle = '#27313d'
    ctx.fillRect(bx + 12, 82, 68, GROUND_Y - 82)
    ctx.fillStyle = '#33404f'
    ctx.fillRect(bx + 16, 86, 60, 4)
    // Pointed spires
    ctx.fillStyle = '#27313d'
    ctx.beginPath()
    ctx.moveTo(bx + 20, 82)
    ctx.lineTo(bx + 32, 38)
    ctx.lineTo(bx + 44, 82)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(bx + 48, 82)
    ctx.lineTo(bx + 60, 50)
    ctx.lineTo(bx + 72, 82)
    ctx.fill()
    // Arched lancet window cutouts
    ctx.fillStyle = '#5c3b34'
    ctx.fillRect(bx + 28, 102, 8, 18)
    ctx.fillRect(bx + 52, 102, 8, 18)
    ctx.fillStyle = '#a14d2e'
    ctx.fillRect(bx + 30, 106, 4, 12)

    // Tilted ruined watchtower in the fog
    ctx.save()
    ctx.translate(bx + 178, 138)
    ctx.rotate(0.18)
    ctx.fillStyle = '#2f3d4b'
    ctx.fillRect(-20, -64, 40, 120)
    ctx.fillStyle = '#3e4f61'
    ctx.fillRect(-22, -68, 44, 8)
    ctx.fillRect(-16, -54, 10, 18)
    ctx.fillRect(6, -54, 10, 18)
    ctx.fillStyle = '#1e2731'
    ctx.fillRect(-12, -48, 8, 14)
    ctx.restore()
  }

  // Atmospheric battle-haze band separating far skyline from mid ruins
  const haze = ctx.createLinearGradient(0, 125, 0, GROUND_Y)
  haze.addColorStop(0, 'rgba(56, 70, 82, 0)')
  haze.addColorStop(0.65, 'rgba(92, 62, 54, 0.34)')
  haze.addColorStop(1, 'rgba(130, 65, 42, 0.45)')
  ctx.fillStyle = haze
  ctx.fillRect(0, 125, VIEW_W, GROUND_Y - 125)

  // 3. Mid-ground weathered gothic viaduct arches with brickwork, cracks & vines
  const midOffset = -(cam * 0.36) % 144
  for (let x = midOffset - 144; x < VIEW_W + 144; x += 144) {
    const mx = Math.floor(x)

    // Left & right weathered stone pillars
    ctx.fillStyle = '#2c2627'
    ctx.fillRect(mx, 132, 28, GROUND_Y - 132)
    ctx.fillRect(mx + 96, 126, 32, GROUND_Y - 126)
    // Arch bridge lintel
    ctx.fillRect(mx + 24, 134, 76, 20)
    // Arch inner curved corners (stepped pixel arch!)
    ctx.fillRect(mx + 28, 154, 10, 8)
    ctx.fillRect(mx + 28, 162, 5, 8)
    ctx.fillRect(mx + 86, 154, 10, 8)
    ctx.fillRect(mx + 91, 162, 5, 8)

    // Stone masonry highlights & brick mortar
    ctx.fillStyle = '#473e3c'
    ctx.fillRect(mx + 2, 132, 24, 4)
    ctx.fillRect(mx + 98, 126, 28, 4)
    ctx.fillRect(mx + 28, 134, 68, 3)
    ctx.fillStyle = '#3b3332'
    for (let by = 144; by < GROUND_Y - 4; by += 12) {
      ctx.fillRect(mx + 3, by, 20, 2)
      ctx.fillRect(mx + 100, by - 4, 22, 2)
    }

    // Hanging olive moss / vines on arch lip
    ctx.fillStyle = '#365314'
    ctx.fillRect(mx + 42, 152, 6, 8)
    ctx.fillRect(mx + 44, 160, 3, 6)
    ctx.fillRect(mx + 74, 152, 5, 11)
    ctx.fillStyle = '#4d7c0f'
    ctx.fillRect(mx + 43, 153, 3, 4)

    // Tattered crimson banner hanging from pillar
    ctx.fillStyle = '#7f1d1d'
    ctx.fillRect(mx + 8, 148, 10, 26)
    ctx.fillStyle = '#991b1b'
    ctx.fillRect(mx + 10, 150, 6, 20)
    ctx.fillStyle = '#ca8a04'
    ctx.fillRect(mx + 11, 154, 4, 4)

    // Distant burning rubble fire + rising smoke
    const flicker = 2 + Math.floor(Math.sin(t * 12 + mx) * 2)
    ctx.fillStyle = '#ea580c'
    ctx.fillRect(mx + 56, GROUND_Y - 9 - flicker, 10, 9 + flicker)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(mx + 58, GROUND_Y - 6 - flicker, 6, 6 + flicker)
    // Smoke puff drifting up
    const smokeY = GROUND_Y - 18 - ((t * 14 + mx) % 36)
    ctx.fillStyle = 'rgba(71, 67, 68, 0.45)'
    ctx.fillRect(mx + 57, Math.floor(smokeY), 8, 6)
  }

  // Drifting glowing embers
  for (let i = 0; i < 20; i++) {
    const ex =
      (((i * 73 + t * (16 + (i % 4) * 5) - cam * 0.25) % VIEW_W) + VIEW_W) %
      VIEW_W
    const ey =
      (((i * 41 - t * (12 + (i % 3) * 4)) % (GROUND_Y - 18)) +
        (GROUND_Y - 18)) %
      (GROUND_Y - 18)
    ctx.fillStyle = i % 2 === 0 ? '#fdba74' : '#f97316'
    ctx.fillRect(Math.floor(ex), Math.floor(ey), i % 3 === 0 ? 2 : 1, 1)
  }
}

function drawWorldTerrain(ctx: CanvasRenderingContext2D, state: GameState) {
  const cam = state.cameraX

  // Foreground bent rusted iron streetlamps (classic Metal Slug ruin detail)
  const lampStart = Math.floor(cam / 190) * 190
  for (let wx = lampStart; wx < cam + VIEW_W + 190; wx += 190) {
    const sx = Math.floor(wx - cam) + 32
    ctx.fillStyle = '#1f2937'
    ctx.fillRect(sx, GROUND_Y - 72, 4, 72)
    ctx.fillStyle = '#4b5563'
    ctx.fillRect(sx + 1, GROUND_Y - 70, 2, 68)
    // Base pedestal
    ctx.fillStyle = '#374151'
    ctx.fillRect(sx - 3, GROUND_Y - 14, 10, 14)
    ctx.fillStyle = '#6b7280'
    ctx.fillRect(sx - 2, GROUND_Y - 14, 8, 2)
    // Bent broken top arm
    ctx.fillStyle = '#374151'
    ctx.fillRect(sx + 2, GROUND_Y - 78, 5, 7)
    ctx.fillRect(sx + 6, GROUND_Y - 82, 8, 4)
    ctx.fillStyle = '#6b7280'
    ctx.fillRect(sx + 12, GROUND_Y - 84, 5, 3)
  }

  // Textured muddy trench + cracked stone curb ground
  ctx.fillStyle = '#302622'
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y)
  ctx.fillStyle = '#574a42'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 6)
  ctx.fillStyle = '#78685c'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 2)
  ctx.fillStyle = '#1d1614'
  ctx.fillRect(0, GROUND_Y + 18, VIEW_W, VIEW_H - GROUND_Y - 18)

  const startTile = Math.floor(cam / 32) * 32
  for (let wx = startTile; wx < cam + VIEW_W + 32; wx += 32) {
    const sx = Math.floor(wx - cam)
    // Cracked stone curb joints & wood duckboards
    ctx.fillStyle = '#29211d'
    ctx.fillRect(sx, GROUND_Y, 1, 7)
    ctx.fillRect(sx + 16, GROUND_Y + 2, 1, 5)
    ctx.fillStyle = '#463830'
    ctx.fillRect(sx + 3, GROUND_Y + 8, 12, 4)
    ctx.fillRect(sx + 19, GROUND_Y + 10, 10, 4)
    ctx.fillStyle = '#251d1a'
    ctx.fillRect(sx + 6, GROUND_Y + 20, 14, 5)

    // Sandbag emplacements & coiled barbed wire along ground line
    const idx = Math.abs(Math.floor(wx / 32))
    if (idx % 5 === 0) {
      // Shaded stitched sandbag stack
      ctx.fillStyle = '#57534e'
      ctx.fillRect(sx + 2, GROUND_Y - 6, 13, 6)
      ctx.fillRect(sx + 14, GROUND_Y - 6, 12, 6)
      ctx.fillRect(sx + 7, GROUND_Y - 11, 13, 5)
      ctx.fillStyle = '#a8a29e'
      ctx.fillRect(sx + 3, GROUND_Y - 6, 11, 2)
      ctx.fillRect(sx + 15, GROUND_Y - 6, 10, 2)
      ctx.fillRect(sx + 8, GROUND_Y - 11, 11, 2)
      ctx.fillStyle = '#292524'
      ctx.fillRect(sx + 14, GROUND_Y - 6, 1, 6)
    } else if (idx % 5 === 2) {
      // Barbed wire X-frame
      ctx.strokeStyle = '#6b7280'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(sx + 6, GROUND_Y)
      ctx.lineTo(sx + 18, GROUND_Y - 12)
      ctx.moveTo(sx + 18, GROUND_Y)
      ctx.lineTo(sx + 6, GROUND_Y - 12)
      ctx.stroke()
      ctx.strokeStyle = '#9ca3af'
      ctx.beginPath()
      ctx.arc(sx + 12, GROUND_Y - 6, 4, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  // Ruined gothic stone bridge platforms with cracked bricks & moss
  for (const p of state.platforms) {
    const sx = Math.floor(p.x - cam)
    if (sx + p.w < -12 || sx > VIEW_W + 12) continue

    // Dark outline
    ctx.fillStyle = '#141110'
    ctx.fillRect(sx - 1, p.y - 1, p.w + 2, p.h + 4)

    // Main weathered stone slab
    ctx.fillStyle = '#4b4540'
    ctx.fillRect(sx, p.y, p.w, p.h + 2)
    // Top beveled highlight
    ctx.fillStyle = '#8b8178'
    ctx.fillRect(sx, p.y, p.w, 3)
    ctx.fillStyle = '#696059'
    ctx.fillRect(sx, p.y + 3, p.w, 2)
    // Bottom shadow lip
    ctx.fillStyle = '#292524'
    ctx.fillRect(sx, p.y + p.h - 1, p.w, 3)

    // Individual stone blocks & cracks
    for (let bx = sx + 12; bx < sx + p.w - 4; bx += 14) {
      ctx.fillStyle = '#292524'
      ctx.fillRect(bx, p.y, 1, p.h)
      ctx.fillStyle = '#a8a29e'
      ctx.fillRect(bx + 1, p.y + 1, 4, 1)
    }

    // Hanging moss tufts & steel I-beam brackets underneath
    ctx.fillStyle = '#3f6212'
    ctx.fillRect(sx + 16, p.y + p.h, 6, 4)
    ctx.fillRect(sx + p.w - 24, p.y + p.h, 8, 5)
    ctx.fillStyle = '#292524'
    ctx.fillRect(sx + 5, p.y + p.h + 2, 7, 11)
    ctx.fillRect(sx + p.w - 12, p.y + p.h + 2, 7, 11)
    ctx.fillStyle = '#57534e'
    ctx.fillRect(sx + 6, p.y + p.h + 2, 2, 9)
    ctx.fillRect(sx + p.w - 11, p.y + p.h + 2, 2, 9)
  }

  // Checkpoint gothic iron standard
  const cpx = Math.floor(state.checkpointX - cam)
  if (cpx > -30 && cpx < VIEW_W + 30) {
    ctx.fillStyle = '#1f2937'
    ctx.fillRect(cpx - 1, GROUND_Y - 50, 5, 50)
    ctx.fillStyle = '#9ca3af'
    ctx.fillRect(cpx, GROUND_Y - 49, 3, 49)
    // Iron finial eagle/crossbar
    ctx.fillStyle = '#eab308'
    ctx.fillRect(cpx - 4, GROUND_Y - 52, 11, 3)
    // Pennant cloth
    ctx.fillStyle = state.checkpointReached ? '#16a34a' : '#991b1b'
    ctx.fillRect(cpx + 3, GROUND_Y - 46, 22, 16)
    ctx.fillStyle = state.checkpointReached ? '#4ade80' : '#dc2626'
    ctx.fillRect(cpx + 5, GROUND_Y - 44, 18, 12)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(cpx + 11, GROUND_Y - 40, 6, 5)
  }
}

function drawCrate(ctx: CanvasRenderingContext2D, c: CrateState, cam: number) {
  if (c.broken) return
  const sx = Math.floor(c.x - cam)
  if (sx + c.w < -10 || sx > VIEW_W + 10) return
  drawPixelSprite(ctx, 'crate', SUPPLY_CRATE, CRATE_PALETTE, sx, c.y + 4)
}

function drawComrade(
  ctx: CanvasRenderingContext2D,
  c: ComradeState,
  cam: number,
  t: number
) {
  if (c.gone) return
  const sx = Math.floor(c.x - cam)
  if (sx < -24 || sx > VIEW_W + 24) return

  const hop = c.freed && c.saluteTimer <= 0 ? Math.abs(Math.sin(t * 14)) * 3 : 0
  const drawn = drawRichSprite(ctx, 'comrade', sx + 8, c.y + 24 - hop, 32, {
    flipX: c.freed && c.saluteTimer <= 0,
    scaleY: !c.freed ? 0.94 + Math.sin(t * 4) * 0.03 : 1,
  })

  if (!drawn) {
    if (!c.freed) {
      drawPixelSprite(
        ctx,
        'comrade_tied',
        COMRADE_TIED,
        COMRADE_PALETTE,
        sx,
        c.y + 8
      )
    } else {
      drawPixelSprite(
        ctx,
        'comrade_freed',
        COMRADE_FREED,
        COMRADE_PALETTE,
        sx,
        c.y + 8,
        { flipX: c.saluteTimer <= 0 }
      )
    }
  } else if (!c.freed) {
    ctx.fillStyle = '#b45309'
    ctx.fillRect(sx + 3, c.y + 11, 10, 2)
    ctx.fillRect(sx + 3, c.y + 15, 10, 2)
  }

  if (!c.freed && Math.floor(t * 3) % 2 === 0) {
    ctx.fillStyle = '#09090b'
    ctx.font = 'bold 7px monospace'
    ctx.fillText('HELP!', sx - 3, c.y - 6)
    ctx.fillStyle = '#fde047'
    ctx.fillText('HELP!', sx - 4, c.y - 7)
  }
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

  const badge: Record<
    PickupState['type'],
    { bg: string; hi: string; letter: string }
  > = {
    heavy: { bg: '#ca8a04', hi: '#fde047', letter: 'H' },
    melta: { bg: '#ea580c', hi: '#fdba74', letter: 'M' },
    rocket: { bg: '#dc2626', hi: '#fca5a5', letter: 'R' },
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

function drawTank(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  cam: number,
  player: PlayerState,
  t: number
) {
  if (tank.destroyed) return
  const sx = Math.floor(tank.x - cam)
  if (sx + tank.width < -24 || sx > VIEW_W + 24) return
  const sy = Math.floor(tank.y)
  const f = tank.facing
  const flash = tank.hitFlash > 0
  const bounce =
    Math.abs(tank.vx) > 2 ? Math.sin(tank.treadPhase * 1.6) * 1.5 : 0
  const recoilPitch = tank.recoil * 0.018 * -f
  const recoilShift = Math.round(tank.recoil) * -f

  const drawnTank = drawRichSprite(
    ctx,
    'tankette',
    sx + tank.width / 2 + recoilShift * 0.5,
    sy + tank.height + bounce,
    46,
    {
      flipX: f === -1,
      rotation: recoilPitch,
      flash,
    }
  )

  if (!drawnTank) {
    const treadFrame = Math.floor(tank.treadPhase) % 2 === 0
    drawPixelSprite(
      ctx,
      treadFrame ? 'tankette_1' : 'tankette_2',
      treadFrame ? TANKETTE_1 : TANKETTE_2,
      TANK_PALETTE,
      sx - 2,
      sy + 11 + bounce,
      { flipX: f === -1, flash, scale: 1.5 }
    )
    ctx.fillStyle = '#120d14'
    const bx =
      f === 1 ? sx + tank.width - 8 + recoilShift : sx - 10 + recoilShift
    ctx.fillRect(bx - 1, sy + 16 + bounce, 18, 7)
    ctx.fillStyle = '#64748b'
    ctx.fillRect(bx, sy + 17 + bounce, 16, 5)
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(bx + 1, sy + 17 + bounce, 14, 2)
  }

  // Smoothly rotating top swivel stubber barrel
  const turretAngle =
    f === 1 ? tank.turretElevation : Math.PI - tank.turretElevation
  ctx.save()
  ctx.translate(sx + 26, sy + 4 + bounce)
  ctx.rotate(turretAngle)
  ctx.fillStyle = '#120d14'
  ctx.fillRect(4, -2.5, 14, 5)
  ctx.fillStyle = '#cbd5e1'
  ctx.fillRect(5, -1.5, 12, 3)
  ctx.restore()

  // Prompt when unoccupied and player is nearby
  if (
    !tank.occupied &&
    player.inTankId === null &&
    Math.abs(tank.x + tank.width / 2 - (player.x + player.width / 2)) < 68
  ) {
    const pulse = Math.floor(t * 4) % 2 === 0
    ctx.fillStyle = '#09090b'
    ctx.font = 'bold 8px monospace'
    ctx.fillText('[E] BOARD', sx + 7, sy + 2)
    ctx.fillStyle = pulse ? '#38bdf8' : '#e0f2fe'
    ctx.fillText('[E] BOARD', sx + 6, sy + 1)
  }
}

function drawMuzzleFlash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  worldAngle: number,
  weapon: PlayerState['weapon']
) {
  const outer = weapon === 'las' ? '#ef4444' : '#f97316'
  const mid = weapon === 'las' ? '#fca5a5' : '#facc15'
  const core = '#ffffff'

  ctx.save()
  ctx.translate(Math.floor(x), Math.floor(y))
  ctx.rotate(worldAngle)

  // Classic jagged SNK multi-spike muzzle burst!
  ctx.fillStyle = outer
  ctx.beginPath()
  ctx.moveTo(0, -4)
  ctx.lineTo(14, -7)
  ctx.lineTo(9, -2)
  ctx.lineTo(18, 0)
  ctx.lineTo(9, 2)
  ctx.lineTo(14, 7)
  ctx.lineTo(0, 4)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = mid
  ctx.beginPath()
  ctx.moveTo(0, -2)
  ctx.lineTo(11, -4)
  ctx.lineTo(13, 0)
  ctx.lineTo(11, 4)
  ctx.lineTo(0, 2)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = core
  ctx.fillRect(0, -1, 6, 3)
  ctx.restore()
}

const TROOPER_RUN_FRAMES = [
  TROOPER_RUN_1,
  TROOPER_RUN_2,
  TROOPER_RUN_3,
  TROOPER_RUN_4,
] as const

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  cam: number
) {
  if (p.inTankId !== null) return
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) return

  const sx = Math.floor(p.x - cam)
  const sy = Math.floor(p.y)
  const flipX = p.facing === -1
  const palette = getTrooperPalette(p.weapon)
  const recoilKick = p.muzzleFlashTimer > 0 ? -p.facing * 2 : 0
  const moving = Math.abs(p.vx) > 5

  // Kinetic stride hop, breathing, crouch squash, and diagonal aim lean
  const runHop =
    moving && p.grounded ? Math.abs(Math.sin(p.animTime * 1.15)) * 3.2 : 0
  const runRock =
    moving && p.grounded ? Math.sin(p.animTime * 1.15) * 0.08 * p.facing : 0
  const idleBreath = !moving && p.grounded ? Math.sin(p.animTime) * 0.025 : 0
  const aimLean = p.aimElevation * 0.22 * p.facing

  const drawnTrooper = drawRichSprite(
    ctx,
    'trooper',
    sx + p.width / 2 + recoilKick,
    sy + p.height - runHop,
    34,
    {
      flipX,
      rotation: runRock + aimLean,
      scaleX: p.crouching ? 1.1 : 1,
      scaleY: p.crouching ? 0.72 : 1 + idleBreath,
    }
  )

  if (!drawnTrooper) {
    let sprite: readonly string[] = TROOPER_IDLE_1
    let key = `trooper_${p.weapon}_idle1`
    if (p.aim === 'up') {
      sprite = TROOPER_AIM_UP
      key = `trooper_${p.weapon}_up`
    } else if (p.aim === 'up-diag') {
      sprite = TROOPER_AIM_UP_DIAG
      key = `trooper_${p.weapon}_updiag`
    } else if (p.aim === 'down' || p.aim === 'down-diag') {
      sprite = TROOPER_AIM_DOWN_DIAG
      key = `trooper_${p.weapon}_downdiag`
    } else if (p.crouching) {
      const cf = Math.abs(p.vx) > 4 && Math.floor(p.animTime) % 2 === 1
      sprite = cf ? TROOPER_CROUCH_2 : TROOPER_CROUCH_1
      key = `trooper_${p.weapon}_${cf ? 'crouch2' : 'crouch1'}`
    } else if (!p.grounded) {
      sprite = TROOPER_JUMP
      key = `trooper_${p.weapon}_jump`
    } else if (moving) {
      const rf = Math.floor(p.animTime) % 4
      sprite = TROOPER_RUN_FRAMES[rf]
      key = `trooper_${p.weapon}_run${rf + 1}`
    } else {
      const idleF = Math.floor(p.animTime) % 2 === 1
      sprite = idleF ? TROOPER_IDLE_2 : TROOPER_IDLE_1
      key = `trooper_${p.weapon}_${idleF ? 'idle2' : 'idle1'}`
    }

    drawPixelSprite(ctx, key, sprite, palette, sx - 6 + recoilKick, sy + 6, {
      flipX,
    })
  }

  // Smoothly rotated SNK muzzle flash matching diagonal aim sweep
  if (p.muzzleFlashTimer > 0) {
    const worldAngle =
      p.facing === 1 ? p.aimElevation : Math.PI - p.aimElevation
    const shoulderX = sx + p.width / 2
    const shoulderY = p.crouching ? sy + 18 : sy + 14
    const mx = shoulderX + Math.cos(worldAngle) * 14
    const my = shoulderY + Math.sin(worldAngle) * 14
    drawMuzzleFlash(ctx, mx, my, worldAngle, p.weapon)
  }

  // Bright steel bayonet slash arc
  if (p.meleeTimer > 0) {
    ctx.strokeStyle = '#f8fafc'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    if (p.facing === 1) {
      ctx.arc(sx + 14, sy + 13, 15, -1.0, 1.0)
    } else {
      ctx.arc(sx + 2, sy + 13, 15, Math.PI - 1.0, Math.PI + 1.0)
    }
    ctx.stroke()
  }
}

const SKITTERER_FRAMES = [
  SKITTERER_1,
  SKITTERER_2,
  SKITTERER_3,
  SKITTERER_4,
] as const
const BRUTE_FRAMES = [BRUTE_1, BRUTE_2, BRUTE_3, BRUTE_4] as const

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState, cam: number) {
  if (!e.alive) return
  const sx = Math.floor(e.x - cam)
  if (sx + e.width < -24 || sx > VIEW_W + 24) return
  const sy = Math.floor(e.y)
  const flash = e.hitFlash > 0
  const flipX = e.facing === -1

  if (e.type === 'skitterer') {
    const gallopHop = Math.abs(Math.sin(e.animTime * 13)) * 3.5
    const gallopPitch = Math.sin(e.animTime * 13) * 0.14 * e.facing
    // skitterer.webp naturally faces LEFT, so flip when facing RIGHT (+1)
    const drawn = drawRichSprite(
      ctx,
      'skitterer',
      sx + e.width / 2,
      sy + e.height - gallopHop,
      26,
      { flipX: e.facing === 1, rotation: gallopPitch, flash }
    )
    if (!drawn) {
      const idx = Math.floor(e.animTime * 12) % 4
      drawPixelSprite(
        ctx,
        `skitterer_${idx + 1}`,
        SKITTERER_FRAMES[idx],
        SWARM_PALETTE,
        sx - 3,
        sy + 5,
        { flipX, flash }
      )
    }
  } else if (e.type === 'spitter') {
    const breath = 1 + Math.sin(e.animTime * 5) * 0.04
    const drawn = drawRichSprite(
      ctx,
      'spitter',
      sx + e.width / 2,
      sy + e.height,
      30,
      { flipX: e.facing === 1, scaleY: breath, flash }
    )
    if (!drawn) {
      const frame2 = Math.floor(e.animTime * 4) % 2 === 1
      drawPixelSprite(
        ctx,
        frame2 ? 'spitter_2' : 'spitter_1',
        frame2 ? SPITTER_2 : SPITTER_1,
        SWARM_PALETTE,
        sx - 1,
        sy + 9,
        { flipX, flash }
      )
    }
  } else if (e.type === 'brute') {
    const stompHop = Math.abs(Math.sin(e.animTime * 7)) * 2.5
    const stompRock = Math.sin(e.animTime * 7) * 0.06
    // brute.webp naturally faces LEFT, so flip when facing RIGHT (+1)
    const drawn = drawRichSprite(
      ctx,
      'brute',
      sx + e.width / 2,
      sy + e.height - stompHop,
      48,
      { flipX: e.facing === 1, rotation: stompRock, flash }
    )
    if (!drawn) {
      const idx = Math.floor(e.animTime * 7) % 4
      drawPixelSprite(
        ctx,
        `brute_${idx + 1}`,
        BRUTE_FRAMES[idx],
        SWARM_PALETTE,
        sx - 6,
        sy + 5,
        { flipX, flash, scale: 1.5 }
      )
    }
    // Brute HP bar
    const ratio = Math.max(0, e.hp / e.maxHp)
    ctx.fillStyle = '#09090b'
    ctx.fillRect(sx + 1, sy - 12, 32, 5)
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(sx + 2, sy - 11, Math.round(30 * ratio), 3)
  } else if (e.type === 'pod') {
    const pulse = 1 + Math.sin(e.animTime * 6) * 0.06
    const drawn = drawRichSprite(
      ctx,
      'pod',
      sx + e.width / 2,
      sy + e.height,
      34,
      { scaleX: 1 / pulse, scaleY: pulse, flash }
    )
    if (!drawn) {
      const pOff = Math.round(Math.sin(e.animTime * 6))
      drawPixelSprite(
        ctx,
        'spore_pod',
        SPORE_POD_1,
        SWARM_PALETTE,
        sx + 2,
        sy + 12 + pOff,
        { flash }
      )
    }
  }
}

function drawBoss(ctx: CanvasRenderingContext2D, boss: BossState, cam: number) {
  if (!boss.active || boss.defeated) return
  const sx = Math.floor(boss.x - cam)
  const sy = Math.floor(boss.y)
  const flash = boss.hitFlash > 0
  const enraged = boss.phase === 2

  if (boss.state === 'charge_windup') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.25)'
    ctx.fillRect(sx - 8, sy - 6, boss.width + 16, boss.height + 10)
  }

  const breathScale = 1 + Math.sin(boss.animTime * (enraged ? 9 : 4.5)) * 0.035
  const stompRock =
    Math.abs(boss.vx) > 10 ? Math.sin(boss.animTime * 11) * 0.08 : 0
  // boss.webp naturally faces LEFT, so flip when facing RIGHT (+1)
  const drawnBoss = drawRichSprite(
    ctx,
    'boss',
    sx + boss.width / 2,
    sy + boss.height,
    92,
    {
      flipX: boss.facing === 1,
      rotation: stompRock,
      scaleY: breathScale,
      flash,
      enraged,
    }
  )

  if (!drawnBoss) {
    const frame2 = Math.floor(boss.animTime * (enraged ? 7 : 4)) % 2 === 1
    drawPixelSprite(
      ctx,
      `${enraged ? 'boss_enraged' : 'boss_p1'}_${frame2 ? '2' : '1'}`,
      frame2 ? BOSS_TYRANT_2 : BOSS_TYRANT_1,
      enraged ? BOSS_ENRAGED_PALETTE : SWARM_PALETTE,
      sx - 4,
      sy + 12,
      {
        flipX: boss.facing === 1,
        flash,
        scale: 2,
      }
    )
  }
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  pr: ProjectileState,
  cam: number
) {
  const sx = Math.floor(pr.x - cam)
  const sy = Math.floor(pr.y)
  const angle = Math.atan2(pr.vy, pr.vx)

  if (pr.kind === 'las') {
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    ctx.fillStyle = '#991b1b'
    ctx.fillRect(-7, -2, 14, 4)
    ctx.fillStyle = '#ef4444'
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
    // Glowing bio-acid glob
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

  ctx.fillStyle = 'rgba(10, 12, 18, 0.76)'
  ctx.fillRect(0, 0, VIEW_W, 28)
  ctx.fillStyle = 'rgba(148, 163, 184, 0.18)'
  ctx.fillRect(0, 28, VIEW_W, 1)

  // HP pips
  ctx.fillStyle = '#cbd5e1'
  ctx.font = 'bold 8px monospace'
  ctx.fillText('HP', 8, 11)
  for (let i = 0; i < p.maxHp; i++) {
    ctx.fillStyle = '#09090b'
    ctx.fillRect(23 + i * 10, 3, 10, 10)
    ctx.fillStyle = i < p.hp ? '#ef4444' : '#334155'
    ctx.fillRect(24 + i * 10, 4, 8, 8)
    if (i < p.hp) {
      ctx.fillStyle = '#fca5a5'
      ctx.fillRect(25 + i * 10, 5, 6, 2)
    }
  }

  // Tank Armor pips or Weapon badge
  if (tank) {
    ctx.fillStyle = '#60a5fa'
    ctx.fillText('ARMOR', 8, 23)
    for (let i = 0; i < tank.maxHp; i++) {
      ctx.fillStyle = i < tank.hp ? '#38bdf8' : '#1e293b'
      ctx.fillRect(42 + i * 7, 16, 5, 7)
    }
  } else {
    const weaponNames: Record<PlayerState['weapon'], string> = {
      las: 'LAS-CARBINE',
      heavy: 'AUTOCANNON',
      melta: 'MELTA',
      rocket: 'KRAK',
    }
    ctx.fillStyle = '#facc15'
    const ammoText = p.weapon === 'las' ? 'INF' : String(p.ammo)
    ctx.fillText(`${weaponNames[p.weapon]} [${ammoText}]`, 8, 23)
  }

  // Grenades / Tank Shells
  ctx.fillStyle = '#e2e8f0'
  if (tank) {
    ctx.fillText(`SHELLS: ${tank.shells}`, 160, 11)
    ctx.fillStyle = '#93c5fd'
    ctx.fillText('[E] EJECT', 160, 23)
  } else {
    ctx.fillText(`GRENADES: ${p.grenades}`, 160, 11)
    ctx.fillStyle = '#94a3b8'
    ctx.fillText(
      `SAVED: ${state.comradesRescued}/${state.totalComrades}`,
      160,
      23
    )
  }

  // Score & Progress
  ctx.fillStyle = '#fde047'
  ctx.textAlign = 'right'
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, VIEW_W - 8, 11)
  const pct = Math.min(
    100,
    Math.round((state.player.x / (state.levelWidth - 180)) * 100)
  )
  ctx.fillStyle = '#94a3b8'
  ctx.fillText(`SECTOR IX  ${pct}%`, VIEW_W - 8, 23)
  ctx.textAlign = 'left'

  // Classic "GO ->" arcade arrow
  if (!state.bossArenaLocked && state.status === 'playing') {
    const enemiesOnScreen = state.enemies.some(
      (e) =>
        e.alive && e.x > state.cameraX + 20 && e.x < state.cameraX + VIEW_W - 10
    )
    if (!enemiesOnScreen && Math.floor(state.elapsedTime * 3) % 2 === 0) {
      ctx.fillStyle = '#09090b'
      ctx.font = 'bold 12px monospace'
      ctx.fillText('GO →', VIEW_W - 47, 57)
      ctx.fillStyle = '#facc15'
      ctx.fillText('GO →', VIEW_W - 48, 56)
    }
  }

  // Mission / Boss warning banner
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

  // Boss HP Bar
  if (state.boss.active && !state.boss.defeated) {
    const barW = 260
    const barX = (VIEW_W - barW) / 2
    const barY = VIEW_H - 22
    ctx.fillStyle = 'rgba(10, 12, 18, 0.88)'
    ctx.fillRect(barX - 4, barY - 12, barW + 8, 22)
    ctx.fillStyle = state.boss.phase === 2 ? '#f87171' : '#e2e8f0'
    ctx.font = 'bold 8px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(
      state.boss.phase === 2 ? 'DREAD CARAPACE [ENRAGED]' : 'DREAD CARAPACE',
      VIEW_W / 2,
      barY - 3
    )
    ctx.textAlign = 'left'
    ctx.fillStyle = '#1f2937'
    ctx.fillRect(barX, barY, barW, 7)
    const ratio = Math.max(0, state.boss.hp / state.boss.maxHp)
    ctx.fillStyle = state.boss.phase === 2 ? '#dc2626' : '#a855f7'
    ctx.fillRect(barX, barY, Math.round(barW * ratio), 7)
  }
}

export function renderGame(ctx: CanvasRenderingContext2D, state: GameState) {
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

  drawStormSkyAndRuins(ctx, state)
  drawWorldTerrain(ctx, state)

  const cam = state.cameraX
  for (const crate of state.crates) drawCrate(ctx, crate, cam)
  for (const comrade of state.comrades)
    drawComrade(ctx, comrade, cam, state.elapsedTime)
  for (const pk of state.pickups) drawPickup(ctx, pk, cam, state.elapsedTime)
  for (const tank of state.tanks)
    drawTank(ctx, tank, cam, state.player, state.elapsedTime)
  for (const enemy of state.enemies) drawEnemy(ctx, enemy, cam)
  drawBoss(ctx, state.boss, cam)
  drawPlayer(ctx, state.player, cam)
  for (const pr of state.projectiles) drawProjectile(ctx, pr, cam)

  // Particles
  for (const pt of state.particles) {
    const sx = Math.floor(pt.x - cam)
    const sy = Math.floor(pt.y)
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife)
    ctx.fillStyle = pt.color
    ctx.fillRect(sx, sy, pt.size, pt.size)
  }
  ctx.globalAlpha = 1

  // Floating arcade texts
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
