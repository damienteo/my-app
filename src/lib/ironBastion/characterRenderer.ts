import {
  LOWER_BODY_ANIMS,
  sampleAnimFrame,
  UPPER_BODY_ANIMS,
} from './animation'
import { getLoadedSprite } from './spriteAssets'
import type {
  BossState,
  ComradeState,
  EnemyState,
  LevelId,
  PlayerState,
  TankState,
} from './types'

/**
 * Clean abstraction for character rendering so procedural multi-part rigs can
 * be swapped for custom sprite sheets later without touching gameplay logic.
 */
export interface CharacterRenderer {
  drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    sx: number,
    sy: number,
    elapsedTime: number
  ): void
  drawEnemy(
    ctx: CanvasRenderingContext2D,
    enemy: EnemyState,
    level: LevelId,
    sx: number,
    sy: number,
    elapsedTime: number
  ): void
  drawBoss(
    ctx: CanvasRenderingContext2D,
    boss: BossState,
    level: LevelId,
    sx: number,
    sy: number,
    elapsedTime: number
  ): void
  drawTank(
    ctx: CanvasRenderingContext2D,
    tank: TankState,
    player: PlayerState,
    sx: number,
    sy: number,
    elapsedTime: number
  ): void
  drawComrade(
    ctx: CanvasRenderingContext2D,
    comrade: ComradeState,
    sx: number,
    sy: number,
    elapsedTime: number
  ): void
}

const OUTLINE = '#120d14'

function createBuffer(size: number): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
} | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false
  return { canvas, ctx }
}

/** Draw an outlined pixel rectangle (integer snapped) on the low-res buffer. */
function pxBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  highlight?: string
) {
  const rx = Math.round(x)
  const ry = Math.round(y)
  const rw = Math.round(w)
  const rh = Math.round(h)
  ctx.fillStyle = OUTLINE
  ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2)
  ctx.fillStyle = fill
  ctx.fillRect(rx, ry, rw, rh)
  if (highlight && rh >= 2) {
    ctx.fillStyle = highlight
    ctx.fillRect(rx, ry, rw, 1)
  }
}

/** Draw an articulated 2-segment limb (thigh + shin + boot/claw) cleanly. */
function drawLimb(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  angle: number,
  kneeBend: number,
  len1: number,
  len2: number,
  color1: string,
  color2: string,
  bootColor: string,
  thick = 4
) {
  const kneeX = hipX + Math.sin(angle) * len1
  const kneeY = hipY + Math.cos(angle) * len1
  const shinAngle = angle - kneeBend * 0.65
  const footX = kneeX + Math.sin(shinAngle) * len2
  const footY = kneeY + Math.cos(shinAngle) * len2

  // Thigh
  pxBox(
    ctx,
    (hipX + kneeX) / 2 - thick / 2,
    (hipY + kneeY) / 2 - len1 / 2,
    thick,
    len1,
    color1
  )
  // Shin / kneepad
  pxBox(
    ctx,
    (kneeX + footX) / 2 - thick / 2,
    (kneeY + footY) / 2 - len2 / 2,
    thick,
    len2,
    color2
  )
  // Boot / claw
  pxBox(ctx, footX - thick / 2, footY - 1, thick + 2, 3, bootColor)
}

/**
 * Procedural multi-part pixel-art renderer backed by low-res offscreen
 * canvases (48x48, 64x64, 96x96) scaled nearest-neighbor for crisp arcade art.
 */
export class ProceduralCharacterRenderer implements CharacterRenderer {
  private buf48: {
    canvas: HTMLCanvasElement
    ctx: CanvasRenderingContext2D
  } | null = null
  private buf64: {
    canvas: HTMLCanvasElement
    ctx: CanvasRenderingContext2D
  } | null = null
  private buf96: {
    canvas: HTMLCanvasElement
    ctx: CanvasRenderingContext2D
  } | null = null

  private getBuf(size: 48 | 64 | 96) {
    if (size === 48) {
      this.buf48 ??= createBuffer(48)
      return this.buf48
    }
    if (size === 64) {
      this.buf64 ??= createBuffer(64)
      return this.buf64
    }
    this.buf96 ??= createBuffer(96)
    return this.buf96
  }

  private blit(
    mainCtx: CanvasRenderingContext2D,
    buf: HTMLCanvasElement,
    anchorX: number,
    anchorY: number,
    drawSize: number,
    options?: {
      flipX?: boolean
      squashX?: number
      squashY?: number
      flash?: boolean
    }
  ) {
    mainCtx.save()
    mainCtx.imageSmoothingEnabled = false
    mainCtx.translate(Math.round(anchorX), Math.round(anchorY))
    const sx = (options?.squashX ?? 1) * (options?.flipX ? -1 : 1)
    const sy = options?.squashY ?? 1
    mainCtx.scale(sx, sy)
    if (options?.flash) {
      mainCtx.filter = 'brightness(3.2) contrast(1.2)'
    }
    mainCtx.drawImage(buf, -drawSize / 2, -drawSize, drawSize, drawSize)
    mainCtx.restore()
  }

  // -------------------------------------------------------------------------
  // DECOUPLED UPPER/LOWER BODY PLAYER TROOPER (48x48 offscreen rig)
  // -------------------------------------------------------------------------
  drawPlayer(
    mainCtx: CanvasRenderingContext2D,
    p: PlayerState,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    if (p.inTankId !== null) return
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) return

    const buf = this.getBuf(48)
    if (!buf) return
    const { canvas, ctx } = buf
    ctx.clearRect(0, 0, 48, 48)

    const lower = sampleAnimFrame(
      LOWER_BODY_ANIMS[p.lowerState],
      p.lowerAnimTime,
      p.lowerState !== 'land' && p.lowerState !== 'jump'
    )
    const upper = sampleAnimFrame(
      UPPER_BODY_ANIMS[p.upperState],
      p.upperAnimTime,
      p.upperState === 'idle'
    )

    const hipX = 22
    const hipY = 33 + (p.crouching ? 5 : 0)

    // 1. LOWER BODY LAYER (independent legs: idle, 6-frame run, jump, fall, land, crouch)
    drawLimb(
      ctx,
      hipX - 2,
      hipY,
      lower.leftLegAngle,
      lower.kneeBend,
      6,
      6,
      '#7d6844',
      '#435c37',
      '#1f1a18',
      4
    )
    drawLimb(
      ctx,
      hipX + 2,
      hipY,
      lower.rightLegAngle,
      lower.kneeBend,
      6,
      6,
      '#ad9467',
      '#49663c',
      '#2c2522',
      4
    )

    // 2. SECONDARY-DRAG SCARF / PURITY RIBBON (trails behind movement & flutters)
    const torsoX = hipX + lower.torsoOffsetX + Math.round(upper.recoilX * 0.4)
    const torsoY = hipY - 12 + lower.torsoOffsetY
    const flutter = Math.sin(elapsedTime * 15) * 2
    const drag = Math.max(-7, Math.min(7, p.scarfDrag))
    pxBox(
      ctx,
      torsoX - 10 + drag * 0.5,
      torsoY + 1 + flutter * 0.5,
      6,
      3,
      '#991b1b',
      '#ef4444'
    )
    pxBox(ctx, torsoX - 14 + drag, torsoY + 3 + flutter, 5, 2, '#7f1d1d')

    // 3. DECOUPLED UPPER BODY LAYER (backpack, torso, head, aiming arms & weapon)
    // Field backpack
    pxBox(ctx, torsoX - 8, torsoY + 1, 5, 10, '#5c4b32', '#8a724d')

    // Flak armor torso & belt pouches
    pxBox(ctx, torsoX - 4, torsoY, 10, 11, '#435c37', '#688a55')
    pxBox(ctx, torsoX - 4, torsoY + 9, 10, 3, '#3b322e', '#7d6844')
    // Shoulder pauldron
    pxBox(ctx, torsoX - 3, torsoY + 1, 5, 4, '#2e4228', '#688a55')

    // Head + steel trench helmet + white brow emblem + expressive eyes
    const headY = torsoY - 9 + lower.headOffsetY
    pxBox(ctx, torsoX - 3, headY + 3, 8, 6, '#d99c6e', '#f0be95')
    // Eyes & grit expression
    ctx.fillStyle = '#1c1917'
    ctx.fillRect(Math.round(torsoX + 2), Math.round(headY + 5), 2, 1)
    ctx.fillRect(Math.round(torsoX + 1), Math.round(headY + 7), 3, 1)
    // Steel dome helmet
    pxBox(ctx, torsoX - 5, headY - 1, 12, 5, '#3b5231', '#658352')
    // White brow emblem
    ctx.fillStyle = '#f1f5f9'
    ctx.fillRect(Math.round(torsoX + 1), Math.round(headY + 1), 4, 1)

    // Articulated Weapon & Arms (rotates smoothly to aimElevation, independent of legs!)
    const shoulderX = torsoX + 2
    const shoulderY = torsoY + 5 + upper.armLiftY
    const recoil = upper.recoilX - p.recoilOffset

    ctx.save()
    ctx.translate(Math.round(shoulderX), Math.round(shoulderY))

    if (p.upperState === 'grenade') {
      // Grenade throw arc
      const throwAng = -1.4 + upper.throwPhase * 1.6
      ctx.rotate(throwAng)
      pxBox(ctx, 0, -2, 8, 3, '#ad9467')
      pxBox(ctx, 7, -3, 4, 4, '#4d7c0f', '#a3e635')
    } else {
      ctx.rotate(p.aimElevation)
      const weaponColor =
        p.weapon === 'heavy'
          ? '#ca8a04'
          : p.weapon === 'thermic'
            ? '#ea580c'
            : p.weapon === 'rocket'
              ? '#b91c1c'
              : '#435c37'
      const weaponHi =
        p.weapon === 'heavy'
          ? '#fde047'
          : p.weapon === 'thermic'
            ? '#fdba74'
            : p.weapon === 'rocket'
              ? '#fca5a5'
              : '#658352'

      // Forearm & gloved hands
      pxBox(ctx, -1 + recoil * 0.5, -1, 7, 3, '#ad9467', '#cfb685')
      // Chunky weapon chassis + barrel
      const gunLen = p.weapon === 'heavy' ? 16 : p.weapon === 'rocket' ? 15 : 13
      pxBox(ctx, 2 + recoil, -3, gunLen - 3, 5, weaponColor, weaponHi)
      pxBox(ctx, gunLen - 2 + recoil, -2, 5, 3, '#475569', '#cbd5e1')

      // Bayonet blade lunge during melee state
      if (p.upperState === 'melee' && upper.slashPhase > 0.2) {
        pxBox(
          ctx,
          gunLen + 1 + upper.slashPhase * 5,
          -2,
          7,
          2,
          '#e2e8f0',
          '#ffffff'
        )
      }
    }
    ctx.restore()

