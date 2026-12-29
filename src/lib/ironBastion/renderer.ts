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

function drawGothicBackground(ctx: CanvasRenderingContext2D, state: GameState) {
  const t = state.elapsedTime
  const cam = state.cameraX

  // 1. Burning siege sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
  sky.addColorStop(0, '#120a14')
  sky.addColorStop(0.45, '#2b121b')
  sky.addColorStop(0.78, '#6b221f')
  sky.addColorStop(1, '#a13e22')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y)

  // Sweeping anti-air searchlights
  ctx.save()
  ctx.globalAlpha = 0.08
  ctx.fillStyle = '#fde68a'
  for (let i = 0; i < 3; i++) {
    const baseX =
      ((((i * 190 - cam * 0.08) % (VIEW_W + 160)) + VIEW_W + 160) %
        (VIEW_W + 160)) -
      80
    const sway = Math.sin(t * 0.55 + i * 2.1) * 48
    ctx.beginPath()
    ctx.moveTo(baseX - 6, GROUND_Y)
    ctx.lineTo(baseX + sway - 28, 0)
    ctx.lineTo(baseX + sway + 28, 0)
    ctx.lineTo(baseX + 6, GROUND_Y)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // 2. Far parallax — shattered gothic cathedral spires
  const farOffset = -(cam * 0.16) % 160
  ctx.fillStyle = '#1d1019'
  for (let x = farOffset - 160; x < VIEW_W + 160; x += 160) {
    // Cathedral nave + broken spire
    ctx.fillRect(Math.floor(x + 16), 96, 54, GROUND_Y - 96)
    ctx.beginPath()
    ctx.moveTo(x + 28, 96)
    ctx.lineTo(x + 42, 46)
    ctx.lineTo(x + 56, 96)
    ctx.fill()
    // Broken fortress tower
    ctx.fillRect(Math.floor(x + 92), 116, 46, GROUND_Y - 116)
    ctx.fillRect(Math.floor(x + 96), 104, 12, 14)
    ctx.fillRect(Math.floor(x + 120), 108, 12, 10)
    // Glowing ruined rose window slit
    ctx.fillStyle = '#7c2d12'
    ctx.fillRect(Math.floor(x + 38), 118, 8, 14)
    ctx.fillStyle = '#1d1019'
  }

  // 3. Mid parallax — ruined gothic arches & burning ramparts
  const midOffset = -(cam * 0.38) % 120
  for (let x = midOffset - 120; x < VIEW_W + 120; x += 120) {
    const bx = Math.floor(x)
    ctx.fillStyle = '#291b22'
    ctx.fillRect(bx, 152, 22, GROUND_Y - 152)
    ctx.fillRect(bx + 76, 146, 26, GROUND_Y - 146)
    // Arch top
    ctx.fillRect(bx + 18, 152, 62, 12)
    ctx.fillStyle = '#3b272f'
    ctx.fillRect(bx + 2, 154, 18, 4)
    ctx.fillRect(bx + 78, 148, 22, 4)
    // Distant fire flicker in rubble
    const flicker = 2 + Math.floor(Math.sin(t * 11 + bx) * 2)
    ctx.fillStyle = '#ea580c'
    ctx.fillRect(bx + 42, GROUND_Y - 8 - flicker, 8, 8 + flicker)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(bx + 44, GROUND_Y - 5 - flicker, 4, 5 + flicker)
  }

  // Drifting embers / ash particles
  ctx.fillStyle = '#fdba74'
  for (let i = 0; i < 18; i++) {
    const ex =
      (((i * 73 + t * (14 + (i % 4) * 5) - cam * 0.25) % VIEW_W) + VIEW_W) %
      VIEW_W
    const ey =
      (((i * 41 - t * (10 + (i % 3) * 4)) % (GROUND_Y - 20)) +
        (GROUND_Y - 20)) %
      (GROUND_Y - 20)
    ctx.fillRect(Math.floor(ex), Math.floor(ey), i % 3 === 0 ? 2 : 1, 1)
  }
}

