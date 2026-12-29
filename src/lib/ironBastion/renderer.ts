import {
  ProceduralCharacterRenderer,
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
  new ProceduralCharacterRenderer()

function drawLevel2Backdrop(ctx: CanvasRenderingContext2D, state: GameState) {
  const t = state.elapsedTime
  const cam = state.cameraX

  // Deep crimson warp-rift sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
  sky.addColorStop(0, '#14060b')
  sky.addColorStop(0.4, '#3b0a14')
  sky.addColorStop(0.78, '#7f1d1d')
  sky.addColorStop(1, '#b91c1c')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y)

  // Occasional eerie teal-white warp lightning cracks across the sky
  if (Math.sin(t * 3.7) > 0.88) {
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.7)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    const lx = 80 + ((Math.floor(t * 2) * 137) % 320)
    ctx.moveTo(lx, 0)
    ctx.lineTo(lx - 14, 48)
    ctx.lineTo(lx + 10, 92)
    ctx.lineTo(lx - 8, 148)
    ctx.stroke()
  }

  // Far jagged obsidian citadel spires
  const farOffset = -(cam * 0.14) % 200
  ctx.fillStyle = '#180c12'
  for (let x = farOffset - 200; x < VIEW_W + 200; x += 200) {
    const bx = Math.floor(x)
    ctx.fillRect(bx + 18, 86, 56, GROUND_Y - 86)
    ctx.beginPath()
    ctx.moveTo(bx + 20, 86)
    ctx.lineTo(bx + 46, 26)
    ctx.lineTo(bx + 72, 86)
    ctx.fill()
    ctx.fillRect(bx + 114, 102, 48, GROUND_Y - 102)
    ctx.beginPath()
    ctx.moveTo(bx + 122, 102)
    ctx.lineTo(bx + 138, 52)
    ctx.lineTo(bx + 154, 102)
    ctx.fill()
    // Glowing forge slits
    ctx.fillStyle = '#f97316'
    ctx.fillRect(bx + 42, 108, 6, 16)
    ctx.fillRect(bx + 134, 122, 6, 14)
    ctx.fillStyle = '#180c12'
  }

  // Mid-ground iron fortress arches & burning braziers
  const midOffset = -(cam * 0.34) % 144
  for (let x = midOffset - 144; x < VIEW_W + 144; x += 144) {
    const mx = Math.floor(x)
    ctx.fillStyle = '#23161b'
    ctx.fillRect(mx, 130, 26, GROUND_Y - 130)
    ctx.fillRect(mx + 98, 126, 30, GROUND_Y - 126)
    ctx.fillRect(mx + 22, 134, 80, 18)
    ctx.fillStyle = '#523438'
    ctx.fillRect(mx + 2, 130, 22, 3)
    ctx.fillRect(mx + 100, 126, 26, 3)
    // Iron spikes along top
    ctx.fillStyle = '#3f3f46'
    ctx.fillRect(mx + 40, 126, 3, 8)
    ctx.fillRect(mx + 62, 124, 3, 10)
    ctx.fillRect(mx + 84, 126, 3, 8)
    // Flickering warp brazier flame
    const flick = 2 + Math.floor(Math.sin(t * 14 + mx) * 2)
    ctx.fillStyle = '#ea580c'
    ctx.fillRect(mx + 56, GROUND_Y - 10 - flick, 10, 10 + flick)
    ctx.fillStyle = '#fde047'
    ctx.fillRect(mx + 58, GROUND_Y - 6 - flick, 6, 6 + flick)
  }

  // Drifting ash & crimson embers
  for (let i = 0; i < 24; i++) {
    const ex =
      (((i * 67 + t * (18 + (i % 4) * 5) - cam * 0.25) % VIEW_W) + VIEW_W) %
      VIEW_W
    const ey =
      (((i * 37 - t * (14 + (i % 3) * 4)) % (GROUND_Y - 18)) +
        (GROUND_Y - 18)) %
      (GROUND_Y - 18)
    ctx.fillStyle = i % 2 === 0 ? '#fca5a5' : '#f97316'
    ctx.fillRect(Math.floor(ex), Math.floor(ey), i % 3 === 0 ? 2 : 1, 1)
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D, state: GameState) {
  if (state.level === 2) {
    drawLevel2Backdrop(ctx, state)
    return
  }

  const t = state.elapsedTime
  const cam = state.cameraX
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
    ctx.fillStyle = 'rgba(12, 10, 14, 0.24)'
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y)
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
    sky.addColorStop(0, '#18222e')
    sky.addColorStop(0.5, '#3b2c35')
    sky.addColorStop(1, '#9a4128')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y)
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
  const isL2 = state.level === 2

  // Ground trench / dark iron floor
  ctx.fillStyle = isL2 ? '#231c1e' : '#302622'
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y)
  ctx.fillStyle = isL2 ? '#4a3d42' : '#574a42'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 6)
  ctx.fillStyle = isL2 ? '#716167' : '#78685c'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 2)
  ctx.fillStyle = '#161113'
  ctx.fillRect(0, GROUND_Y + 18, VIEW_W, VIEW_H - GROUND_Y - 18)

  const startTile = Math.floor(cam / 32) * 32
  for (let wx = startTile; wx < cam + VIEW_W + 32; wx += 32) {
    const sx = Math.floor(wx - cam)
    ctx.fillStyle = '#1f181a'
    ctx.fillRect(sx, GROUND_Y, 1, 7)
    ctx.fillRect(sx + 16, GROUND_Y + 2, 1, 5)
    ctx.fillStyle = isL2 ? '#342a2e' : '#463830'
    ctx.fillRect(sx + 3, GROUND_Y + 8, 12, 4)
    ctx.fillRect(sx + 19, GROUND_Y + 10, 10, 4)

    const idx = Math.abs(Math.floor(wx / 32))
    if (idx % 5 === 0) {
      ctx.fillStyle = '#57534e'
      ctx.fillRect(sx + 2, GROUND_Y - 6, 13, 6)
      ctx.fillRect(sx + 14, GROUND_Y - 6, 12, 6)
      ctx.fillRect(sx + 7, GROUND_Y - 11, 13, 5)
      ctx.fillStyle = '#a8a29e'
      ctx.fillRect(sx + 3, GROUND_Y - 6, 11, 2)
      ctx.fillRect(sx + 15, GROUND_Y - 6, 10, 2)
      ctx.fillRect(sx + 8, GROUND_Y - 11, 11, 2)
    } else if (idx % 5 === 2) {
      ctx.strokeStyle = '#6b7280'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(sx + 6, GROUND_Y)
      ctx.lineTo(sx + 18, GROUND_Y - 12)
      ctx.moveTo(sx + 18, GROUND_Y)
      ctx.lineTo(sx + 6, GROUND_Y - 12)
      ctx.stroke()
    }
  }

  // Platforms (gothic stone ledges / dark iron catwalks)
  for (const p of state.platforms) {
    const sx = Math.floor(p.x - cam)
    if (sx + p.w < -12 || sx > VIEW_W + 12) continue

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

  // Checkpoint gothic iron standard
  const cpx = Math.floor(state.checkpointX - cam)
  if (cpx > -30 && cpx < VIEW_W + 30) {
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

function drawCrate(ctx: CanvasRenderingContext2D, c: CrateState, cam: number) {
  if (c.broken) return
  const sx = Math.floor(c.x - cam)
  if (sx + c.w < -10 || sx > VIEW_W + 10) return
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

function drawMuzzleFlash(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  cam: number
) {
  if (p.inTankId !== null || p.muzzleFlashTimer <= 0) return
  const sx = Math.floor(p.x - cam)
  const sy = Math.floor(p.y)
  const worldAngle = p.facing === 1 ? p.aimElevation : Math.PI - p.aimElevation
  const shoulderX = sx + p.width / 2
  const shoulderY = p.crouching ? sy + 17 : sy + 12
  const mx = shoulderX + Math.cos(worldAngle) * 14
  const my = shoulderY + Math.sin(worldAngle) * 14

  const outer = p.weapon === 'las' ? '#ef4444' : '#f97316'
  const mid = p.weapon === 'las' ? '#fca5a5' : '#facc15'

  ctx.save()
  ctx.translate(Math.floor(mx), Math.floor(my))
  ctx.rotate(worldAngle)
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
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, -1, 6, 3)
  ctx.restore()
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  pr: ProjectileState,
  cam: number
) {
  const sx = Math.floor(pr.x - cam)
  const sy = Math.floor(pr.y)
  const angle = Math.atan2(pr.vy, pr.vx)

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

  ctx.fillStyle = 'rgba(10, 12, 18, 0.78)'
  ctx.fillRect(0, 0, VIEW_W, 28)
  ctx.fillStyle = 'rgba(148, 163, 184, 0.18)'
  ctx.fillRect(0, 28, VIEW_W, 1)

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

  ctx.fillStyle = '#fde047'
  ctx.textAlign = 'right'
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, VIEW_W - 8, 11)
  const pct = Math.min(
    100,
    Math.round((state.player.x / (state.levelWidth - 180)) * 100)
  )
  ctx.fillStyle = '#94a3b8'
  const stageLabel = state.level === 2 ? 'M2 CITADEL' : 'M1 BASILICA'
  ctx.fillText(`${stageLabel}  ${pct}%`, VIEW_W - 8, 23)
  ctx.textAlign = 'left'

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
    const bossName = state.level === 2 ? 'IRON ABOMINATION' : 'DREAD CARAPACE'
    ctx.fillStyle = 'rgba(10, 12, 18, 0.88)'
    ctx.fillRect(barX - 4, barY - 12, barW + 8, 22)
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
  for (const pr of state.projectiles) drawProjectile(ctx, pr, cam)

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