    this.blit(mainCtx, canvas, sx + p.width / 2, sy + p.height + 2, 40, {
      flipX: p.facing === -1,
      squashX: p.squashX,
      squashY: p.squashY,
    })
  }

  // -------------------------------------------------------------------------
  // ARTICULATED LEVEL 1 (SWARM) & LEVEL 2 (APOSTATE LEGION) ENEMIES
  // -------------------------------------------------------------------------
  drawEnemy(
    mainCtx: CanvasRenderingContext2D,
    e: EnemyState,
    level: LevelId,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    if (!e.alive) return
    const flash = e.hitFlash > 0

    if (level === 2) {
      this.drawLevel2Enemy(mainCtx, e, sx, sy, elapsedTime, flash)
      return
    }
    this.drawLevel1Enemy(mainCtx, e, sx, sy, elapsedTime, flash)
  }

  private drawLevel1Enemy(
    mainCtx: CanvasRenderingContext2D,
    e: EnemyState,
    sx: number,
    sy: number,
    elapsedTime: number,
    flash: boolean
  ) {
    if (e.type === 'skitterer') {
      const buf = this.getBuf(48)
      if (!buf) return
      const { canvas, ctx } = buf
      ctx.clearRect(0, 0, 48, 48)

      const stride = Math.sin(e.animTime * 15)
      const bob = Math.abs(stride) * 3
      // Articulated raptor legs
      drawLimb(
        ctx,
        20,
        34 - bob,
        stride * 0.75,
        0.5,
        5,
        5,
        '#d6c4bc',
        '#b09895',
        '#19141f',
        3
      )
      drawLimb(
        ctx,
        28,
        34 - bob,
        -stride * 0.75,
        0.5,
        5,
        5,
        '#e8d8d0',
        '#b09895',
        '#19141f',
        3
      )
      // Whipping spiked tail
      const tailWag = Math.sin(e.animTime * 16) * 3
      pxBox(ctx, 32, 26 - bob + tailWag * 0.5, 8, 3, '#6b277d', '#ad5bc2')
      pxBox(ctx, 39, 24 - bob + tailWag, 5, 2, '#e8d8d0')
      // Hunched ivory torso + ridged plum carapace
      pxBox(ctx, 16, 25 - bob, 16, 8, '#e8d8d0', '#fcf5ef')
      pxBox(ctx, 15, 21 - bob, 18, 6, '#581c87', '#a855f7')
      // Snapping head + yellow eye + scything claws
      pxBox(ctx, 9, 22 - bob, 9, 7, '#e8d8d0', '#fcf5ef')
      pxBox(ctx, 8, 20 - bob, 10, 4, '#4c1d95', '#a855f7')
      ctx.fillStyle = '#facc15'
      ctx.fillRect(11, Math.round(24 - bob), 2, 2)
      pxBox(ctx, 7, 30 - bob + stride * 2, 6, 3, '#19141f', '#483f54')

      this.blit(mainCtx, canvas, sx + e.width / 2, sy + e.height + 2, 34, {
        flipX: e.facing === 1,
        flash,
      })
    } else if (e.type === 'spitter') {
      const buf = this.getBuf(48)
      if (!buf) return
      const { canvas, ctx } = buf
      ctx.clearRect(0, 0, 48, 48)

      const breath = Math.sin(e.animTime * 5) * 1.5
      drawLimb(ctx, 22, 35, -0.2, 0.4, 5, 5, '#d6c4bc', '#6b277d', '#19141f', 3)
      drawLimb(ctx, 27, 35, 0.2, 0.4, 5, 5, '#e8d8d0', '#6b277d', '#19141f', 3)
      pxBox(ctx, 18, 22 + breath, 12, 13, '#e8d8d0', '#fcf5ef')
      pxBox(ctx, 19, 17 + breath, 12, 9, '#4c1d95', '#9333ea')
      // Glowing toxic-green bio-cannon arm
      pxBox(ctx, 8, 25 + breath, 12, 5, '#3f6212', '#84cc16')
      ctx.fillStyle = '#ecfccb'
      ctx.fillRect(10, Math.round(26 + breath), 6, 2)

      this.blit(mainCtx, canvas, sx + e.width / 2, sy + e.height + 2, 36, {
        flipX: e.facing === 1,
        flash,
      })
    } else if (e.type === 'brute') {
      const buf = this.getBuf(64)
      if (!buf) return
      const { canvas, ctx } = buf
      ctx.clearRect(0, 0, 64, 64)

      const stride = Math.sin(e.animTime * 7)
      const bob = Math.abs(stride) * 2.5
      drawLimb(
        ctx,
        26,
        46 - bob,
        stride * 0.55,
        0.4,
        7,
        7,
        '#6b277d',
        '#d6c4bc',
        '#19141f',
        6
      )
      drawLimb(
        ctx,
        38,
        46 - bob,
        -stride * 0.55,
        0.4,
        7,
        7,
        '#6b277d',
        '#e8d8d0',
        '#19141f',
        6
      )
      // Hulking ivory torso + massive horned plum carapace
      pxBox(ctx, 20, 22 - bob, 24, 24, '#e6d4cb', '#fcf5ef')
      pxBox(ctx, 17, 13 - bob, 30, 15, '#4c1d95', '#9333ea')
      // Horn crest
      pxBox(ctx, 18, 7 - bob, 6, 8, '#7e22ce', '#c084fc')
      // Fierce red eye
      ctx.fillStyle = '#ef4444'
      ctx.fillRect(21, Math.round(23 - bob), 4, 2)
      // Swinging black scything talons
      const armSwing = Math.sin(e.animTime * 7) * 4
      pxBox(ctx, 10, 27 - bob + armSwing, 12, 5, '#e6d4cb')
      pxBox(ctx, 4, 30 - bob + armSwing, 9, 8, '#19141f', '#483f54')

      this.blit(mainCtx, canvas, sx + e.width / 2, sy + e.height + 2, 52, {
        flipX: e.facing === 1,
        flash,
      })
      this.drawMiniHpBar(mainCtx, sx, sy - 10, e.width, e.hp / e.maxHp)
    } else {
      // Spore Pod
      const buf = this.getBuf(48)
      if (!buf) return
      const { canvas, ctx } = buf
      ctx.clearRect(0, 0, 48, 48)
      const pulse = Math.sin(elapsedTime * 6 + e.id) * 1.5
      pxBox(ctx, 14, 24 - pulse, 20, 18 + pulse, '#3b154d', '#7e22ce')
      pxBox(ctx, 17, 16 - pulse, 14, 10, '#4d7c0f', '#a3e635')
      ctx.fillStyle = '#ecfccb'
      ctx.fillRect(20, Math.round(18 - pulse), 6, 4)

      this.blit(mainCtx, canvas, sx + e.width / 2, sy + e.height + 2, 38, {
        flash,
      })
    }
  }

  private drawLevel2Enemy(
    mainCtx: CanvasRenderingContext2D,
    e: EnemyState,
    sx: number,
    sy: number,
    elapsedTime: number,
    flash: boolean
  ) {
    if (e.type === 'skitterer') {
      // Ash Zealot Charger (Cultist in horned skull-mask + iron cleaver!)
      const buf = this.getBuf(48)
      if (!buf) return
      const { canvas, ctx } = buf
      ctx.clearRect(0, 0, 48, 48)

      const stride = Math.sin(e.animTime * 14)
      const bob = Math.abs(stride) * 2.5
      drawLimb(
        ctx,
        21,
        34 - bob,
        stride * 0.7,
        0.4,
        5,
        5,
        '#3f3f46',
        '#27272a',
        '#18181b',
        3
      )
      drawLimb(
        ctx,
        26,
        34 - bob,
        -stride * 0.7,
        0.4,
        5,
        5,
        '#52525b',
        '#27272a',
        '#18181b',
        3
      )
      // Tattered crimson loincloth with drag
      pxBox(ctx, 22, 31 - bob, 7, 6, '#7f1d1d', '#dc2626')
      // Bare/strapped torso + spiked shoulder pad
      pxBox(ctx, 19, 21 - bob, 10, 11, '#c7875c', '#ebb386')
      pxBox(ctx, 25, 20 - bob, 6, 5, '#27272a', '#71717a')
      // Horned skull-mask head
      pxBox(ctx, 19, 13 - bob, 9, 8, '#e7e5e4', '#ffffff')
      pxBox(ctx, 18, 9 - bob, 2, 5, '#a8a29e')
      pxBox(ctx, 26, 9 - bob, 2, 5, '#a8a29e')
      ctx.fillStyle = '#09090b'
      ctx.fillRect(20, Math.round(16 - bob), 2, 2)
      ctx.fillRect(24, Math.round(16 - bob), 2, 2)
      // Raised notched iron cleaver
      const chop = Math.sin(e.animTime * 14) * 3
      pxBox(ctx, 10, 17 - bob + chop, 10, 4, '#64748b', '#e2e8f0')

      this.blit(mainCtx, canvas, sx + e.width / 2, sy + e.height + 2, 38, {
        flipX: e.facing === 1,
        flash,
      })
    } else if (e.type === 'spitter') {
      // Ash Zealot Gunner (Hooded crimson cultist with boxy autogun)
      const buf = this.getBuf(48)
      if (!buf) return
      const { canvas, ctx } = buf
      ctx.clearRect(0, 0, 48, 48)

      const breath = Math.sin(e.animTime * 4)
      drawLimb(
        ctx,
        22,
        34,
        -0.15,
        0.2,
        5,
        5,
        '#27272a',
        '#18181b',
        '#09090b',
        3
      )
      drawLimb(ctx, 26, 34, 0.15, 0.2, 5, 5, '#3f3f46', '#18181b', '#09090b', 3)
      // Tattered crimson cloak & hood
      pxBox(ctx, 18, 20 + breath, 12, 14, '#7f1d1d', '#b91c1c')
      pxBox(ctx, 19, 13 + breath, 10, 8, '#450a0a', '#991b1b')
      // Skull faceplate
      pxBox(ctx, 19, 15 + breath, 5, 5, '#d6d3d1')
      // Boxy autogun
      pxBox(ctx, 8, 23 + breath, 12, 4, '#334155', '#94a3b8')

      this.blit(mainCtx, canvas, sx + e.width / 2, sy + e.height + 2, 38, {
        flipX: e.facing === 1,
        flash,
      })
    } else if (e.type === 'brute') {
      // Traitor Legionnaire (Horned obsidian & gold heavy power-armored marine!)
      const buf = this.getBuf(64)
      if (!buf) return
      const { canvas, ctx } = buf
      ctx.clearRect(0, 0, 64, 64)

      const stride = Math.sin(e.animTime * 6)
      const bob = Math.abs(stride) * 2
      // Heavy greaves with gold trim
      drawLimb(
        ctx,
        26,
        46 - bob,
        stride * 0.5,
        0.3,
        7,
        7,
        '#18181b',
        '#ca8a04',
        '#09090b',
        6
      )
      drawLimb(
        ctx,
        37,
        46 - bob,
        -stride * 0.5,
        0.3,
        7,
        7,
        '#27272a',
        '#ca8a04',
        '#09090b',
        6
      )
      // Flowing crimson tabard
      pxBox(ctx, 29, 40 - bob, 7, 10, '#991b1b', '#ef4444')
      // Massive spiked power pack & obsidian-gold breastplate
      pxBox(ctx, 38, 18 - bob, 8, 15, '#27272a', '#71717a')
      pxBox(ctx, 21, 20 - bob, 20, 22, '#18181b', '#eab308')
      // Huge spiked pauldrons
      pxBox(ctx, 17, 18 - bob, 9, 9, '#27272a', '#eab308')
      pxBox(ctx, 36, 18 - bob, 9, 9, '#27272a', '#eab308')
      // Horned helmet + glowing crimson lenses
      pxBox(ctx, 25, 11 - bob, 11, 9, '#27272a', '#52525b')
      pxBox(ctx, 22, 5 - bob, 3, 7, '#e7e5e4', '#ffffff')
      pxBox(ctx, 35, 5 - bob, 3, 7, '#e7e5e4', '#ffffff')
      ctx.fillStyle = '#ef4444'
      ctx.fillRect(26, Math.round(15 - bob), 5, 2)
      // Heavy bolt rifle & crimson chainsword
      pxBox(ctx, 8, 26 - bob, 16, 6, '#334155', '#cbd5e1')
      pxBox(ctx, 10, 34 - bob, 14, 4, '#991b1b', '#f87171')

      this.blit(mainCtx, canvas, sx + e.width / 2, sy + e.height + 2, 54, {
        flipX: e.facing === 1,
        flash,
      })
      this.drawMiniHpBar(mainCtx, sx, sy - 10, e.width, e.hp / e.maxHp)
    } else {
      // Warp Brazier Shrine
      const buf = this.getBuf(48)
      if (!buf) return
      const { canvas, ctx } = buf
      ctx.clearRect(0, 0, 48, 48)
      const flick = Math.sin(elapsedTime * 12 + e.id) * 2
      pxBox(ctx, 14, 28, 20, 14, '#27272a', '#ca8a04')
      pxBox(ctx, 17, 16 - flick, 14, 13 + flick, '#dc2626', '#facc15')

      this.blit(mainCtx, canvas, sx + e.width / 2, sy + e.height + 2, 38, {
        flash,
      })
    }
  }

  // -------------------------------------------------------------------------
  // MULTI-PART ARTICULATED BOSSES (96x96 offscreen rig)
  // -------------------------------------------------------------------------
  drawBoss(
    mainCtx: CanvasRenderingContext2D,
    boss: BossState,
    level: LevelId,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    if (!boss.active || boss.defeated) return
    const buf = this.getBuf(96)
    if (!buf) return
    const { canvas, ctx } = buf
    ctx.clearRect(0, 0, 96, 96)

    const enraged = boss.phase === 2
    const breath = Math.sin(boss.animTime * (enraged ? 9 : 5)) * 2
    const stride = Math.abs(boss.vx) > 10 ? Math.sin(boss.animTime * 10) : 0

    if (boss.state === 'charge_windup') {
      mainCtx.fillStyle = 'rgba(239, 68, 68, 0.25)'
      mainCtx.fillRect(sx - 8, sy - 6, boss.width + 16, boss.height + 10)
    }

    if (level === 2) {
      // LEVEL 2 BOSS: IRON ABOMINATION (Crimson-and-Brass Corrupted Dreadnought!)
      const hull = enraged ? '#b91c1c' : '#7f1d1d'
      const trim = enraged ? '#fde047' : '#ca8a04'

      // Heavy stomping piston legs
      drawLimb(
        ctx,
        36,
        68,
        stride * 0.45,
        0.35,
        11,
        11,
        hull,
        trim,
        '#18181b',
        9
      )
      drawLimb(
        ctx,
        58,
        68,
        -stride * 0.45,
        0.35,
        11,
        11,
        hull,
        trim,
        '#18181b',
        9
      )

      // Exhaust stacks on back
      pxBox(ctx, 36, 12 + breath, 7, 14, '#27272a', '#71717a')
      pxBox(ctx, 52, 12 + breath, 7, 14, '#27272a', '#71717a')

      // Massive armored sarcophagus hull + brass trim + horned maw
      pxBox(ctx, 26, 22 + breath, 44, 42, hull, trim)
      pxBox(ctx, 32, 28 + breath, 32, 16, '#18181b', '#52525b')
      // Glowing furnace core eyes / vents
      ctx.fillStyle = enraged ? '#fef08a' : '#f97316'
      ctx.fillRect(38, Math.round(33 + breath), 16, 6)
      // Horns flanking faceplate
      pxBox(ctx, 27, 14 + breath, 5, 12, '#e7e5e4')
      pxBox(ctx, 64, 14 + breath, 5, 12, '#e7e5e4')

      // Left arm: Twin Rotary Autocannon
      pxBox(ctx, 6, 36 + breath, 22, 10, '#334155', '#94a3b8')
      pxBox(ctx, 2, 34 + breath, 8, 5, '#475569', '#e2e8f0')
      pxBox(ctx, 2, 42 + breath, 8, 5, '#475569', '#e2e8f0')

      // Right arm: Writhing metallic scourge tentacles
      const whip = Math.sin(elapsedTime * 11) * 5
      pxBox(ctx, 68, 34 + breath, 12, 6, '#3f3f46', '#a1a1aa')
      pxBox(ctx, 76, 30 + breath + whip, 12, 4, '#52525b', '#e4e4e7')
      pxBox(ctx, 78, 42 + breath - whip, 12, 4, '#52525b', '#e4e4e7')
    } else {
      // LEVEL 1 BOSS: DREAD CARAPACE (4-Armed Biomechanical Tyrant!)
      const chitin = enraged ? '#991b1b' : '#4c1d95'
      const chitinHi = enraged ? '#ef4444' : '#a855f7'

      drawLimb(
        ctx,
        38,
        68,
        stride * 0.5,
        0.4,
        11,
        11,
        chitin,
        '#e6d4cb',
        '#19141f',
        8
      )
      drawLimb(
        ctx,
        56,
        68,
        -stride * 0.5,
        0.4,
        11,
        11,
        chitin,
        '#e6d4cb',
        '#19141f',
        8
      )
      // Barbed tail
      pxBox(ctx, 62, 58 + breath, 18, 6, '#e6d4cb', chitin)
      // Ribbed bone torso + glowing bio-core
      pxBox(ctx, 30, 26 + breath, 36, 40, '#e6d4cb', '#fcf5ef')
      pxBox(
        ctx,
        41,
        38 + breath,
        14,
        14,
        enraged ? '#ea580c' : '#4d7c0f',
        enraged ? '#fef08a' : '#bef264'
      )
      // Sweeping horned crown & armored pauldrons
      pxBox(ctx, 24, 18 + breath, 48, 16, chitin, chitinHi)
      pxBox(ctx, 32, 6 + breath, 8, 16, chitin, chitinHi)
      pxBox(ctx, 54, 8 + breath, 8, 14, chitin, chitinHi)
      // Roaring fanged maw
      pxBox(ctx, 28, 22 + breath, 16, 10, '#fcf5ef')
      ctx.fillStyle = '#fde047'
      ctx.fillRect(31, Math.round(24 + breath), 5, 2)
      // Curved black scythe-talons + whipping bone-lash
      const slash = Math.sin(elapsedTime * 9) * 5
      pxBox(ctx, 10, 32 + breath + slash, 18, 7, '#19141f', '#483f54')
      pxBox(ctx, 6, 48 + breath - slash, 22, 4, '#d6c4bc', '#fcf5ef')
    }

    this.blit(mainCtx, canvas, sx + boss.width / 2, sy + boss.height + 2, 96, {
      flipX: boss.facing === 1,
      flash: boss.hitFlash > 0,
    })
  }

  // -------------------------------------------------------------------------
  // ARTICULATED BASTION TANKETTE (64x64 offscreen rig)
  // -------------------------------------------------------------------------
  drawTank(
    mainCtx: CanvasRenderingContext2D,
    tank: TankState,
    player: PlayerState,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    if (tank.destroyed) return
    const buf = this.getBuf(64)
    if (!buf) return
    const { canvas, ctx } = buf
    ctx.clearRect(0, 0, 64, 64)

    const bounce =
      Math.abs(tank.vx) > 2 ? Math.sin(tank.treadPhase * 1.6) * 1.5 : 0
    const recoil = Math.round(tank.recoil)

    // Caterpillar treads + rolling spoked wheels
    pxBox(ctx, 10, 44, 44, 12, '#18181b', '#3f3f46')
    const wheelShift = Math.floor(tank.treadPhase) % 2
    for (let wx = 14; wx <= 44; wx += 10) {
      pxBox(ctx, wx + wheelShift, 47, 6, 6, '#475569', '#94a3b8')
    }
    // Chunky riveted hull + olive armor + gold insignia
    pxBox(ctx, 12, 32 + bounce, 40, 14, '#334155', '#64748b')
    pxBox(ctx, 16, 36 + bounce, 32, 4, '#435c37', '#658352')
    pxBox(ctx, 27, 35 + bounce, 10, 6, '#ca8a04', '#fde047')
    // Rounded SV-001 dome turret + glowing amber spotlight
    pxBox(ctx, 18, 20 + bounce, 26, 14, '#475569', '#94a3b8')
    pxBox(
      ctx,
      36,
      17 + bounce,
      6,
      5,
      tank.occupied ? '#f59e0b' : '#475569',
      '#fef08a'
    )
    // Rear exhaust pipes
    pxBox(ctx, 11, 22 + bounce, 5, 10, '#3f3f46', '#71717a')
    // Stubby Siege Cannon with recoil
    pxBox(ctx, 42 - recoil, 25 + bounce, 16, 7, '#475569', '#cbd5e1')

    // Smoothly rotating top stubber barrel
    ctx.save()
    ctx.translate(32, Math.round(20 + bounce))
    ctx.rotate(tank.turretElevation)
    pxBox(ctx, 2, -2, 13, 3, '#64748b', '#e2e8f0')
    ctx.restore()

    this.blit(mainCtx, canvas, sx + tank.width / 2, sy + tank.height + 2, 60, {
      flipX: tank.facing === -1,
      flash: tank.hitFlash > 0,
    })

    if (
      !tank.occupied &&
      player.inTankId === null &&
      Math.abs(tank.x + tank.width / 2 - (player.x + player.width / 2)) < 68
    ) {
      const pulse = Math.floor(elapsedTime * 4) % 2 === 0
      mainCtx.fillStyle = '#09090b'
      mainCtx.font = 'bold 8px monospace'
      mainCtx.fillText('[E] BOARD', sx + 7, sy - 2)
      mainCtx.fillStyle = pulse ? '#38bdf8' : '#e0f2fe'
      mainCtx.fillText('[E] BOARD', sx + 6, sy - 3)
    }
  }

  // -------------------------------------------------------------------------
  // ARTICULATED RESCUED COMRADE (Metal Slug Bearded POW!)
  // -------------------------------------------------------------------------
  drawComrade(
    mainCtx: CanvasRenderingContext2D,
    c: ComradeState,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    if (c.gone) return
    const buf = this.getBuf(48)
    if (!buf) return
    const { canvas, ctx } = buf
    ctx.clearRect(0, 0, 48, 48)

    const running = c.freed && c.saluteTimer <= 0
    const stride = running ? Math.sin(elapsedTime * 16) * 0.7 : 0
    const breath = !running ? Math.sin(elapsedTime * 4) : 0

    drawLimb(ctx, 21, 33, stride, 0.3, 5, 5, '#ad9467', '#7d6844', '#1f1a18', 3)
    drawLimb(
      ctx,
      26,
      33,
      -stride,
      0.3,
      5,
      5,
      '#cfb685',
      '#7d6844',
      '#2c2522',
      3
    )
    // Torn olive vest
    pxBox(ctx, 19, 21 + breath, 10, 12, '#435c37', '#658352')
    // Golden-brown beard & messy hair
    pxBox(ctx, 19, 12 + breath, 10, 9, '#d99c6e', '#f0be95')
    pxBox(ctx, 18, 10 + breath, 11, 5, '#b45309', '#f59e0b')
    pxBox(ctx, 20, 17 + breath, 9, 5, '#d97706', '#fbbf24')

    if (!c.freed) {
      pxBox(ctx, 18, 25 + breath, 12, 2, '#92400e', '#f59e0b')
      pxBox(ctx, 18, 29 + breath, 12, 2, '#92400e', '#f59e0b')
    } else if (c.saluteTimer > 0) {
      // Energetic salute arm!
      pxBox(ctx, 28, 13 + breath, 4, 8, '#d99c6e', '#f0be95')
    }

    this.blit(mainCtx, canvas, sx + 8, sy + 24 + 2, 36, {
      flipX: running,
    })

    if (!c.freed && Math.floor(elapsedTime * 3) % 2 === 0) {
      mainCtx.fillStyle = '#09090b'
      mainCtx.font = 'bold 7px monospace'
      mainCtx.fillText('HELP!', sx - 3, sy - 6)
      mainCtx.fillStyle = '#fde047'
      mainCtx.fillText('HELP!', sx - 4, sy - 7)
    }
  }

  private drawMiniHpBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    ratio: number
  ) {
    ctx.fillStyle = '#09090b'
    ctx.fillRect(x, y, w, 5)
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(x + 1, y + 1, Math.max(0, Math.round((w - 2) * ratio)), 3)
  }
}