function drawWorldTerrain(ctx: CanvasRenderingContext2D, state: GameState) {
  const cam = state.cameraX

  // Ground trench floor
  ctx.fillStyle = '#3a2d28'
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y)
  ctx.fillStyle = '#524139'
  ctx.fillRect(0, GROUND_Y, VIEW_W, 5)
  ctx.fillStyle = '#241b18'
  ctx.fillRect(0, GROUND_Y + 14, VIEW_W, VIEW_H - GROUND_Y - 14)

  // Trench wooden duckboards, sandbags, & barbed wire posts
  const startTile = Math.floor(cam / 48) * 48
  for (let wx = startTile; wx < cam + VIEW_W + 48; wx += 48) {
    const sx = Math.floor(wx - cam)
    // Duckboard plank notches
    ctx.fillStyle = '#634f44'
    ctx.fillRect(sx + 4, GROUND_Y + 1, 18, 3)
    ctx.fillRect(sx + 28, GROUND_Y + 1, 14, 3)

    // Occasional barbed wire & sandbag props in background edge
    if ((wx / 48) % 3 === 0) {
      ctx.fillStyle = '#78716c'
      ctx.fillRect(sx + 8, GROUND_Y - 6, 12, 6)
      ctx.fillRect(sx + 18, GROUND_Y - 5, 10, 5)
      ctx.fillRect(sx + 12, GROUND_Y - 10, 10, 4)
      ctx.fillStyle = '#a8a29e'
      ctx.fillRect(sx + 9, GROUND_Y - 6, 10, 1)
    } else if ((wx / 48) % 4 === 1) {
      // Barbed wire X-post
      ctx.strokeStyle = '#57534e'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(sx + 10, GROUND_Y)
      ctx.lineTo(sx + 20, GROUND_Y - 11)
      ctx.moveTo(sx + 20, GROUND_Y)
      ctx.lineTo(sx + 10, GROUND_Y - 11)
      ctx.stroke()
    }
  }

  // Platforms (ruined gothic stone ledges)
  for (const p of state.platforms) {
    const sx = Math.floor(p.x - cam)
    if (sx + p.w < -10 || sx > VIEW_W + 10) continue
    ctx.fillStyle = '#44403c'
    ctx.fillRect(sx, p.y, p.w, p.h)
    ctx.fillStyle = '#78716c'
    ctx.fillRect(sx, p.y, p.w, 3)
    ctx.fillStyle = '#292524'
    ctx.fillRect(sx, p.y + p.h - 2, p.w, 2)
    // Stone brick dividers
    for (let bx = sx + 14; bx < sx + p.w - 4; bx += 16) {
      ctx.fillRect(bx, p.y + 3, 1, p.h - 5)
    }
    // Broken support pillars underneath edges
    ctx.fillStyle = '#292524'
    ctx.fillRect(sx + 4, p.y + p.h, 6, 10)
    ctx.fillRect(sx + p.w - 10, p.y + p.h, 6, 10)
  }

  // Checkpoint iron banner
  const cpx = Math.floor(state.checkpointX - cam)
  if (cpx > -30 && cpx < VIEW_W + 30) {
    ctx.fillStyle = '#9ca3af'
    ctx.fillRect(cpx, GROUND_Y - 46, 3, 46)
    ctx.fillStyle = state.checkpointReached ? '#22c55e' : '#991b1b'
    ctx.fillRect(cpx + 3, GROUND_Y - 44, 20, 14)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(cpx + 9, GROUND_Y - 40, 8, 6)
  }
}

