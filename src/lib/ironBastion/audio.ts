import type { SoundEvent } from './types'

let audioCtx: AudioContext | null = null
let masterBus: AudioNode | null = null
let transitionBus: GainNode | null = null
const activeTransitionNodes = new Set<AudioScheduledSourceNode>()
const lastPlayedAt: Partial<Record<SoundEvent, number>> = {}

export function stopTransitionAudio() {
  for (const node of activeTransitionNodes) {
    try {
      node.stop()
      node.disconnect()
    } catch {
      // Ignore already-stopped nodes
    }
  }
  activeTransitionNodes.clear()
  if (transitionBus && audioCtx) {
    const now = audioCtx.currentTime
    transitionBus.gain.cancelScheduledValues(now)
    transitionBus.gain.setValueAtTime(1, now)
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!Ctor) return null
    audioCtx = new Ctor()
    // Route all SFX through a dynamics compressor + master gain to prevent clipping on multi-hits
    const comp = audioCtx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.knee.value = 18
    comp.ratio.value = 8
    comp.attack.value = 0.003
    comp.release.value = 0.12
    const master = audioCtx.createGain()
    master.gain.value = 0.85
    comp.connect(master)
    master.connect(audioCtx.destination)
    masterBus = comp
    transitionBus = audioCtx.createGain()
    transitionBus.gain.value = 1
    transitionBus.connect(comp)
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  isTransition = false
) {
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freqStart, now)
  osc.frequency.exponentialRampToValueAtTime(
    Math.max(20, freqEnd),
    now + duration
  )
  gain.gain.setValueAtTime(gainPeak, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
  osc.connect(gain)
  gain.connect((isTransition ? transitionBus : masterBus) ?? ctx.destination)
  if (isTransition) {
    activeTransitionNodes.add(osc)
    osc.onended = () => activeTransitionNodes.delete(osc)
  }
  osc.start(now)
  osc.stop(now + duration)
}

function playNoiseBurst(
  ctx: AudioContext,
  duration: number,
  gainPeak: number,
  filterFreq = 900,
  isTransition = false
) {
  const sampleRate = ctx.sampleRate
  const length = Math.max(1, Math.floor(sampleRate * duration))
  const buffer = ctx.createBuffer(1, length, sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = filterFreq

  const gain = ctx.createGain()
  const now = ctx.currentTime
  gain.gain.setValueAtTime(gainPeak, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

  src.connect(filter)
  filter.connect(gain)
  gain.connect((isTransition ? transitionBus : masterBus) ?? ctx.destination)
  if (isTransition) {
    activeTransitionNodes.add(src)
    src.onended = () => activeTransitionNodes.delete(src)
  }
  src.start(now)
  src.stop(now + duration)
}

export function playSoundEvent(event: SoundEvent, muted: boolean) {
  if (muted) return
  const ctx = getAudioContext()
  if (!ctx) return

  // Per-event 35ms cooldown prevents simultaneous splash/multi-pellet hits from clipping
  const nowMs = performance.now()
  const prevMs = lastPlayedAt[event] ?? 0
  if (nowMs - prevMs < 35) return
  lastPlayedAt[event] = nowMs

  switch (event) {
    case 'las':
      playTone(ctx, 880, 220, 0.08, 'sawtooth', 0.08)
      break
    case 'heavy':
    case 'tank_fire':
      playNoiseBurst(ctx, 0.07, 0.12, 1200)
      playTone(ctx, 180, 65, 0.07, 'square', 0.08)
      break
    case 'thermic':
      playNoiseBurst(ctx, 0.16, 0.18, 1800)
      playTone(ctx, 320, 75, 0.15, 'sawtooth', 0.1)
      break
    case 'rocket':
    case 'grenade':
      playTone(ctx, 300, 140, 0.12, 'triangle', 0.1)
      break
    case 'tank_cannon':
      playNoiseBurst(ctx, 0.25, 0.24, 480)
      playTone(ctx, 130, 34, 0.24, 'sawtooth', 0.16)
      break
    case 'tank_enter':
      playTone(ctx, 160, 420, 0.14, 'square', 0.1)
      break
    case 'tank_eject':
      playTone(ctx, 420, 190, 0.16, 'square', 0.1)
      break
    case 'melee':
      playNoiseBurst(ctx, 0.08, 0.11, 2600)
      break
    case 'hit':
      playTone(ctx, 240, 95, 0.05, 'square', 0.06)
      break
    case 'enemy_die':
      playTone(ctx, 290, 60, 0.13, 'sawtooth', 0.09)
      break
    case 'explosion':
      playNoiseBurst(ctx, 0.3, 0.22, 520)
      playTone(ctx, 110, 28, 0.26, 'sawtooth', 0.14)
      break
    case 'pickup':
      playTone(ctx, 520, 960, 0.12, 'triangle', 0.11)
      break
    case 'rescue':
    case 'checkpoint':
      playTone(ctx, 440, 660, 0.1, 'triangle', 0.11)
      setTimeout(() => playTone(ctx, 660, 880, 0.14, 'triangle', 0.11), 90)
      break
    case 'player_hurt':
      playTone(ctx, 190, 65, 0.18, 'sawtooth', 0.14)
      break
    case 'boss_roar':
      playNoiseBurst(ctx, 0.35, 0.2, 420)
      playTone(ctx, 145, 42, 0.38, 'sawtooth', 0.16)
      break
    case 'victory':
      playTone(ctx, 523, 523, 0.12, 'triangle', 0.12)
      setTimeout(() => playTone(ctx, 659, 659, 0.12, 'triangle', 0.12), 120)
      setTimeout(() => playTone(ctx, 784, 1046, 0.28, 'triangle', 0.14), 240)
      break
    case 'gate_grind':
      playNoiseBurst(ctx, 0.42, 0.16, 360, true)
      playTone(ctx, 110, 62, 0.4, 'sawtooth', 0.1, true)
      break
    case 'tractor_beam':
      playTone(ctx, 220, 480, 0.45, 'sine', 0.11, true)
      playTone(ctx, 330, 660, 0.45, 'triangle', 0.06, true)
      break
    case 'hull_klaxon':
      playTone(ctx, 540, 390, 0.24, 'sawtooth', 0.1, true)
      break
    case 'warp_whoosh':
      playNoiseBurst(ctx, 0.34, 0.15, 1400, true)
      playTone(ctx, 420, 140, 0.32, 'sine', 0.11, true)
      break
    case 'dropship_thrust':
      playNoiseBurst(ctx, 0.45, 0.16, 480, true)
      playTone(ctx, 95, 130, 0.42, 'triangle', 0.1, true)
      break
  }
}
