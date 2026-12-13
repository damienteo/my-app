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

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  freezeTimer: number
): void {
  const S = CANVAS_SCALE

  // Sky gradient bands (retro 16-bit dithering steps)
  const skyColors = ['#060812', '#090d1e', '#0e142d', '#141c3d']
  for (let i = 0; i < skyColors.length; i++) {
    ctx.fillStyle = skyColors[i]
    ctx.fillRect(0, i * 14 * S, CANVAS_W, 15 * S)
  }

  // Twinkling pixel stars
  for (let i = 0; i < STARS.length; i++) {
    const [sx, sy] = STARS[i]
    const bright = Math.sin(elapsed * 2.5 + i * 1.7) > 0.2
    ctx.fillStyle = bright ? '#e2e8f0' : '#475569'
    ctx.fillRect(sx * S, sy * S, S, S)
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

  // Ground plane
  ctx.fillStyle = freezeTimer > 0 ? '#0d1d33' : '#0f1722'
  ctx.fillRect(0, 56 * S, CANVAS_W, (LOGICAL_H - 56) * S)

  // Perspective road / graveyard path
  ctx.fillStyle = freezeTimer > 0 ? '#132844' : '#161f2e'
  ctx.beginPath()
  ctx.moveTo(122 * S, 56 * S)
  ctx.lineTo(198 * S, 56 * S)
  ctx.lineTo(298 * S, LOGICAL_H * S)
  ctx.lineTo(22 * S, LOGICAL_H * S)
  ctx.closePath()
  ctx.fill()

  // Perspective grid lines (depth cues)
  ctx.strokeStyle =
    freezeTimer > 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(23, 97, 255, 0.16)'
  ctx.lineWidth = S * 0.5
  for (let i = 1; i <= 6; i++) {
    const t = Math.pow(i / 6, 1.5)
    const y = (56 + t * (152 - 56)) * S
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(CANVAS_W, y)
    ctx.stroke()
  }

  // Drifting pixel fog near horizon
  const fogOffset = (elapsed * 10) % LOGICAL_W
  ctx.fillStyle =
    freezeTimer > 0 ? 'rgba(125, 211, 252, 0.12)' : 'rgba(148, 163, 184, 0.08)'
  for (let i = 0; i < 4; i++) {
    const fx = ((i * 92 + fogOffset) % (LOGICAL_W + 60)) - 30
    ctx.fillRect(fx * S, (54 + (i % 2) * 5) * S, 44 * S, 3 * S)
  }

  // Foreground barricade defense line
  const barY = 154 * S
  ctx.fillStyle = '#090d16'
  ctx.fillRect(0, barY, CANVAS_W, CANVAS_H - barY)
  ctx.fillStyle = freezeTimer > 0 ? '#38bdf8' : '#1761FF'
  ctx.fillRect(0, barY, CANVAS_W, S)
  // Hazard ticks on barricade
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  for (let x = 8; x < LOGICAL_W; x += 24) {
    ctx.fillRect(x * S, 156 * S, 10 * S, 2 * S)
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
  const { headline, typed, remaining } = getEnemyPromptDisplay(
    enemy,
    state.mode
  )
  const shakeX =
    enemy.mistypeShake > 0 ? Math.sin(enemy.mistypeShake * 70) * 6 : 0

  const cx = Math.round(x * CANVAS_SCALE + shakeX)
  const plateY = Math.round(y * CANVAS_SCALE + 14)

  const fontSize = enemy.kind === 'boss' ? 20 : 17
  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
  const typedW = ctx.measureText(typed).width
  const remW = ctx.measureText(remaining).width
  const textW = typedW + remW

  let headW = 0
  if (headline) {
    ctx.font = `600 14px system-ui, -apple-system, sans-serif`
    headW = ctx.measureText(headline).width
  }

  const padX = 12
  const boxW = Math.max(textW, headW) + padX * 2
  const hasBossBar = enemy.kind === 'boss'
  const boxH = (headline ? 46 : 30) + (hasBossBar ? 10 : 0)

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
        : enemy.kind === 'boss'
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

  // Optional Japanese Kanji/Kana headline
  if (headline) {
    ctx.font = `600 14px system-ui, -apple-system, sans-serif`
    ctx.fillStyle = '#cbd5e1'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(headline, clampedX, cursorY)
    cursorY += 18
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