function drawCrate(ctx: CanvasRenderingContext2D, c: CrateState, cam: number) {
  if (c.broken) return
  const sx = Math.floor(c.x - cam)
  if (sx + c.w < -10 || sx > VIEW_W + 10) return

  ctx.fillStyle = '#78350f'
  ctx.fillRect(sx, c.y, c.w, c.h)
  ctx.fillStyle = '#b45309'
  ctx.fillRect(sx + 2, c.y + 2, c.w - 4, c.h - 4)
  ctx.fillStyle = '#451a03'
  ctx.fillRect(sx + 2, c.y + 9, c.w - 4, 2)
  ctx.fillRect(sx + 10, c.y + 2, 2, c.h - 4)
  // Rivets
  ctx.fillStyle = '#d6d3d1'
  ctx.fillRect(sx + 1, c.y + 1, 2, 2)
  ctx.fillRect(sx + c.w - 3, c.y + 1, 2, 2)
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

  // Boots & coat
  ctx.fillStyle = '#1f2937'
  ctx.fillRect(sx + 3, c.y + 18, 4, 6)
  ctx.fillRect(sx + 9, c.y + 18, 4, 6)
  ctx.fillStyle = '#4d5d42'
  ctx.fillRect(sx + 2, c.y + 8, 12, 11)
  // Head + helmet
  ctx.fillStyle = '#fcd34d'
  ctx.fillRect(sx + 4, c.y + 3, 8, 5)
  ctx.fillStyle = '#365314'
  ctx.fillRect(sx + 2, c.y, 12, 4)

  if (!c.freed) {
    // Rope bindings
    ctx.fillStyle = '#d97706'
    ctx.fillRect(sx + 1, c.y + 11, 14, 2)
    ctx.fillRect(sx + 1, c.y + 15, 14, 2)
    // "HELP!" bobbing indicator
    if (Math.floor(t * 3) % 2 === 0) {
      ctx.fillStyle = '#fde047'
      ctx.font = 'bold 7px monospace'
      ctx.fillText('HELP!', sx - 4, c.y - 4)
    }
  } else if (c.saluteTimer > 0) {
    // Salute arm raised
    ctx.fillStyle = '#4d5d42'
    ctx.fillRect(sx + 13, c.y + 2, 3, 8)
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

  const badge: Record<PickupState['type'], { bg: string; letter: string }> = {
    heavy: { bg: '#eab308', letter: 'H' },
    melta: { bg: '#f97316', letter: 'M' },
    rocket: { bg: '#ef4444', letter: 'R' },
    medkit: { bg: '#22c55e', letter: '+' },
    ammo: { bg: '#3b82f6', letter: 'A' },
    shells: { bg: '#06b6d4', letter: 'S' },
  }
  const style = badge[pk.type]

  ctx.fillStyle = '#111827'
  ctx.fillRect(sx - 1, sy - 1, 16, 14)
  ctx.fillStyle = style.bg
  ctx.fillRect(sx, sy, 14, 12)
  ctx.fillStyle = '#0f172a'
  ctx.font = 'bold 9px monospace'
  ctx.fillText(style.letter, sx + 4, sy + 9)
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
  if (sx + tank.width < -20 || sx > VIEW_W + 20) return
  const sy = Math.floor(tank.y)
  const f = tank.facing
  const flash = tank.hitFlash > 0

  ctx.save()
  // Treads (chunky Metal Slug caterpillar wheels)
  ctx.fillStyle = '#1f2937'
  ctx.fillRect(sx + 2, sy + 22, tank.width - 4, 12)
  ctx.fillStyle = '#4b5563'
  const wheelOffset = Math.floor(tank.treadPhase) % 6
  for (let wx = sx + 6; wx < sx + tank.width - 8; wx += 10) {
    ctx.fillRect(wx + (wheelOffset % 2), sy + 25, 6, 6)
  }

  // Squat armored hull
  ctx.fillStyle = flash ? '#ffffff' : '#4b5563'
  ctx.fillRect(sx + 4, sy + 10, tank.width - 8, 14)
  ctx.fillStyle = flash ? '#ffffff' : '#6b7280'
  ctx.fillRect(sx + 6, sy + 11, tank.width - 12, 4)

  // Imperial-inspired gold stripe & iron emblem
  ctx.fillStyle = '#ca8a04'
  ctx.fillRect(sx + 10, sy + 17, tank.width - 20, 2)

  // Rounded dome turret
  ctx.fillStyle = flash ? '#ffffff' : '#374151'
  ctx.fillRect(sx + 13, sy + 2, 26, 10)
  // Glowing amber visor slit
  ctx.fillStyle = tank.occupied ? '#f59e0b' : '#475569'
  ctx.fillRect(sx + (f === 1 ? 29 : 16), sy + 5, 7, 3)

  // Side Siege Cannon barrel (with recoil!)
  const recoilShift = Math.round(tank.recoil) * -f
  ctx.fillStyle = '#9ca3af'
  if (f === 1) {
    ctx.fillRect(sx + tank.width - 8 + recoilShift, sy + 11, 14, 5)
    ctx.fillStyle = '#111827'
    ctx.fillRect(sx + tank.width + 4 + recoilShift, sy + 12, 3, 3)
  } else {
    ctx.fillRect(sx - 6 + recoilShift, sy + 11, 14, 5)
    ctx.fillStyle = '#111827'
    ctx.fillRect(sx - 7 + recoilShift, sy + 12, 3, 3)
  }

  // Top swivel stubber barrel
  ctx.fillStyle = '#d1d5db'
  if (tank.turretAim === 'up') {
    ctx.fillRect(sx + 25, sy - 9, 3, 12)
  } else {
    ctx.fillRect(sx + (f === 1 ? 35 : 8), sy + 4, 10, 3)
  }

  // Prompt when unoccupied and player is nearby
  if (
    !tank.occupied &&
    player.inTankId === null &&
    Math.abs(tank.x + tank.width / 2 - (player.x + player.width / 2)) < 68
  ) {
    const pulse = Math.floor(t * 4) % 2 === 0
    ctx.fillStyle = pulse ? '#38bdf8' : '#e0f2fe'
    ctx.font = 'bold 7px monospace'
    ctx.fillText('[E] BOARD', sx + 6, sy - 6)
  }
  ctx.restore()
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  cam: number
) {
  if (p.inTankId !== null) return
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) return

  const sx = Math.floor(p.x - cam)
  const sy = Math.floor(p.y)
  const f = p.facing
  const walkStep =
    p.grounded && Math.abs(p.vx) > 5 ? Math.sin(p.animTime) * 3 : 0
  const crouchOff = p.crouching ? 6 : 0

  // Boots
  ctx.fillStyle = '#1c1917'
  ctx.fillRect(sx + 2 + Math.round(walkStep), sy + 20, 5, 6)
  ctx.fillRect(sx + 9 - Math.round(walkStep), sy + 20, 5, 6)

  // Grimdark olive-drab trenchcoat & flak armor chestplate
  ctx.fillStyle = '#3f4f3a'
  ctx.fillRect(sx + 2, sy + 9 + crouchOff, 12, 12 - crouchOff)
  ctx.fillStyle = '#52525b'
  ctx.fillRect(sx + 3, sy + 10 + crouchOff, 10, 6)
  // Red shoulder trim
  ctx.fillStyle = '#991b1b'
  ctx.fillRect(sx + 2, sy + 9 + crouchOff, 3, 3)
  ctx.fillRect(sx + 11, sy + 9 + crouchOff, 3, 3)

  // Head + steel trench helmet + glowing crimson visor goggles
  ctx.fillStyle = '#d6d3d1'
  ctx.fillRect(sx + 4, sy + 4 + crouchOff, 8, 5)
  ctx.fillStyle = '#334155'
  ctx.fillRect(sx + 1, sy + 1 + crouchOff, 14, 4)
  ctx.fillStyle = '#ef4444'
  ctx.fillRect(sx + (f === 1 ? 8 : 4), sy + 5 + crouchOff, 4, 2)

  // Weapon sprite
  const gunColor =
    p.weapon === 'heavy'
      ? '#eab308'
      : p.weapon === 'melta'
        ? '#f97316'
        : p.weapon === 'rocket'
          ? '#dc2626'
          : '#94a3b8'
  ctx.fillStyle = gunColor
  if (p.aim === 'up') {
    ctx.fillRect(sx + 7, sy - 6 + crouchOff, 3, 12)
  } else if (p.aim === 'down') {
    ctx.fillRect(sx + 7, sy + 18, 3, 10)
  } else {
    const gunX = f === 1 ? sx + 10 : sx - 6
    ctx.fillRect(gunX, sy + 11 + crouchOff, 12, 3)
  }

  // Muzzle flash
  if (p.muzzleFlashTimer > 0) {
    ctx.fillStyle = p.weapon === 'las' ? '#f87171' : '#fde047'
    if (p.aim === 'up') {
      ctx.fillRect(sx + 5, sy - 11 + crouchOff, 7, 5)
    } else if (p.aim === 'down') {
      ctx.fillRect(sx + 5, sy + 28, 7, 5)
    } else {
      ctx.fillRect(f === 1 ? sx + 22 : sx - 11, sy + 10 + crouchOff, 6, 5)
    }
  }

  // Bayonet slash arc
  if (p.meleeTimer > 0) {
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 2
    ctx.beginPath()
    if (f === 1) {
      ctx.arc(sx + 14, sy + 13, 14, -0.9, 0.9)
    } else {
      ctx.arc(sx + 2, sy + 13, 14, Math.PI - 0.9, Math.PI + 0.9)
    }
    ctx.stroke()
  }
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState, cam: number) {
  if (!e.alive) return
  const sx = Math.floor(e.x - cam)
  if (sx + e.width < -20 || sx > VIEW_W + 20) return
  const sy = Math.floor(e.y)
  const flash = e.hitFlash > 0
  const f = e.facing

  if (e.type === 'skitterer') {
    const legBob = Math.round(Math.sin(e.animTime * 16) * 2)
    // Chitinous purple carapace + ivory body
    ctx.fillStyle = flash ? '#ffffff' : '#e7e5e4'
    ctx.fillRect(sx + 3, sy + 6, 16, 8)
    ctx.fillStyle = flash ? '#ffffff' : '#6b21a8'
    ctx.fillRect(sx + 2, sy + 2, 18, 6)
    // Scything front claws & legs
    ctx.fillStyle = '#a855f7'
    ctx.fillRect(sx + 4 + legBob, sy + 14, 3, 4)
    ctx.fillRect(sx + 14 - legBob, sy + 14, 3, 4)
    // Glowing eye
    ctx.fillStyle = '#facc15'
    ctx.fillRect(sx + (f === 1 ? 16 : 3), sy + 6, 3, 2)
  } else if (e.type === 'spitter') {
    // Hunched bio-acid spitter
    ctx.fillStyle = flash ? '#ffffff' : '#581c87'
    ctx.fillRect(sx + 3, sy + 4, 16, 14)
    ctx.fillStyle = flash ? '#ffffff' : '#84cc16'
    ctx.fillRect(sx + 7, sy + 8, 8, 6) // glowing venom sac
    ctx.fillStyle = '#d6d3d1'
    ctx.fillRect(sx + 4, sy + 18, 4, 6)
    ctx.fillRect(sx + 14, sy + 18, 4, 6)
    ctx.fillStyle = '#bef264'
    ctx.fillRect(sx + (f === 1 ? 16 : 2), sy + 6, 4, 3)
  } else if (e.type === 'brute') {
    // Hulking armored Carapace Brute
    const stride = Math.round(Math.sin(e.animTime * 8) * 3)
    ctx.fillStyle = flash ? '#ffffff' : '#d6d3d1'
    ctx.fillRect(sx + 4, sy + 10, 26, 20)
    // Heavy horned purple carapace crest
    ctx.fillStyle = flash ? '#ffffff' : '#4c1d95'
    ctx.fillRect(sx + 2, sy + 2, 30, 14)
    ctx.fillStyle = '#7e22ce'
    ctx.fillRect(sx + 6, sy, 22, 5)
    // Scything talons
    ctx.fillStyle = '#f5f5f4'
    ctx.fillRect(sx + (f === 1 ? 26 : 0), sy + 14, 8, 5)
    // Legs
    ctx.fillStyle = '#581c87'
    ctx.fillRect(sx + 5 + stride, sy + 28, 7, 8)
    ctx.fillRect(sx + 21 - stride, sy + 28, 7, 8)
    // Glowing red eyes
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(sx + (f === 1 ? 24 : 6), sy + 10, 4, 3)

    // Mini HP bar for brutes
    const ratio = Math.max(0, e.hp / e.maxHp)
    ctx.fillStyle = '#1f2937'
    ctx.fillRect(sx + 2, sy - 6, 30, 3)
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(sx + 2, sy - 6, Math.round(30 * ratio), 3)
  } else if (e.type === 'pod') {
    const pulse = Math.round(Math.sin(e.animTime * 6) * 2)
    ctx.fillStyle = flash ? '#ffffff' : '#4c1d95'
    ctx.fillRect(sx + 2, sy + 6 - pulse, 22, 22 + pulse)
    ctx.fillStyle = '#84cc16'
    ctx.fillRect(sx + 8, sy + 11, 10, 10)
    ctx.fillStyle = '#d9f99d'
    ctx.fillRect(sx + 10, sy + 13, 6, 6)
  }
}