const SHEET_CELL = 64
const SHEET_BASELINE_Y = 62
const BOSS_CELL = 96
const BOSS_BASELINE_Y = 93

// Measured leg waist heights (in 64px cell coords) from sprites_manifest.json
const LEG_WAIST_RUN = [33, 31, 33, 32, 31, 32]
const LEG_WAIST_IDLE = 31
const LEG_WAIST_JUMP = 31
const LEG_WAIST_FALL = 34
const LEG_WAIST_LAND = 27
const LEG_WAIST_CROUCH = 21
const WAIST_OVERLAP_PX = 9

/**
 * Full sprite-sheet implementation of `CharacterRenderer`:
 * - Option A 2-Layer Decoupled Player (independent Legs + Torso/Weapon compositing
 *   from `player_sheet.png`, supporting all 5 aim angles including straight-down,
 *   plus Heavy Minigun visual swap)
 * - Level 1 Alien Swarm & Comrade POW (`swarm_sheet.png`)
 * - Level 2 Apostate Legion & Bastion Tankette (`heretics_sheet.png`)
 * - Level 1 & Level 2 Bosses (`bosses_sheet.png`, 96x96 cells)
 * Falls back cleanly to `ProceduralCharacterRenderer` while images are loading.
 */
export class SpriteSheetCharacterRenderer extends ProceduralCharacterRenderer {
  private drawSheetFrame(
    ctx: CanvasRenderingContext2D,
    sheet: HTMLImageElement,
    col: number,
    row: number,
    anchorX: number,
    anchorY: number,
    drawSize: number,
    options?: {
      cellSize?: number
      baselineY?: number
      flipX?: boolean
      squashX?: number
      squashY?: number
      flash?: boolean
    }
  ) {
    const cellSize = options?.cellSize ?? SHEET_CELL
    const baselineY = options?.baselineY ?? SHEET_BASELINE_Y
    const scale = drawSize / cellSize
    const offsetY = Math.round(baselineY * scale)
    const halfW = Math.round(drawSize / 2)

    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.translate(Math.round(anchorX), Math.round(anchorY))
    const sx = (options?.squashX ?? 1) * (options?.flipX ? -1 : 1)
    const sy = options?.squashY ?? 1
    ctx.scale(sx, sy)
    if (options?.flash) {
      ctx.filter = 'brightness(2.8) contrast(1.15)'
    }
    ctx.drawImage(
      sheet,
      col * cellSize,
      row * cellSize,
      cellSize,
      cellSize,
      -halfW,
      -offsetY,
      Math.round(drawSize),
      Math.round(drawSize)
    )
    ctx.restore()
  }

  private drawBoardPrompt(
    ctx: CanvasRenderingContext2D,
    tank: TankState,
    player: PlayerState,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    // Low-HP billowing dark smoke & crackling sparks overlay (<= 2 HP or <= 30% armor)
    if (
      !tank.destroyed &&
      tank.hp > 0 &&
      tank.hp <= Math.max(2, Math.ceil(tank.maxHp * 0.25))
    ) {
      const dmgSheet = getLoadedSprite('powSaluteVehDamageSheet')
      if (dmgSheet) {
        const smokeCol = 2 + (Math.floor(elapsedTime * 7 + tank.id) % 2)
        const bobY = Math.round(Math.sin(elapsedTime * 9 + tank.id) * 1.5)
        this.drawSheetFrame(
          ctx,
          dmgSheet,
          smokeCol,
          0,
          sx + tank.width * 0.5 - tank.facing * 6,
          sy + 12 + bobY,
          36,
          { flipX: tank.facing === -1, baselineY: 59 }
        )
      }
    }

    if (
      !tank.occupied &&
      player.inTankId === null &&
      Math.abs(tank.x + tank.width / 2 - (player.x + player.width / 2)) < 68
    ) {
      const pulse = Math.floor(elapsedTime * 4) % 2 === 0
      ctx.fillStyle = '#09090b'
      ctx.font = 'bold 8px monospace'
      ctx.fillText('[E] BOARD', sx + 7, sy - 2)
      ctx.fillStyle = pulse ? '#38bdf8' : '#e0f2fe'
      ctx.fillText('[E] BOARD', sx + 6, sy - 3)
    }
  }

