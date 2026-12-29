import type { LowerBodyState, UpperBodyState } from './types'

/**
 * Per-frame animation metadata with variable frame durations and upper-body
 * anchor offsets so procedural multi-part rigs or future sprite sheets can
 * share identical snappy arcade timing.
 */
export interface AnimFrameMeta {
  index: number
  /** Variable duration in seconds (snappy active frames, weightier anticipation/recovery). */
  duration: number
  /** Horizontal offset for the decoupled upper-body anchor (pixels). */
  torsoOffsetX: number
  /** Vertical offset for the decoupled upper-body anchor (pixels). */
  torsoOffsetY: number
  /** Secondary vertical bob for the head/helmet. */
  headOffsetY: number
  /** Leg pose parameters for procedural multi-part articulation. */
  leftLegAngle: number
  rightLegAngle: number
  kneeBend: number
}

export interface UpperAnimFrameMeta {
  index: number
  duration: number
  recoilX: number
  armLiftY: number
  slashPhase: number
  throwPhase: number
}

export const LOWER_BODY_ANIMS: Record<
  LowerBodyState,
  readonly AnimFrameMeta[]
> = {
  idle: [
    {
      index: 0,
      duration: 0.44,
      torsoOffsetX: 0,
      torsoOffsetY: 0,
      headOffsetY: 0,
      leftLegAngle: -0.14,
      rightLegAngle: 0.16,
      kneeBend: 0.08,
    },
    {
      index: 1,
      duration: 0.36,
      torsoOffsetX: 0,
      torsoOffsetY: 1,
      headOffsetY: 1,
      leftLegAngle: -0.16,
      rightLegAngle: 0.18,
      kneeBend: 0.12,
    },
  ],
  // 6-frame Metal Slug pumping run with snappy passing frames & weightier push-off
  run: [
    {
      index: 0,
      duration: 0.075,
      torsoOffsetX: 1,
      torsoOffsetY: -1,
      headOffsetY: -1,
      leftLegAngle: -0.78,
      rightLegAngle: 0.68,
      kneeBend: 0.35,
    },
    {
      index: 1,
      duration: 0.055,
      torsoOffsetX: 1,
      torsoOffsetY: 1,
      headOffsetY: 0,
      leftLegAngle: -0.35,
      rightLegAngle: 0.25,
      kneeBend: 0.5,
    },
    {
      index: 2,
      duration: 0.055,
      torsoOffsetX: 1,
      torsoOffsetY: 0,
      headOffsetY: 0,
      leftLegAngle: 0.18,
      rightLegAngle: -0.22,
      kneeBend: 0.45,
    },
    {
      index: 3,
      duration: 0.075,
      torsoOffsetX: 1,
      torsoOffsetY: -1,
      headOffsetY: -1,
      leftLegAngle: 0.72,
      rightLegAngle: -0.75,
      kneeBend: 0.35,
    },
    {
      index: 4,
      duration: 0.055,
      torsoOffsetX: 1,
      torsoOffsetY: 1,
      headOffsetY: 0,
      leftLegAngle: 0.28,
      rightLegAngle: -0.32,
      kneeBend: 0.5,
    },
    {
      index: 5,
      duration: 0.055,
      torsoOffsetX: 1,
      torsoOffsetY: 0,
      headOffsetY: 0,
      leftLegAngle: -0.22,
      rightLegAngle: 0.18,
      kneeBend: 0.45,
    },
  ],
  jump: [
    {
      index: 0,
      duration: 0.05,
      torsoOffsetX: 0,
      torsoOffsetY: 2,
      headOffsetY: 1,
      leftLegAngle: -0.45,
      rightLegAngle: 0.4,
      kneeBend: 0.65,
    },
    {
      index: 1,
      duration: 0.2,
      torsoOffsetX: 1,
      torsoOffsetY: -1,
      headOffsetY: -1,
      leftLegAngle: -0.6,
      rightLegAngle: 0.55,
      kneeBend: 0.7,
    },
  ],
  fall: [
    {
      index: 0,
      duration: 0.14,
      torsoOffsetX: 0,
      torsoOffsetY: -1,
      headOffsetY: -1,
      leftLegAngle: -0.25,
      rightLegAngle: 0.35,
      kneeBend: 0.45,
    },
    {
      index: 1,
      duration: 0.14,
      torsoOffsetX: 0,
      torsoOffsetY: 0,
      headOffsetY: -1,
      leftLegAngle: -0.32,
      rightLegAngle: 0.42,
      kneeBend: 0.55,
    },
  ],
  land: [
    {
      index: 0,
      duration: 0.11,
      torsoOffsetX: 0,
      torsoOffsetY: 3,
      headOffsetY: 2,
      leftLegAngle: -0.35,
      rightLegAngle: 0.38,
      kneeBend: 0.65,
    },
  ],
  crouch: [
    {
      index: 0,
      duration: 0.45,
      torsoOffsetX: 0,
      torsoOffsetY: 6,
      headOffsetY: 5,
      leftLegAngle: -0.55,
      rightLegAngle: 0.5,
      kneeBend: 0.9,
    },
    {
      index: 1,
      duration: 0.4,
      torsoOffsetX: 0,
      torsoOffsetY: 7,
      headOffsetY: 6,
      leftLegAngle: -0.58,
      rightLegAngle: 0.52,
      kneeBend: 0.95,
    },
  ],
  crouch_walk: [
    {
      index: 0,
      duration: 0.09,
      torsoOffsetX: 1,
      torsoOffsetY: 6,
      headOffsetY: 5,
      leftLegAngle: -0.72,
      rightLegAngle: 0.42,
      kneeBend: 0.92,
    },
    {
      index: 1,
      duration: 0.07,
      torsoOffsetX: 1,
      torsoOffsetY: 7,
      headOffsetY: 6,
      leftLegAngle: -0.35,
      rightLegAngle: 0.25,
      kneeBend: 0.95,
    },
    {
      index: 2,
      duration: 0.09,
      torsoOffsetX: 1,
      torsoOffsetY: 6,
      headOffsetY: 5,
      leftLegAngle: -0.28,
      rightLegAngle: 0.7,
      kneeBend: 0.92,
    },
  ],
}