function drawBoss(ctx: CanvasRenderingContext2D, boss: BossState, cam: number) {
  if (!boss.active || boss.defeated) return
  const sx = Math.floor(boss.x - cam)
  const sy = Math.floor(boss.y)
  const flash = boss.hitFlash > 0
  const enraged = boss.phase === 2
  const f = boss.facing
  const breath = Math.round(Math.sin(boss.animTime * (enraged ? 9 : 5)) * 2)

  // Telegraph aura when winding up a charge
  if (boss.state === 'charge_windup') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.25)'
    ctx.fillRect(sx - 6, sy - 6, boss.width + 12, boss.height + 10)
  }

  // Towering bone-ivory torso & legs
  ctx.fillStyle = flash ? '#ffffff' : '#d6d3d1'
  ctx.fillRect(sx + 10, sy + 20 + breath, 48, 42)
  ctx.fillRect(sx + 12, sy + 58, 14, 20)
  ctx.fillRect(sx + 42, sy + 58, 14, 20)

  // Armored dorsal carapace & horned crest
  ctx.fillStyle = flash ? '#ffffff' : enraged ? '#7f1d1d' : '#4c1d95'
  ctx.fillRect(sx + 6, sy + 6 + breath, 56, 26)
  ctx.fillStyle = flash ? '#ffffff' : enraged ? '#dc2626' : '#7e22ce'
  ctx.fillRect(sx + 14, sy + breath, 40, 12)
  // Bone spikes along crest
  ctx.fillStyle = '#f5f5f4'
  ctx.fillRect(sx + 16, sy - 6 + breath, 6, 8)
  ctx.fillRect(sx + 31, sy - 8 + breath, 6, 10)
  ctx.fillRect(sx + 46, sy - 6 + breath, 6, 8)

  // Glowing bio-core weak point
  ctx.fillStyle = enraged ? '#f97316' : '#84cc16'
  ctx.fillRect(sx + 25, sy + 34 + breath, 18, 14)
  ctx.fillStyle = enraged ? '#fef08a' : '#ecfccb'
  ctx.fillRect(sx + 29, sy + 37 + breath, 10, 8)

  // Massive scything front talons
  ctx.fillStyle = '#f5f5f4'
  const clawX = f === -1 ? sx - 10 : sx + boss.width - 10
  ctx.fillRect(clawX, sy + 30 + breath, 20, 8)
  ctx.fillRect(clawX + (f === -1 ? -4 : 16), sy + 38 + breath, 8, 14)

  // Fierce eyes
  ctx.fillStyle = '#fde047'
  ctx.fillRect(sx + (f === -1 ? 14 : 44), sy + 18 + breath, 10, 4)
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  pr: ProjectileState,
  cam: number
) {
  const sx = Math.floor(pr.x - cam)
  const sy = Math.floor(pr.y)

  if (pr.kind === 'las') {
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(sx - 5, sy - 1, 10, 2)
    ctx.fillStyle = '#fecaca'
    ctx.fillRect(sx - 3, sy - 1, 6, 1)
  } else if (pr.kind === 'heavy' || pr.kind === 'tank_bullet') {
    ctx.fillStyle = '#facc15'
    ctx.fillRect(sx - 4, sy - 2, 8, 4)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(sx - 2, sy - 1, 4, 2)
  } else if (pr.kind === 'melta') {
    ctx.fillStyle = '#f97316'
    ctx.fillRect(sx - 4, sy - 4, 8, 8)
    ctx.fillStyle = '#fef08a'
    ctx.fillRect(sx - 2, sy - 2, 4, 4)
  } else if (pr.kind === 'rocket' || pr.kind === 'tank_shell') {
    ctx.fillStyle = '#e5e7eb'
    ctx.fillRect(sx - 5, sy - 3, 10, 6)
    ctx.fillStyle = '#f97316'
    ctx.fillRect(sx - (pr.vx >= 0 ? 8 : -5), sy - 2, 4, 4)
  } else if (pr.kind === 'grenade') {
    ctx.fillStyle = '#4d7c0f'
    ctx.fillRect(sx - 3, sy - 3, 6, 6)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(sx - 1, sy - 4, 2, 2)
  } else {
    // Acid / boss mortar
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

  // Top translucent arcade HUD bar
  ctx.fillStyle = 'rgba(10, 12, 18, 0.72)'
  ctx.fillRect(0, 0, VIEW_W, 28)

  // HP pips
  ctx.fillStyle = '#cbd5e1'
  ctx.font = 'bold 8px monospace'
  ctx.fillText('HP', 8, 11)
  for (let i = 0; i < p.maxHp; i++) {
    ctx.fillStyle = i < p.hp ? '#ef4444' : '#334155'
    ctx.fillRect(24 + i * 10, 4, 8, 8)
  }

  // Tank Armor pips (when boarded)
  if (tank) {
    ctx.fillStyle = '#60a5fa'
    ctx.fillText('ARMOR', 8, 23)
    for (let i = 0; i < tank.maxHp; i++) {
      ctx.fillStyle = i < tank.hp ? '#38bdf8' : '#1e293b'
      ctx.fillRect(42 + i * 7, 16, 5, 7)
    }
  } else {
    // Weapon badge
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

  // Classic "GO ->" arcade arrow when no enemies are right ahead and not in boss fight
  if (!state.bossArenaLocked && state.status === 'playing') {
    const enemiesOnScreen = state.enemies.some(
      (e) =>
        e.alive && e.x > state.cameraX + 20 && e.x < state.cameraX + VIEW_W - 10
    )
    if (!enemiesOnScreen && Math.floor(state.elapsedTime * 3) % 2 === 0) {
      ctx.fillStyle = '#facc15'
      ctx.font = 'bold 12px monospace'
      ctx.fillText('GO →', VIEW_W - 48, 56)
    }
  }

  // Dramatic mission/warning banner
  if (state.bannerText && state.bannerTimer > 0) {
    ctx.fillStyle = 'rgba(15, 10, 16, 0.8)'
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
    ctx.fillStyle = 'rgba(10, 12, 18, 0.85)'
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

  drawGothicBackground(ctx, state)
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