  private drawEnemyHpBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    ratio: number
  ) {
    ctx.fillStyle = '#09090b'
    ctx.fillRect(x, y, w, 5)
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(x + 1, y + 1, Math.max(0, Math.round((w - 2) * ratio)), 3)
  }

  // -------------------------------------------------------------------------
  // OPTION A: 2-LAYER DECOUPLED PLAYER (LEGS + TORSO/WEAPON)
  // -------------------------------------------------------------------------
  override drawPlayer(
    mainCtx: CanvasRenderingContext2D,
    p: PlayerState,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    if (p.inTankId !== null) return
    const sheet = getLoadedSprite('playerSheet')
    if (!sheet) {
      super.drawPlayer(mainCtx, p, sx, sy, elapsedTime)
      return
    }
    if (
      p.hp > 0 &&
      p.invulnTimer > 0 &&
      Math.floor(p.invulnTimer * 16) % 2 === 0
    ) {
      return
    }

    const drawSize = 46
    const scale = drawSize / SHEET_CELL
    const anchorX = sx + p.width / 2
    const anchorY = sy + p.height
    const flipX = p.facing === -1

    const airDeathSheet = getLoadedSprite('playerAirDeathSheet')

    // 1. Full-body override states (Death, Hit/Flinch, Airborne PULSE, Crouch-Shoot forward)
    // All use canonical bare-faced trooper frames so no state ever pops a gas mask!
    if (p.hp <= 0) {
      if (airDeathSheet) {
        // 3-frame bare-faced death collapse (`player_air_death_sheet.webp` Col 5..7)
        const dCol = 5 + Math.min(2, Math.floor(p.lowerAnimTime * 7))
        this.drawSheetFrame(
          mainCtx,
          airDeathSheet,
          dCol,
          0,
          anchorX,
          anchorY,
          drawSize,
          { flipX, baselineY: 59 }
        )
      } else {
        this.drawSheetFrame(mainCtx, sheet, 7, 1, anchorX, anchorY, drawSize, {
          flipX,
        })
      }
      return
    }
    if (p.invulnTimer > 0.85) {
      const col = p.invulnTimer > 1.05 ? 4 : 5
      this.drawSheetFrame(mainCtx, sheet, col, 1, anchorX, anchorY, drawSize, {
        flipX,
        squashX: p.squashX,
        squashY: p.squashY,
      })
      return
    }
    const extraSheet = getLoadedSprite('playerExtraSheet')
    const plasmaFullSheet = getLoadedSprite('playerPlasmaFullSheet')
    const meleeGrenadeSheet = getLoadedSprite('playerMeleeGrenadeSheet')
    const weaponsExtraSheet = getLoadedSprite('playerWeaponsExtraSheet')
    const firingNow = p.upperState === 'shoot' || p.muzzleFlashTimer > 0

    // Dedicated 6-frame bare-faced melee slash (Row 0) & grenade throw (Row 1)
    if (
      meleeGrenadeSheet &&
      (p.upperState === 'melee' || p.upperState === 'grenade')
    ) {
      const isMelee = p.upperState === 'melee'
      const dur = isMelee ? 0.22 : 0.34
      const prog = Math.max(0, Math.min(0.999, p.upperAnimTime / dur))
      const col = Math.min(5, Math.floor(prog * 6))
      this.drawSheetFrame(
        mainCtx,
        meleeGrenadeSheet,
        col,
        isMelee ? 0 : 1,
        anchorX,
        anchorY,
        drawSize,
        { flipX, baselineY: 59, squashX: p.squashX, squashY: p.squashY }
      )
      return
    }

    // Dedicated bare-faced 8-angle full-body Siege Rocket poses (`playerWeaponsExtraSheet` Row 1)
    // when stationary, crouching, or airborne (running still uses decoupled 2-layer legs+torso!)
    if (
      weaponsExtraSheet &&
      p.weapon === 'rocket' &&
      (p.crouching || !p.grounded || Math.abs(p.vx) < 4)
    ) {
      const kick =
        p.recoilOffset > 0.2
          ? -p.facing * Math.min(2.2, p.recoilOffset * 0.5)
          : 0
      let rCol = firingNow ? 1 : 0
      if (p.crouching) rCol = 6
      else if (!p.grounded && p.aim === 'forward') rCol = 7
      else if (p.aim === 'up') rCol = 3
      else if (p.aim === 'up-diag') rCol = 2
      else if (p.aim === 'down') rCol = 5
      else if (p.aim === 'down-diag') rCol = 4
      this.drawSheetFrame(
        mainCtx,
        weaponsExtraSheet,
        rCol,
        1,
        anchorX + kick,
        anchorY,
        drawSize,
        { flipX, baselineY: 59, squashX: p.squashX, squashY: p.squashY }
      )
      return
    }

    // Normalized full-body bare-faced airborne / landing / platform aim-down frames for PULSE (`las`)
    // Eliminates scale pop between `jump` and `jump_shoot`!
    if (
      airDeathSheet &&
      p.weapon === 'las' &&
      p.upperState !== 'melee' &&
      p.upperState !== 'grenade'
    ) {
      if (p.aim === 'down' && firingNow) {
        this.drawSheetFrame(
          mainCtx,
          airDeathSheet,
          4,
          0,
          anchorX,
          anchorY,
          drawSize,
          { flipX, baselineY: 59, squashX: p.squashX, squashY: p.squashY }
        )
        return
      }
      if (!p.grounded && p.aim === 'forward') {
        const airCol = firingNow ? 3 : p.vy < 20 ? 0 : 1
        this.drawSheetFrame(
          mainCtx,
          airDeathSheet,
          airCol,
          0,
          anchorX,
          anchorY,
          drawSize,
          { flipX, baselineY: 59, squashX: p.squashX, squashY: p.squashY }
        )
        return
      }
      if (p.grounded && p.lowerState === 'land' && !firingNow) {
        this.drawSheetFrame(
          mainCtx,
          airDeathSheet,
          2,
          0,
          anchorX,
          anchorY,
          drawSize,
          { flipX, baselineY: 59, squashX: p.squashX, squashY: p.squashY }
        )
        return
      }
    }

    if (p.crouching && p.aim === 'forward') {
      const firing = firingNow
      const kick =
        p.recoilOffset > 0.2
          ? -p.facing * Math.min(2.2, p.recoilOffset * 0.5)
          : 0
      if (p.weapon === 'plasma' && plasmaFullSheet) {
        // Canonical bare-faced kneeling Plasma pose (`baselineY: 59` matches sliced ground line)
        this.drawSheetFrame(
          mainCtx,
          plasmaFullSheet,
          5,
          0,
          anchorX + kick,
          anchorY,
          drawSize,
          { flipX, baselineY: 59, squashX: p.squashX, squashY: p.squashY }
        )
        return
      }
      if (p.weapon === 'las' && firing) {
        this.drawSheetFrame(
          mainCtx,
          sheet,
          3,
          1,
          anchorX + kick,
          anchorY,
          drawSize,
          { flipX, squashX: p.squashX, squashY: p.squashY }
        )
        return
      }
      if (p.weapon !== 'las' && extraSheet) {
        // Canonical bare-faced full-body crouch-shoot frames from player_extra_sheet.webp Row 1 Col 0..5
        const baseCol =
          p.weapon === 'thermic' || p.weapon === 'plasma'
            ? 2
            : p.weapon === 'rocket'
              ? 4
              : 0
        this.drawSheetFrame(
          mainCtx,
          extraSheet,
          baseCol + (firing ? 1 : 0),
          1,
          anchorX + kick,
          anchorY,
          drawSize,
          { flipX, squashX: p.squashX, squashY: p.squashY }
        )
        return
      }
    }

    // 2. Select LOWER BODY (Legs) frame + exact waist height (wired to animation.ts variable timing!)
    let legSheet = sheet
    let legRow = 0
    let legCol = 0
    let waistHeight = LEG_WAIST_IDLE
    const crouchWalkSheet = getLoadedSprite('playerCrouchWalkSheet')
    const jumpLegsSheet = getLoadedSprite('playerJumpLegsSheet')

    if (p.lowerState === 'crouch_walk' && crouchWalkSheet) {
      legSheet = crouchWalkSheet
      legRow = 0
      legCol = Math.floor(p.lowerAnimTime * 9) % 4 // Dedicated 4-frame duck-walk legs!
      waistHeight = LEG_WAIST_CROUCH
    } else if (p.crouching) {
      legRow = 1
      legCol = 2
      waistHeight = LEG_WAIST_CROUCH
    } else if (!p.grounded) {
      if (jumpLegsSheet) {
        legSheet = jumpLegsSheet
        legRow = 0
        if (p.vy < -40) {
          legCol = 0 // Rising jump push
          waistHeight = LEG_WAIST_JUMP
        } else if (p.vy <= 60) {
          legCol = 1 // Apex tucked hang
          waistHeight = LEG_WAIST_JUMP
        } else {
          legCol = 2 // Falling brace
          waistHeight = LEG_WAIST_FALL
        }
      } else if (p.vy < 40) {
        legRow = 0
        legCol = 7 // Airborne tucked jump legs
        waistHeight = LEG_WAIST_JUMP
      } else {
        legRow = 1
        legCol = 0 // Airborne falling legs
        waistHeight = LEG_WAIST_FALL
      }
    } else if (p.lowerState === 'land') {
      if (jumpLegsSheet) {
        legSheet = jumpLegsSheet
        legRow = 0
        legCol = 3 // Deep landing squat
      } else {
        legRow = 1
        legCol = 1
      }
      waistHeight = LEG_WAIST_LAND
    } else if (p.lowerState === 'run') {
      const sampled = sampleAnimFrame(
        LOWER_BODY_ANIMS.run,
        p.lowerAnimTime,
        true
      )
      const idx = sampled.index % 6
      legRow = 0
      legCol = 1 + idx // Row 0 Col 1..6: 6-frame variable-timing run cycle
      waistHeight = LEG_WAIST_RUN[idx]
    } else {
      legRow = 0
      legCol = 0 // Standing idle legs
      waistHeight = LEG_WAIST_IDLE
    }

    // 3. Select UPPER BODY (Torso + Arms + Weapon) frame independently (all canonical bare-faced trooper!)
    let torsoSheet = sheet
    let torsoRow = 2
    let torsoCol = 0
    const firing = firingNow
    const weaponsSheet = getLoadedSprite('playerWeaponsSheet')

    if (p.upperState === 'grenade') {
      torsoRow = 3
      torsoCol = p.upperAnimTime < 0.09 ? 1 : 2
    } else if (p.upperState === 'melee') {
      torsoRow = 3
      torsoCol = p.upperAnimTime < 0.09 ? 3 : 4
    } else if (p.weapon === 'plasma' && plasmaFullSheet) {
      // Normalized 6-frame bare-faced Plasma Rifle upper torso (`player_plasma_full_sheet.webp`)
      torsoSheet = plasmaFullSheet
      torsoRow = 0
      if (p.aim === 'up') {
        torsoCol = 3
      } else if (p.aim === 'up-diag') {
        torsoCol = 2
      } else if (p.aim === 'down' || p.aim === 'down-diag') {
        torsoCol = 4
      } else {
        torsoCol = firing ? 1 : 0
      }
    } else if (
      (p.weapon === 'thermic' || p.weapon === 'plasma') &&
      weaponsSheet
    ) {
      torsoSheet = weaponsSheet
      torsoRow = 0
      if (p.aim === 'up' || p.aim === 'up-diag') {
        torsoCol = firing ? 6 : 5
      } else if (p.aim === 'down' || p.aim === 'down-diag') {
        torsoCol = 7
      } else {
        torsoCol = firing ? 4 : 3
      }
    } else if (p.weapon === 'rocket' && weaponsSheet) {
      torsoSheet = weaponsSheet
      torsoRow = 1
      if (p.aim === 'up' || p.aim === 'up-diag') {
        torsoCol = 2
      } else if (p.aim === 'down' || p.aim === 'down-diag') {
        torsoCol = 3
      } else {
        torsoCol = firing ? 1 : 0
      }
    } else if (p.weapon !== 'las') {
      if (firing && weaponsSheet) {
        torsoSheet = weaponsSheet
        torsoRow = 1
        if (p.aim === 'up') {
          torsoCol = 6
        } else if (p.aim === 'up-diag') {
          torsoCol = 5
        } else if (p.aim === 'down' || p.aim === 'down-diag') {
          torsoCol = 7
        } else {
          torsoCol = 4
        }
      } else if (extraSheet) {
        // Congruent non-firing Heavy Minigun poses from player_extra_sheet.png Row 0 Col 4..7
        torsoSheet = extraSheet
        torsoRow = 0
        if (p.aim === 'up') {
          torsoCol = 6
        } else if (p.aim === 'up-diag') {
          torsoCol = 5
        } else if (p.aim === 'down' || p.aim === 'down-diag') {
          torsoCol = 7
        } else {
          torsoCol = 4
        }
      } else {
        torsoRow = 3
        if (p.aim === 'up' || p.aim === 'up-diag') {
          torsoCol = 6
        } else if (p.aim === 'down' || p.aim === 'down-diag') {
          torsoCol = 7
        } else {
          torsoCol = 5
        }
      }
    } else if (p.aim === 'up') {
      torsoRow = 2
      torsoCol = firing ? 5 : 4
    } else if (p.aim === 'up-diag') {
      torsoRow = 2
      torsoCol = firing ? 3 : 2
    } else if (p.aim === 'down') {
      torsoRow = firing ? 3 : 2
      torsoCol = firing ? 0 : 7
    } else if (p.aim === 'down-diag') {
      torsoRow = firing ? 3 : 2
      torsoCol = firing ? 0 : 6
    } else if (!firing && p.lowerState === 'idle' && weaponsSheet) {
      // Lively breathing idle cycle (alternates neutral + subtle shoulder lift)
      const idleStep = Math.floor(elapsedTime * 3) % 3
      if (idleStep > 0) {
        torsoSheet = weaponsSheet
        torsoRow = 0
        torsoCol = idleStep // Col 1 & 2
      } else {
        torsoRow = 2
        torsoCol = 0
      }
    } else {
      torsoRow = 2
      torsoCol = firing ? 1 : 0
    }

    // Normalize draw sizes across sheets so `jump` / `fall` / `jump_shoot` never pop in scale or bulk!
    const legDrawSize = legSheet === jumpLegsSheet ? drawSize * 0.9 : drawSize
    const torsoDrawSize =
      torsoSheet === extraSheet
        ? drawSize * 0.9
        : torsoSheet === weaponsSheet && torsoRow === 1 && torsoCol >= 4
          ? drawSize * 1.05
          : drawSize

    // Draw LEGS layer first at ground anchor (with per-frame center-of-mass X stabilization)
    const legDriftX =
      (legRow === 0 && legCol === 7) || (legRow === 1 && legCol === 0)
        ? -p.facing * 2
        : 0
    this.drawSheetFrame(
      mainCtx,
      legSheet,
      legCol,
      legRow,
      anchorX + legDriftX,
      anchorY,
      legDrawSize,
      {
        flipX,
        squashX: p.squashX,
        squashY: p.squashY,
      }
    )

    // Dock TORSO layer seamlessly onto the legs' waist with directional weapon recoil & idle breath
    const breathY =
      p.lowerState === 'idle' ? Math.sin(elapsedTime * 5) * 0.7 : 0
    const isDownAim = p.aim === 'down' || p.aim === 'down-diag'
    const torsoForwardX = p.facing * (isDownAim ? 1.5 : 2.5)
    const kickMag =
      p.recoilOffset > 0.2 ? Math.min(2.2, p.recoilOffset * 0.5) : 0
    const aimWorld = p.facing === 1 ? p.aimElevation : Math.PI - p.aimElevation
    const torsoKickX = -Math.cos(aimWorld) * kickMag
    const torsoKickY = -Math.sin(aimWorld) * kickMag * 0.65
    const torsoAnchorY =
      anchorY -
      (waistHeight - WAIST_OVERLAP_PX) * scale * p.squashY +
      breathY +
      torsoKickY

    this.drawSheetFrame(
      mainCtx,
      torsoSheet,
      torsoCol,
      torsoRow,
      anchorX + torsoForwardX + torsoKickX,
      torsoAnchorY,
      torsoDrawSize,
      {
        flipX,
        baselineY: torsoSheet === plasmaFullSheet ? 59 : SHEET_BASELINE_Y,
        squashX: p.squashX,
        squashY: p.squashY,
      }
    )
  }

  // -------------------------------------------------------------------------
  // LEVEL 1 (ALIEN SWARM) & LEVEL 2 (APOSTATE LEGION) ENEMIES
  // -------------------------------------------------------------------------
  override drawEnemy(
    mainCtx: CanvasRenderingContext2D,
    e: EnemyState,
    level: LevelId,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    const isDyingCorpse = !e.alive && (e.deathTimer ?? 0) > 0
    if (!e.alive && !isDyingCorpse) return

    const anchorX = sx + e.width / 2
    const anchorY = sy + e.height
    const flipX = e.facing === -1
    const flash = e.hitFlash > 0

    const ipPolish = getLoadedSprite('ipSafePolishSheet')

    // Mission 4 Blood Frenzy visual rage aura + pulsing crimson rim-tint & indicator on wounded enemies (< 50% HP)!
    const isM4Frenzy = level === 4 && e.alive && e.hp < e.maxHp * 0.5
    if (isM4Frenzy) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 18 + e.id)
      mainCtx.save()
      mainCtx.fillStyle = `rgba(239, 68, 68, ${(0.18 + pulse * 0.22).toFixed(2)})`
      mainCtx.beginPath()
      mainCtx.ellipse(
        Math.round(anchorX),
        Math.round(anchorY - e.height * 0.5),
        Math.round(e.width * 0.72),
        Math.round(e.height * 0.62),
        0,
        0,
        Math.PI * 2
      )
      mainCtx.fill()
      mainCtx.restore()
      const vfxExtra = getLoadedSprite('vfxExtraSheet')
      if (vfxExtra) {
        const f = Math.floor(elapsedTime * 12 + e.id) % 2
        mainCtx.save()
        mainCtx.globalAlpha = 0.85
        mainCtx.drawImage(
          vfxExtra,
          (6 + f) * 48,
          48,
          48,
          48,
          Math.round(anchorX - 24),
          Math.round(anchorY - 42),
          48,
          48
        )
        mainCtx.restore()
      }
      // Pulsing crimson rage marker above frenzied unit so players immediately prioritize them!
      if (Math.floor(elapsedTime * 12 + e.id) % 2 === 0) {
        mainCtx.fillStyle = '#ef4444'
        mainCtx.font = 'bold 8px monospace'
        mainCtx.fillText('!', Math.round(anchorX - 2), Math.round(sy - 4))
      }
    }

    // Dedicated 4x1 Shielded Trooper sprite sheet for M2 Crimson Breachers & M6 Siege Bulwarks!
    if (e.alive && e.shielded && (level === 2 || level === 6)) {
      const shieldSheet = getLoadedSprite('shieldedTroopersSheet')
      if (shieldSheet) {
        const baseCol = level === 2 ? 0 : 2
        const col = e.hitFlash > 0 ? baseCol + 1 : baseCol
        this.drawSheetFrame(
          mainCtx,
          shieldSheet,
          col,
          0,
          anchorX,
          anchorY,
          56,
          { flipX, baselineY: 59 }
        )
        return
      }
    }

    // IP-safe enemy swaps: M3 Gilded Astrolabe Automaton (Row 0), M4 Iron-Helm Siege Berserker (Row 1)
    if (ipPolish && e.type === 'spitter' && (level === 3 || level === 4)) {
      const pRow = level === 3 ? 0 : 1
      if (isDyingCorpse) {
        const deathsM36 = getLoadedSprite('enemyDeathsM36Sheet')
        if (deathsM36) {
          const progress = Math.max(
            0,
            Math.min(0.999, 1 - (e.deathTimer ?? 0) / 0.9)
          )
          const dCol = Math.min(3, Math.floor(progress * 4.5))
          mainCtx.save()
          mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 2.2)
          this.drawSheetFrame(
            mainCtx,
            deathsM36,
            dCol,
            pRow,
            anchorX,
            anchorY,
            46,
            { flipX, baselineY: 59 }
          )
          mainCtx.restore()
          return
        }
        mainCtx.save()
        mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 1.4)
        this.drawSheetFrame(mainCtx, ipPolish, 7, pRow, anchorX, anchorY, 46, {
          flipX,
        })
        mainCtx.restore()
        return
      }
      const firingNow = e.attackCooldown > 1.35
      const telegraphing =
        e.activated && e.attackCooldown > 0 && e.attackCooldown < 0.28
      const rangedWindup = getLoadedSprite('rangedWindupSheet')
      if (
        level === 3 &&
        rangedWindup &&
        !flash &&
        (telegraphing || firingNow)
      ) {
        // Dedicated M3 Void Sorcerer wind-up (Col 4) & bolt-thrust recoil (Col 5)
        this.drawSheetFrame(
          mainCtx,
          rangedWindup,
          telegraphing ? 4 : 5,
          0,
          anchorX,
          anchorY,
          46,
          { flipX, baselineY: 59 }
        )
        return
      }
      let col = Math.floor(e.animTime * 8) % 4
      if (flash) col = 6
      else if (firingNow) col = e.attackCooldown > 1.55 ? 4 : 5
      this.drawSheetFrame(mainCtx, ipPolish, col, pRow, anchorX, anchorY, 46, {
        flipX,
        flash,
      })
      return
    }

    // Mission 6 (The Last Bastion): Mix Rift Daemons (`daemons_sheet.png`) + Rift-Iron Chosen (`ip_safe_polish_sheet` / `bastion_sheet`)!
    if (level === 6 && e.type !== 'pod') {
      const daemonsSheet = getLoadedSprite('daemonsSheet')
      const bastionSheet = getLoadedSprite('bastionSheet')
      const v = e.variant ?? 'bloodletter'
      let m6Sheet = daemonsSheet
      let m6Row = 0
      let drawSz = e.type === 'brute' ? 56 : 46
      if (v === 'bloodletter') {
        m6Row = 0
      } else if (v === 'daemonette') {
        m6Row = 1
      } else if (v === 'plaguebearer') {
        m6Row = 2
      } else if (v === 'daemon_prince') {
        m6Row = 3
        drawSz = 60
      } else if (v === 'plague' && bastionSheet) {
        m6Sheet = bastionSheet
        m6Row = 0
      } else if (v === 'chosen') {
        if (ipPolish) {
          m6Sheet = ipPolish
          m6Row = 2
        } else if (bastionSheet) {
          m6Sheet = bastionSheet
          m6Row = 1
        }
      }
      if (m6Sheet) {
        if (isDyingCorpse) {
          const deathsM36 = getLoadedSprite('enemyDeathsM36Sheet')
          if (deathsM36 && v === 'bloodletter') {
            const progress = Math.max(
              0,
              Math.min(0.999, 1 - (e.deathTimer ?? 0) / 0.9)
            )
            const dCol = Math.min(3, Math.floor(progress * 4.5))
            mainCtx.save()
            mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 2.2)
            this.drawSheetFrame(
              mainCtx,
              deathsM36,
              dCol,
              3,
              anchorX,
              anchorY,
              drawSz,
              { flipX, baselineY: 59 }
            )
            mainCtx.restore()
            return
          }
          mainCtx.save()
          mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 1.4)
          this.drawSheetFrame(
            mainCtx,
            m6Sheet,
            7,
            m6Row,
            anchorX,
            anchorY,
            drawSz,
            {
              flipX,
            }
          )
          mainCtx.restore()
          return
        }
        let col = Math.floor(e.animTime * 9) % 4
        if (flash) {
          col = 6
        } else if (e.attackCooldown > 1.05 || !e.grounded) {
          col = Math.floor(e.animTime * 10) % 2 === 0 ? 4 : 5
        }
        this.drawSheetFrame(
          mainCtx,
          m6Sheet,
          col,
          m6Row,
          anchorX,
          anchorY,
          drawSz,
          {
            flipX,
            flash,
          }
        )
        if (e.type === 'brute') {
          this.drawEnemyHpBar(mainCtx, sx, sy - 10, e.width, e.hp / e.maxHp)
        }
        return
      }
    }

    const sheet = getLoadedSprite(
      level === 6
        ? 'arcaneSheet'
        : level === 5
          ? 'plagueSheet'
          : level === 4
            ? 'bloodSheet'
            : level === 3
              ? 'arcaneSheet'
              : level === 2
                ? 'hereticsSheet'
                : 'swarmSheet'
    )
    if (!sheet) {
      super.drawEnemy(mainCtx, e, level, sx, sy, elapsedTime)
      return
    }

    // Play dedicated 4-frame knockback/collapse death animations across M1–M6!
    if (isDyingCorpse) {
      const m2ApostateDeath = getLoadedSprite('enemyDeathM2ApostateSheet')
      if (level === 2 && e.type === 'brute' && m2ApostateDeath) {
        // IP-clean 4-frame crimson-iron armored apostate death collapse (zero winged chest crest)
        const progress = Math.max(
          0,
          Math.min(0.999, 1 - (e.deathTimer ?? 0) / 0.9)
        )
        const dCol = Math.min(3, Math.floor(progress * 4.5))
        mainCtx.save()
        mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 2.2)
        this.drawSheetFrame(
          mainCtx,
          m2ApostateDeath,
          dCol,
          0,
          anchorX,
          anchorY,
          56,
          { flipX, baselineY: 59 }
        )
        mainCtx.restore()
        return
      }
      const deathsM12 = getLoadedSprite('enemyDeathsM12Sheet')
      const m12Row =
        level === 1 && e.type === 'skitterer'
          ? 0
          : level === 1 && e.type === 'spitter'
            ? 1
            : level === 2 && e.type === 'spitter'
              ? 2
              : level === 2 && e.type === 'brute'
                ? 3
                : -1
      if (deathsM12 && m12Row >= 0) {
        const progress = Math.max(
          0,
          Math.min(0.999, 1 - (e.deathTimer ?? 0) / 0.9)
        )
        const dCol = Math.min(3, Math.floor(progress * 4.5))
        const drawSz =
          e.type === 'brute' ? 56 : e.type === 'skitterer' ? 42 : 44
        mainCtx.save()
        mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 2.2)
        this.drawSheetFrame(
          mainCtx,
          deathsM12,
          dCol,
          m12Row,
          anchorX,
          anchorY,
          drawSz,
          { flipX, baselineY: 59 }
        )
        mainCtx.restore()
        return
      }
      const m4CultistDeath = getLoadedSprite('enemyDeathM4CultistSheet')
      if (level === 4 && e.type === 'skitterer' && m4CultistDeath) {
        // Dedicated 4-frame M4 skull-horned cleaver cultist death collapse
        const progress = Math.max(
          0,
          Math.min(0.999, 1 - (e.deathTimer ?? 0) / 0.9)
        )
        const dCol = Math.min(3, Math.floor(progress * 4.5))
        mainCtx.save()
        mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 2.2)
        this.drawSheetFrame(
          mainCtx,
          m4CultistDeath,
          dCol,
          0,
          anchorX,
          anchorY,
          46,
          { flipX, baselineY: 59 }
        )
        mainCtx.restore()
        return
      }
      const deathsM36 = getLoadedSprite('enemyDeathsM36Sheet')
      if (deathsM36 && level >= 3 && e.type !== 'pod') {
        const dRow = level === 3 ? 0 : level === 4 ? 1 : level === 5 ? 2 : 3
        const progress = Math.max(
          0,
          Math.min(0.999, 1 - (e.deathTimer ?? 0) / 0.9)
        )
        const dCol = Math.min(3, Math.floor(progress * 4.5))
        const drawSz = e.type === 'brute' ? 56 : 46
        mainCtx.save()
        mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 2.2)
        this.drawSheetFrame(
          mainCtx,
          deathsM36,
          dCol,
          dRow,
          anchorX,
          anchorY,
          drawSz,
          { flipX, baselineY: 59 }
        )
        mainCtx.restore()
        return
      }
      const row =
        e.type === 'skitterer'
          ? 0
          : e.type === 'spitter'
            ? 1
            : e.type === 'brute'
              ? 2
              : 3
      const col = e.type === 'pod' ? 3 : 7
      const drawSz = e.type === 'brute' ? 56 : e.type === 'skitterer' ? 42 : 44
      mainCtx.save()
      mainCtx.globalAlpha = Math.min(1, (e.deathTimer ?? 0) * 1.4)
      this.drawSheetFrame(mainCtx, sheet, col, row, anchorX, anchorY, drawSz, {
        flipX: e.type === 'pod' ? false : flipX,
      })
      mainCtx.restore()
      return
    }

    if (e.type === 'skitterer') {
      const airborne = !e.grounded || Math.abs(e.vy) > 15
      const rusherLeap = getLoadedSprite('rusherLeapSheet')
      const rusherLeapM4 = getLoadedSprite('rusherLeapM4Sheet')
      if (airborne && level === 4 && rusherLeapM4) {
        const lCol = e.vy < 20 ? 2 : 3
        this.drawSheetFrame(
          mainCtx,
          rusherLeapM4,
          lCol,
          0,
          anchorX,
          anchorY,
          46,
          { flipX, flash, baselineY: 59 }
        )
        return
      }
      if (
        airborne &&
        rusherLeap &&
        (level === 1 || level === 2 || level === 5)
      ) {
        // Dedicated rising-leap & descending-pounce frames for M1 (R0 c0..1), M2 (R0 c2..3), and M5 (R1 c2..3)
        const lRow = level === 5 ? 1 : 0
        const baseCol = level === 1 ? 0 : 2
        const lCol = baseCol + (e.vy < 20 ? 0 : 1)
        this.drawSheetFrame(
          mainCtx,
          rusherLeap,
          lCol,
          lRow,
          anchorX,
          anchorY,
          44,
          { flipX, flash, baselineY: 59 }
        )
        return
      }
      let col = Math.floor(e.animTime * 12) % 4
      if (flash) {
        col = 6
      } else if (airborne || e.attackCooldown > 0.55) {
        col = e.vy < 0 || Math.floor(e.animTime * 10) % 2 === 0 ? 4 : 5
      }
      if (airborne) {
        const tilt = Math.max(-0.24, Math.min(0.24, e.vy / 280)) * e.facing
        mainCtx.save()
        mainCtx.translate(Math.round(anchorX), Math.round(anchorY - 14))
        mainCtx.rotate(tilt)
        this.drawSheetFrame(mainCtx, sheet, col, 0, 0, 14, 42, {
          flipX,
          flash,
        })
        mainCtx.restore()
      } else {
        this.drawSheetFrame(mainCtx, sheet, col, 0, anchorX, anchorY, 42, {
          flipX,
          flash,
        })
      }
    } else if (e.type === 'spitter') {
      const plasmaCover = getLoadedSprite('plasmaCoverSheet')
      const elevated = e.y + e.height < 212
      const firingNow = e.attackCooldown > 1.35
      // Brief pre-shot visual wind-up telegraph (0.28s before firing)
      const telegraphing =
        e.activated && e.attackCooldown > 0 && e.attackCooldown < 0.28
      const telSquashX = telegraphing ? 1.07 : firingNow ? 0.94 : 1
      const telSquashY = telegraphing ? 0.94 : firingNow ? 1.05 : 1

      // Mission 2 Cover-Ducking Ash Zealot Gunner behind spiked iron shield!
      if (level === 2 && e.inCover && plasmaCover) {
        this.drawSheetFrame(
          mainCtx,
          plasmaCover,
          firingNow ? 1 : 0,
          1,
          anchorX,
          anchorY,
          46,
          { flipX, flash, squashX: telSquashX, squashY: telSquashY }
        )
        if (telegraphing) {
          mainCtx.fillStyle = '#fde047'
          mainCtx.fillRect(
            Math.round(anchorX + e.facing * 12),
            Math.round(anchorY - 22),
            3,
            3
          )
        }
        return
      }
      // Clean floorless diagonal-down firing sprites when standing on elevated platforms!
      if ((level === 1 || level === 2) && elevated && plasmaCover && !flash) {
        const baseCol = level === 1 ? 4 : 6
        this.drawSheetFrame(
          mainCtx,
          plasmaCover,
          baseCol + (firingNow ? 1 : 0),
          1,
          anchorX,
          anchorY,
          44,
          { flipX, flash, squashX: telSquashX, squashY: telSquashY }
        )
        if (telegraphing) {
          mainCtx.fillStyle = level === 1 ? '#a3e635' : '#fde047'
          mainCtx.fillRect(
            Math.round(anchorX + e.facing * 12),
            Math.round(anchorY - 18),
            3,
            3
          )
        }
        return
      }

      const rangedWindup = getLoadedSprite('rangedWindupSheet')
      if (
        level === 5 &&
        rangedWindup &&
        !flash &&
        (telegraphing || firingNow)
      ) {
        // Dedicated M5 Plague Blight-Gunner tank-crank wind-up (Col 6) & pressurized bile spray (Col 7)
        this.drawSheetFrame(
          mainCtx,
          rangedWindup,
          telegraphing ? 6 : 7,
          0,
          anchorX,
          anchorY,
          46,
          { flipX, baselineY: 59 }
        )
        return
      }

      let col = Math.floor(e.animTime * 7) % 4
      if (flash) {
        col = 6
      } else if (firingNow) {
        col = e.attackCooldown > 1.55 ? 4 : 5
      }
      this.drawSheetFrame(mainCtx, sheet, col, 1, anchorX, anchorY, 44, {
        flipX,
        flash,
      })
    } else if (e.type === 'brute') {
      const plasmaCover = getLoadedSprite('plasmaCoverSheet')
      if (level === 2 && e.inCover && plasmaCover) {
        const firingNow = e.attackCooldown > 1.25
        this.drawSheetFrame(
          mainCtx,
          plasmaCover,
          firingNow ? 3 : 2,
          1,
          anchorX,
          anchorY,
          56,
          { flipX, flash }
        )
        this.drawEnemyHpBar(mainCtx, sx, sy - 10, e.width, e.hp / e.maxHp)
        return
      }
      let col = Math.floor(e.animTime * 6) % 4
      if (flash) {
        col = 6
      } else if (e.attackCooldown > 0.9 || Math.abs(e.vx) > 85) {
        col = Math.floor(e.animTime * 8) % 2 === 0 ? 4 : 5
      }
      this.drawSheetFrame(mainCtx, sheet, col, 2, anchorX, anchorY, 56, {
        flipX,
        flash,
      })
      this.drawEnemyHpBar(mainCtx, sx, sy - 10, e.width, e.hp / e.maxHp)
    } else {
      // Spore Pod (Level 1) or Warp Brazier (Level 2) in Row 3 Col 0..2
      const col =
        level === 2
          ? Math.floor(elapsedTime * 9 + e.id) % 3
          : e.attackCooldown > 2.3 || flash
            ? 2
            : Math.floor(elapsedTime * 3 + e.id) % 2
      this.drawSheetFrame(mainCtx, sheet, col, 3, anchorX, anchorY, 44, {
        flash,
      })
    }
  }

  // -------------------------------------------------------------------------
  // LEVEL 1 & LEVEL 2 BOSSES (96x96 HIGH-DETAIL SHEET)
  // -------------------------------------------------------------------------
  override drawBoss(
    mainCtx: CanvasRenderingContext2D,
    boss: BossState,
    level: LevelId,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    if (!boss.active || boss.defeated) return
    const sheet = getLoadedSprite(
      level === 6
        ? 'boss5Sheet'
        : level === 5
          ? 'bossPlagueSheet'
          : level === 4
            ? 'boss4Sheet'
            : level === 3
              ? 'boss3Sheet'
              : 'bossesSheet'
    )
    if (!sheet) {
      super.drawBoss(mainCtx, boss, level, sx, sy, elapsedTime)
      return
    }

    const leapSlamSheet = getLoadedSprite('bossLeapSlamsSheet')
    if (
      boss.state === 'leap_slam' &&
      leapSlamSheet &&
      (level === 1 || level === 2 || level === 3)
    ) {
      const baseCol = (level - 1) * 2
      const slamCol = boss.y + boss.height >= 218 ? baseCol + 1 : baseCol
      this.drawSheetFrame(
        mainCtx,
        leapSlamSheet,
        slamCol,
        0,
        sx + boss.width / 2,
        sy + boss.height,
        level === 3 ? 104 : 98,
        {
          cellSize: BOSS_CELL,
          baselineY: BOSS_BASELINE_Y,
          flipX: boss.facing === -1,
          flash: boss.hitFlash > 0,
        }
      )
      return
    }

    // M3 Arch-Augur dedicated vibrant cyan-pink telegraph & defeat collapse (`boss3_telegraph_fix_sheet.webp`)
    const boss3Fix = getLoadedSprite('boss3TelegraphFixSheet')
    if (
      boss3Fix &&
      level === 3 &&
      (boss.state === 'dying' ||
        boss.state === 'charge_windup' ||
        boss.state === 'acid_barrage')
    ) {
      const col = boss.state === 'dying' ? 1 : 0
      const jitterX =
        boss.state === 'charge_windup'
          ? Math.round(Math.sin(elapsedTime * 65) * 2)
          : 0
      const hoverBob = Math.sin(elapsedTime * 5) * 6 - 10
      this.drawSheetFrame(
        mainCtx,
        boss3Fix,
        col,
        0,
        sx + boss.width / 2 + jitterX,
        sy + boss.height + hoverBob,
        104,
        {
          cellSize: BOSS_CELL,
          baselineY: 91,
          flipX: boss.facing === -1,
          flash: boss.hitFlash > 0,
        }
      )
      return
    }

    const boss123Sheet = getLoadedSprite('boss123TelegraphsSheet')
    if (boss123Sheet && level <= 3) {
      let telCol: number | null = null
      const baseCol = (level - 1) * 2
      if (boss.state === 'dying') {
        telCol = baseCol + 1 // Dedicated defeat collapse frame
      } else if (
        boss.state === 'charge_windup' ||
        boss.state === 'acid_barrage'
      ) {
        telCol = baseCol // Dedicated attack/charge telegraph frame
      }
      if (telCol !== null) {
        const jitterX =
          boss.state === 'charge_windup'
            ? Math.round(Math.sin(elapsedTime * 65) * 2)
            : 0
        const hoverBob = level === 3 ? Math.sin(elapsedTime * 5) * 6 - 10 : 0
        this.drawSheetFrame(
          mainCtx,
          boss123Sheet,
          telCol,
          0,
          sx + boss.width / 2 + jitterX,
          sy + boss.height + hoverBob,
          level === 3 ? 104 : 98,
          {
            cellSize: BOSS_CELL,
            baselineY: 91,
            flipX: boss.facing === -1,
            flash: boss.hitFlash > 0,
          }
        )
        return
      }
    }

    const boss456Sheet = getLoadedSprite('boss456TelegraphsSheet')
    if (boss456Sheet && boss.state !== 'dying' && level >= 4) {
      let telCol: number | null = null
      if (level === 4) {
        if (boss.state === 'charge_windup')
          telCol = 0 // Flame-Plow Wind-Up
        else if (boss.state === 'leap_slam') telCol = 1 // Molten Cleaver Slam Impact
      } else if (level === 5) {
        if (boss.state === 'acid_barrage')
          telCol = 2 // Bile Torrent Wind-Up
        else if (boss.state === 'charge_windup' || boss.state === 'leap_slam') {
          telCol = 3 // Plague Bell Summon
        }
      } else if (level === 6) {
        if (boss.state === 'acid_barrage' || boss.state === 'charge_windup') {
          telCol = 4 // Warp-Lightning Summon
        } else if (
          boss.phase === 2 &&
          (boss.state === 'idle' || boss.state === 'leap_slam')
        ) {
          telCol = 5 // Phase 2 Rift-Storm Surge
        }
      }
      if (telCol !== null) {
        const jitterX =
          boss.state === 'charge_windup'
            ? Math.round(Math.sin(elapsedTime * 65) * 2)
            : 0
        this.drawSheetFrame(
          mainCtx,
          boss456Sheet,
          telCol,
          0,
          sx + boss.width / 2 + jitterX,
          sy + boss.height,
          102,
          {
            cellSize: BOSS_CELL,
            baselineY: BOSS_BASELINE_Y,
            flipX: boss.facing === -1,
            flash: boss.hitFlash > 0,
          }
        )
        return
      }
    }

    const row = level === 2 ? 1 : 0
    let col = Math.floor(boss.animTime * 4) % 2
    let windupJitterX = 0
    if (boss.state === 'dying') {
      col = 5
    } else if (boss.state === 'charge_windup') {
      // Dedicated anticipation pose (Col 1) + rumble vibration (no flat red rectangle!)
      col = 1
      windupJitterX = Math.round(Math.sin(elapsedTime * 65) * 2)
    } else if (boss.state === 'acid_barrage' || boss.state === 'leap_slam') {
      col = 4
    } else if (boss.state === 'charging') {
      col = 2 + (Math.floor(boss.animTime * 10) % 2)
    }
    const hoverBob = level === 3 ? Math.sin(elapsedTime * 5) * 6 - 10 : 0

    this.drawSheetFrame(
      mainCtx,
      sheet,
      col,
      row,
      sx + boss.width / 2 + windupJitterX,
      sy + boss.height + hoverBob,
      level === 3 ? 104 : 98,
      {
        cellSize: BOSS_CELL,
        baselineY: BOSS_BASELINE_Y,
        flipX: boss.facing === -1,
        flash: boss.hitFlash > 0,
      }
    )
  }

  // -------------------------------------------------------------------------
  // 2-LAYER BASTION TANKETTE (M1) & ROCKET-JUMPING STRIDER MECH (M2)
  // -------------------------------------------------------------------------
  override drawTank(
    mainCtx: CanvasRenderingContext2D,
    tank: TankState,
    player: PlayerState,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    // Render dedicated charred smoking wreckage hull for destroyed vehicles!
    if (tank.destroyed) {
      const dedicatedWrecks = getLoadedSprite('vehicleWrecksSheet')
      if (dedicatedWrecks) {
        const wreckCol =
          tank.kind === 'flame_tank' || tank.kind === 'chem_tank'
            ? 3
            : tank.kind === 'hover'
              ? 2
              : tank.kind === 'walker'
                ? 1
                : 0
        const drawSz =
          tank.kind === 'flame_tank' || tank.kind === 'chem_tank'
            ? 66
            : tank.kind === 'walker'
              ? 60
              : 62
        this.drawSheetFrame(
          mainCtx,
          dedicatedWrecks,
          wreckCol,
          0,
          sx + tank.width / 2,
          sy + tank.height + 2,
          drawSz,
          { flipX: tank.facing === -1, baselineY: 59 }
        )
        return
      }
      const wreckSheet = getLoadedSprite(
        tank.kind === 'chem_tank'
          ? 'plagueSheet'
          : tank.kind === 'flame_tank'
            ? 'bloodSheet'
            : tank.kind === 'hover'
              ? 'arcaneSheet'
              : tank.kind === 'walker'
                ? 'walkerSheet'
                : 'tankSheet'
      )
      if (wreckSheet) {
        const wreckRow =
          tank.kind === 'chem_tank' ||
          tank.kind === 'flame_tank' ||
          tank.kind === 'hover'
            ? 3
            : 0
        const drawSz =
          tank.kind === 'flame_tank' || tank.kind === 'chem_tank'
            ? 68
            : tank.kind === 'walker'
              ? 66
              : tank.kind === 'hover'
                ? 60
                : 64
        this.drawSheetFrame(
          mainCtx,
          wreckSheet,
          7,
          wreckRow,
          sx + tank.width / 2,
          sy + tank.height,
          drawSz,
          { flipX: tank.facing === -1 }
        )
      }
      return
    }

    const vehiclesAimExtra = getLoadedSprite('vehiclesAimExtraSheet')

    // Mission 5 Chem-Purifier Flame Tank (4-angle `vehicles_aim_extra_sheet.webp` Row 0, fallback `plague_sheet`)
    if (tank.kind === 'chem_tank') {
      const bounce =
        Math.abs(tank.vx) > 2
          ? Math.sin(tank.treadPhase * 1.8) * 1.0
          : Math.sin(elapsedTime * 8) * 0.35
      if (vehiclesAimExtra) {
        let col = 1
        if (!tank.occupied) {
          col = 5 // Parked open top hatch
        } else if (tank.recoil > 1.2) {
          col = 4 // Heavy mortar cannon blast
        } else if (tank.fireCooldown > 0.03) {
          if (tank.turretElevation > 0.18) col = 0
          else if (tank.turretElevation < -1.05) col = 3
          else if (tank.turretElevation < -0.14) col = 2
          else col = 1
        } else {
          col = 5
        }
        const landSq = tank.landSquash ?? 0
        const pitch = -tank.facing * Math.min(0.08, tank.recoil * 0.022)
        mainCtx.save()
        mainCtx.translate(
          Math.round(sx + tank.width / 2),
          Math.round(sy + tank.height + bounce)
        )
        if (Math.abs(pitch) > 0.005) mainCtx.rotate(pitch)
        this.drawSheetFrame(mainCtx, vehiclesAimExtra, col, 0, 0, 0, 74, {
          flipX: tank.facing === -1,
          flash: tank.hitFlash > 0,
          baselineY: 59,
          squashX: 1 + landSq * 0.7,
          squashY: 1 - landSq * 0.7,
        })
        mainCtx.restore()
        this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 4, elapsedTime)
        return
      }
      const plagueSheet = getLoadedSprite('plagueSheet')
      if (plagueSheet) {
        const bounce =
          Math.abs(tank.vx) > 2
            ? Math.sin(tank.treadPhase * 1.8) * 1.0
            : Math.sin(elapsedTime * 8) * 0.35
        const col =
          tank.recoil > 1.2 || tank.fireCooldown > 0.03
            ? 6
            : Math.abs(tank.vx) > 2
              ? 4 + (Math.floor(tank.treadPhase * 0.5) % 2)
              : 4
        const landSq = tank.landSquash ?? 0
        const pitch = -tank.facing * Math.min(0.08, tank.recoil * 0.022)
        mainCtx.save()
        mainCtx.translate(
          Math.round(sx + tank.width / 2),
          Math.round(sy + tank.height + bounce)
        )
        if (Math.abs(pitch) > 0.005) mainCtx.rotate(pitch)
        this.drawSheetFrame(mainCtx, plagueSheet, col, 3, 0, 0, 68, {
          flipX: tank.facing === -1,
          flash: tank.hitFlash > 0,
          squashX: 1 + landSq * 0.7,
          squashY: 1 - landSq * 0.7,
        })
        mainCtx.restore()
        this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 4, elapsedTime)
        return
      }
    }

    const vehiclesAim = getLoadedSprite('vehiclesAimSheet')

    // Mission 4 Heavy Flame-Siege Tank (uses 4-angle vehicles_aim_sheet.png Row 1!)
    if (tank.kind === 'flame_tank') {
      const bounce =
        Math.abs(tank.vx) > 2
          ? Math.sin(tank.treadPhase * 1.8) * 1.0
          : Math.sin(elapsedTime * 8) * 0.35
      if (vehiclesAim) {
        let col = 5
        if (!tank.occupied) {
          col = 7 // Open top hatch parked
        } else if (tank.hitFlash > 0) {
          col = 6 // Hit impact sparks
        } else if (tank.recoil > 1.2) {
          col = 4 // Heavy siege shell blast
        } else if (tank.fireCooldown > 0.03) {
          if (tank.turretElevation > 0.22) col = 0
          else if (tank.turretElevation < -1.1) col = 3
          else if (tank.turretElevation < -0.3) col = 2
          else col = 1
        } else if (Math.abs(tank.vx) > 2) {
          col = 5 // Dozer-plow ramming surge
        } else {
          col = 7
        }
        const landSq = tank.landSquash ?? 0
        const pitch = -tank.facing * Math.min(0.08, tank.recoil * 0.022)
        mainCtx.save()
        mainCtx.translate(
          Math.round(sx + tank.width / 2),
          Math.round(sy + tank.height + bounce)
        )
        if (Math.abs(pitch) > 0.005) mainCtx.rotate(pitch)
        this.drawSheetFrame(mainCtx, vehiclesAim, col, 1, 0, 0, 68, {
          flipX: tank.facing === -1,
          flash: tank.hitFlash > 0,
          squashX: 1 + landSq * 0.7,
          squashY: 1 - landSq * 0.7,
        })
        mainCtx.restore()
        this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 4, elapsedTime)
        return
      }
      const bloodSheet = getLoadedSprite('bloodSheet')
      if (bloodSheet) {
        const col =
          tank.recoil > 1.2 || tank.fireCooldown > 0.03
            ? 6
            : 4 + (Math.floor(tank.treadPhase * 0.5) % 2)
        this.drawSheetFrame(
          mainCtx,
          bloodSheet,
          col,
          3,
          sx + tank.width / 2,
          sy + tank.height + bounce,
          68,
          {
            flipX: tank.facing === -1,
            flash: tank.hitFlash > 0,
          }
        )
        this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 4, elapsedTime)
        return
      }
    }

    // Mission 3 Flying Astro-Slug Hover Gunship (canonical olive-drab `hover_chin_turret_sheet` + `vehicles_aim_sheet` Row 0!)
    if (tank.kind === 'hover') {
      const hoverBob = Math.sin(elapsedTime * 7) * 2.5
      const bankTilt = tank.occupied
        ? Math.max(-0.14, Math.min(0.14, (tank.vx / 150) * 0.14))
        : 0
      const hoverChin = getLoadedSprite('hoverChinTurretSheet')
      if (
        hoverChin &&
        tank.occupied &&
        tank.hitFlash <= 0 &&
        tank.recoil <= 1.2 &&
        (tank.turretElevation > 0.16 ||
          (tank.fireCooldown <= 0.03 && tank.vx * tank.facing > 25))
      ) {
        // Col 0: chin-turret idle | Col 1: -35° firing | Col 2: -65° steep firing | Col 3: forward thrust banking
        const hCol =
          tank.turretElevation > 0.16
            ? tank.fireCooldown > 0.03
              ? tank.turretElevation > 0.85
                ? 2
                : 1
              : 0
            : 3
        mainCtx.save()
        mainCtx.translate(
          Math.round(sx + tank.width / 2),
          Math.round(sy + tank.height / 2 + hoverBob)
        )
        if (Math.abs(bankTilt) > 0.004) mainCtx.rotate(bankTilt)
        this.drawSheetFrame(
          mainCtx,
          hoverChin,
          hCol,
          0,
          0,
          tank.height / 2,
          62,
          { flipX: tank.facing === -1, baselineY: 59 }
        )
        mainCtx.restore()
        this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 4, elapsedTime)
        return
      }
      if (vehiclesAim) {
        let col = 5
        if (!tank.occupied) {
          col = 7 // Parked open glass canopy
        } else if (tank.hitFlash > 0) {
          col = 6 // Impact spark recoil
        } else if (tank.recoil > 1.2) {
          col = 4 // Heavy cyan plasma cannon blast
        } else if (tank.fireCooldown > 0.03) {
          if (tank.turretElevation > 0.22) col = 0
          else if (tank.turretElevation < -1.1) col = 3
          else if (tank.turretElevation < -0.3) col = 2
          else col = 1
        } else {
          col = 5 // High-thrust hover banking
        }
        mainCtx.save()
        mainCtx.translate(
          Math.round(sx + tank.width / 2),
          Math.round(sy + tank.height / 2 + hoverBob)
        )
        if (Math.abs(bankTilt) > 0.004) mainCtx.rotate(bankTilt)
        this.drawSheetFrame(
          mainCtx,
          vehiclesAim,
          col,
          0,
          0,
          tank.height / 2,
          60,
          { flipX: tank.facing === -1, flash: tank.hitFlash > 0 }
        )
        mainCtx.restore()
        this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 4, elapsedTime)
        return
      }
      const arcaneSheet = getLoadedSprite('arcaneSheet')
      if (arcaneSheet) {
        const col =
          tank.recoil > 1.2 || tank.fireCooldown > 0.03
            ? 6
            : 4 + (Math.floor(elapsedTime * 8) % 2)
        this.drawSheetFrame(
          mainCtx,
          arcaneSheet,
          col,
          3,
          sx + tank.width / 2,
          sy + tank.height + hoverBob,
          60,
          {
            flipX: tank.facing === -1,
            flash: tank.hitFlash > 0,
          }
        )
        this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 4, elapsedTime)
        return
      }
    }

    // Mission 2 Rocket-Jumping Strider Assault Mech (canonical `walker_sheet` Row 1 Frames 6-7 for jump/land!)
    if (tank.kind === 'walker') {
      const landSq = tank.landSquash ?? 0
      const walkerSheet = getLoadedSprite('walkerSheet')
      if (walkerSheet) {
        let row = 0
        let col = 0
        if (!tank.occupied) {
          row = 1
          col = 6 // Parked open cockpit hatch waiting to board
        } else if (!tank.grounded || landSq > 0.02) {
          row = 0
          col = landSq > 0.02 ? 6 : tank.vy < 30 ? 5 : 6 // Row 1 Frames 6-7: blazing jet ascent & landing tuck
        } else if (tank.hitFlash > 0) {
          row = 1
          col = 5 // Hit spark recoil
        } else if (tank.recoil > 1.2) {
          row = 1
          col = 4 // Heavy shoulder frag-mortar blast
        } else if (tank.fireCooldown > 0.03) {
          row = 1
          if (tank.turretElevation > 0.22) {
            col = 0 // Firing downward (-30 deg)
          } else if (tank.turretElevation < -1.1) {
            col = 3 // Firing straight up (+90 deg)
          } else if (tank.turretElevation < -0.3) {
            col = 2 // Firing diag-up (+45 deg)
          } else {
            col = 1 // Firing forward (0 deg)
          }
        } else if (Math.abs(tank.vx) > 2) {
          row = 0
          col = 1 + (Math.floor(tank.treadPhase * 0.6) % 4) // 4-frame hydraulic stride
        }

        // Bright downward rocket-jump thruster plume beneath the Strider's jump-jets
        if ((tank.jetTimer ?? 0) > 0 || (!tank.grounded && tank.vy < -25)) {
          const jetX = Math.round(sx + tank.width / 2 - tank.facing * 8)
          const jetY = Math.round(sy + 20)
          const flick = Math.floor(elapsedTime * 36) % 2
          const plumeH = 14 + flick * 5
          mainCtx.save()
          mainCtx.fillStyle = '#ea580c'
          mainCtx.fillRect(jetX - 5, jetY, 10, plumeH)
          mainCtx.fillRect(jetX - 3, jetY + plumeH, 6, 4)
          mainCtx.fillStyle = '#facc15'
          mainCtx.fillRect(jetX - 3, jetY, 6, plumeH - 2)
          mainCtx.fillStyle = '#ffffff'
          mainCtx.fillRect(jetX - 1, jetY, 2, Math.max(4, plumeH - 6))
          mainCtx.restore()
        }

        const walkerDriftX = row === 0 && col === 6 ? tank.facing * 3 : 0
        const airTilt = !tank.grounded
          ? tank.vy < 0
            ? -tank.facing * 0.09
            : tank.facing * 0.06
          : 0
        mainCtx.save()
        mainCtx.translate(
          Math.round(sx + tank.width / 2 + walkerDriftX),
          Math.round(sy + tank.height)
        )
        if (Math.abs(airTilt) > 0.004) mainCtx.rotate(airTilt)
        this.drawSheetFrame(mainCtx, walkerSheet, col, row, 0, 0, 66, {
          flipX: tank.facing === -1,
          flash: tank.hitFlash > 0,
          squashX: 1 + landSq * 0.85,
          squashY: 1 - landSq * 0.85,
        })
        mainCtx.restore()
        this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 6, elapsedTime)
        return
      }

      const anchorX = sx + tank.width / 2
      const anchorY = sy + tank.height
      const stride = Math.abs(tank.vx) > 2 ? Math.sin(tank.treadPhase * 0.9) : 0
      const bob = Math.abs(stride) * 2
      const jetting = (tank.jetTimer ?? 0) > 0 || !tank.grounded

      mainCtx.save()
      mainCtx.translate(Math.round(anchorX), Math.round(anchorY))
      if (tank.facing === -1) mainCtx.scale(-1, 1)
      if (tank.hitFlash > 0) mainCtx.filter = 'brightness(2.8)'

      // Articulated bipedal chicken-walker legs
      pxBox(mainCtx, -10 + stride * 5, -18 - bob, 7, 16, '#334155', '#94a3b8')
      pxBox(mainCtx, -12 + stride * 5, -5, 11, 5, '#1e293b', '#64748b')
      pxBox(mainCtx, 3 - stride * 5, -18 - bob, 7, 16, '#475569', '#cbd5e1')
      pxBox(mainCtx, 1 - stride * 5, -5, 11, 5, '#1e293b', '#64748b')

      // Rear jump-jet thruster pack (+ glowing blue-orange rocket exhaust!)
      pxBox(mainCtx, -19, -36 - bob, 9, 16, '#27272a', '#71717a')
      if (jetting) {
        const flameH = 10 + Math.floor(Math.sin(elapsedTime * 45) * 4)
        mainCtx.fillStyle = '#f97316'
        mainCtx.fillRect(-18, -20 - bob, 7, flameH)
        mainCtx.fillStyle = '#38bdf8'
        mainCtx.fillRect(-16, -20 - bob, 3, Math.max(4, flameH - 3))
      }

      // Armored Strider cockpit hull + bronze trim + amber visor
      pxBox(mainCtx, -12, -40 - bob, 26, 22, '#3b5231', '#688a55')
      pxBox(mainCtx, -9, -37 - bob, 20, 6, '#1e293b', '#64748b')
      mainCtx.fillStyle = tank.occupied ? '#38bdf8' : '#f59e0b'
      mainCtx.fillRect(3, Math.round(-35 - bob), 9, 4)
      pxBox(mainCtx, -6, -26 - bob, 12, 4, '#ca8a04', '#fde047')

      // Heavy rotating twin-linked autocannon arm
      mainCtx.save()
      mainCtx.translate(10, Math.round(-28 - bob))
      mainCtx.rotate(tank.turretElevation)
      const kick = Math.round(tank.recoil * 0.7)
      pxBox(mainCtx, -2 - kick, -4, 18, 8, '#334155', '#94a3b8')
      pxBox(mainCtx, 14 - kick, -3, 8, 2, '#64748b', '#e2e8f0')
      pxBox(mainCtx, 14 - kick, 1, 8, 2, '#64748b', '#e2e8f0')
      mainCtx.restore()

      mainCtx.restore()
      this.drawBoardPrompt(mainCtx, tank, player, sx, sy - 6, elapsedTime)
      return
    }

    const tankSheet = getLoadedSprite('tankSheet')
    if (tankSheet) {
      let hullCol = 0
      if (tank.recoil > 2.6) {
        hullCol = 5 // Dramatic nose kickback + cannon muzzle blast
      } else if (tank.recoil > 0.8) {
        hullCol = 6 // Recovery slam + barrel smoke
      } else if (!tank.grounded) {
        hullCol = 4 // Metal Slug airborne tank hop
      } else if (Math.abs(tank.vx) > 2) {
        hullCol = 1 + (Math.floor(tank.treadPhase * 0.6) % 3)
      }

      const bounce =
        Math.abs(tank.vx) > 2
          ? Math.sin(tank.treadPhase * 1.8) * 1.0
          : Math.sin(elapsedTime * 8) * 0.35
      const anchorX = sx + tank.width / 2
      const anchorY = sy + tank.height + bounce
      const flipX = tank.facing === -1
      const flash = tank.hitFlash > 0

      // 1. Draw Tankette Hull (Row 0) with chassis cannon recoil pitch & landing suspension squash
      const landSq = tank.landSquash ?? 0
      const pitch = -tank.facing * Math.min(0.08, tank.recoil * 0.022)
      mainCtx.save()
      mainCtx.translate(Math.round(anchorX), Math.round(anchorY))
      if (Math.abs(pitch) > 0.005) mainCtx.rotate(pitch)
      this.drawSheetFrame(mainCtx, tankSheet, hullCol, 0, 0, 0, 64, {
        flipX,
        flash,
        squashX: 1 + landSq * 0.7,
        squashY: 1 - landSq * 0.7,
      })
      mainCtx.restore()

      // 2. Draw Independent 4-Angle Firing Vulcan Turret (Row 1) docked on roof
      const mgFiring = tank.fireCooldown > 0.03
      let turretCol = 2
      if (tank.turretElevation > 0.18) {
        turretCol = mgFiring ? 1 : 0 // Aim / Fire DOWNWARD (-30 deg)
      } else if (tank.turretElevation < -1.05) {
        turretCol = mgFiring ? 7 : 6 // Aim / Fire STRAIGHT UP (+90 deg)
      } else if (tank.turretElevation < -0.14) {
        turretCol = mgFiring ? 5 : 4 // Aim / Fire DIAGONAL-UP (+45 deg)
      } else {
        turretCol = mgFiring ? 3 : 2 // Aim / Fire FORWARD (0 deg)
      }

      const roofY = anchorY - (hullCol === 5 ? 27 : 25)
      this.drawSheetFrame(
        mainCtx,
        tankSheet,
        turretCol,
        1,
        anchorX - tank.facing * 2,
        roofY,
        31,
        {
          flipX,
          flash,
        }
      )

      this.drawBoardPrompt(mainCtx, tank, player, sx, sy, elapsedTime)
      return
    }

    const sheet = getLoadedSprite('hereticsSheet')
    if (!sheet) {
      super.drawTank(mainCtx, tank, player, sx, sy, elapsedTime)
      return
    }

    let col = 4 + (Math.floor(tank.treadPhase * 0.5) % 2)
    if (tank.recoil > 1.2) {
      col = 6
    }
    const bounce =
      Math.abs(tank.vx) > 2
        ? Math.sin(tank.treadPhase * 1.8) * 1.2
        : Math.sin(elapsedTime * 8) * 0.4

    this.drawSheetFrame(
      mainCtx,
      sheet,
      col,
      3,
      sx + tank.width / 2,
      sy + tank.height + 2 + bounce,
      64,
      {
        flipX: tank.facing === -1,
        flash: tank.hitFlash > 0,
      }
    )
    this.drawBoardPrompt(mainCtx, tank, player, sx, sy, elapsedTime)
  }

  // -------------------------------------------------------------------------
  // RESCUED COMRADE POW (dedicated 8-frame comrade_sheet.png strip)
  // -------------------------------------------------------------------------
  override drawComrade(
    mainCtx: CanvasRenderingContext2D,
    c: ComradeState,
    sx: number,
    sy: number,
    elapsedTime: number
  ) {
    if (c.gone) return
    const sheet = getLoadedSprite('comradeSheet')
    if (!sheet) {
      super.drawComrade(mainCtx, c, sx, sy, elapsedTime)
      return
    }

    const running = c.freed && c.saluteTimer <= 0
    const fallSheet = getLoadedSprite('comradeFallSheet')
    // Warm high-contrast sandy-khaki tint so POWs never blend into the player's darker olive-drab uniform
    mainCtx.save()
    mainCtx.filter = 'sepia(0.32) brightness(1.18) saturate(1.15)'
    if (running && fallSheet) {
      if (c.grounded === false) {
        // Dedicated 2-frame mid-air panicked flail loop!
        const fCol = Math.floor(elapsedTime * 10 + c.id) % 2
        this.drawSheetFrame(mainCtx, fallSheet, fCol, 0, sx + 8, sy + 24, 44, {
          flipX: true,
        })
        mainCtx.restore()
        return
      }
      if ((c.landTimer ?? 0) > 0) {
        // Frame 2: heavy landing crouch -> Frame 3: recovery push-off into sprint
        const lCol = (c.landTimer ?? 0) > 0.1 ? 2 : 3
        this.drawSheetFrame(mainCtx, fallSheet, lCol, 0, sx + 8, sy + 24, 44, {
          flipX: true,
        })
        mainCtx.restore()
        return
      }
    }

    // Col 0-1: tied struggling | Col 2-3 (Frames 3-4): bearded POW salute | Col 4-7: 4-frame smooth run
    const col = !c.freed
      ? Math.floor(elapsedTime * 3.5 + c.id) % 2
      : c.saluteTimer > 0
        ? c.saluteTimer > 0.35
          ? 2
          : 3
        : 4 + (Math.floor(elapsedTime * 11) % 4)

    this.drawSheetFrame(mainCtx, sheet, col, 0, sx + 8, sy + 24, 44, {
      flipX: running,
    })
    mainCtx.restore()

    if (!c.freed && Math.floor(elapsedTime * 3) % 2 === 0) {
      mainCtx.fillStyle = '#09090b'
      mainCtx.font = 'bold 7px monospace'
      mainCtx.fillText('HELP!', sx - 3, sy - 6)
      mainCtx.fillStyle = '#fde047'
      mainCtx.fillText('HELP!', sx - 4, sy - 7)
    }
  }
}