export const UPPER_BODY_ANIMS: Record<
  UpperBodyState,
  readonly UpperAnimFrameMeta[]
> = {
  idle: [
    {
      index: 0,
      duration: 0.44,
      recoilX: 0,
      armLiftY: 0,
      slashPhase: 0,
      throwPhase: 0,
    },
    {
      index: 1,
      duration: 0.38,
      recoilX: 0,
      armLiftY: 1,
      slashPhase: 0,
      throwPhase: 0,
    },
  ],
  // Snappy kickback -> brief hold -> recovery
  shoot: [
    {
      index: 0,
      duration: 0.045,
      recoilX: -3,
      armLiftY: -1,
      slashPhase: 0,
      throwPhase: 0,
    },
    {
      index: 1,
      duration: 0.055,
      recoilX: -1.5,
      armLiftY: 0,
      slashPhase: 0,
      throwPhase: 0,
    },
    {
      index: 2,
      duration: 0.07,
      recoilX: 0,
      armLiftY: 0,
      slashPhase: 0,
      throwPhase: 0,
    },
  ],
  // Anticipation -> fast active bayonet slash -> follow-through
  melee: [
    {
      index: 0,
      duration: 0.04,
      recoilX: -2,
      armLiftY: -2,
      slashPhase: 0.25,
      throwPhase: 0,
    },
    {
      index: 1,
      duration: 0.05,
      recoilX: 4,
      armLiftY: 0,
      slashPhase: 1.0,
      throwPhase: 0,
    },
    {
      index: 2,
      duration: 0.09,
      recoilX: 1,
      armLiftY: 1,
      slashPhase: 0.5,
      throwPhase: 0,
    },
  ],
  // Windup -> snappy throw -> follow-through
  grenade: [
    {
      index: 0,
      duration: 0.05,
      recoilX: -2,
      armLiftY: -3,
      slashPhase: 0,
      throwPhase: 0.3,
    },
    {
      index: 1,
      duration: 0.06,
      recoilX: 2,
      armLiftY: -1,
      slashPhase: 0,
      throwPhase: 1.0,
    },
    {
      index: 2,
      duration: 0.08,
      recoilX: 0,
      armLiftY: 1,
      slashPhase: 0,
      throwPhase: 0.4,
    },
  ],
}

export function sampleAnimFrame<T extends { duration: number }>(
  frames: readonly T[],
  time: number,
  loop = true
): T {
  const total = frames.reduce((sum, f) => sum + f.duration, 0)
  if (total <= 0) return frames[0]
  const t = loop
    ? ((time % total) + total) % total
    : Math.min(time, total - 0.0001)
  let acc = 0
  for (const frame of frames) {
    acc += frame.duration
    if (t < acc) return frame
  }
  return frames[frames.length - 1]
}
