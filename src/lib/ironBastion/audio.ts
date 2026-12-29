import type { SoundEvent } from './types'

let audioCtx: AudioContext | null = null
let masterBus: AudioNode | null = null
let transitionBus: GainNode | null = null
const activeTransitionNodes = new Set<AudioScheduledSourceNode>()
const activeAllNodes = new Set<AudioScheduledSourceNode>()
const activeEventCounts: Partial<Record<SoundEvent, number>> = {}
const pendingTimeouts = new Set<ReturnType<typeof setTimeout>>()
const lastPlayedAt: Partial<Record<SoundEvent, number>> = {}

const MAX_CONCURRENT_VOICES = 14
const MAX_SAME_EVENT_VOICES = 3

const HIGH_PRIORITY_EVENTS = new Set<SoundEvent>([
  'player_hurt',
  'boss_roar',
  'rescue',
  'checkpoint',
  'victory',
])

const EVENT_COOLDOWN_MS: Partial<Record<SoundEvent, number>> = {
  las: 50,
  heavy: 50,
  tank_fire: 50,
  hit: 50,
  enemy_die: 50,
  thermic: 45,
  rocket: 45,
  explosion: 45,
}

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

export function stopAllAudio() {
  stopTransitionAudio()
  for (const tid of pendingTimeouts) {
    clearTimeout(tid)
  }
  pendingTimeouts.clear()
  for (const node of activeAllNodes) {
    try {
      node.stop()
      node.disconnect()
    } catch {
      // Ignore already-stopped nodes
    }
  }
  activeAllNodes.clear()
  for (const key of Object.keys(activeEventCounts) as SoundEvent[]) {
    activeEventCounts[key] = 0
  }
}

export function setAudioSuspended(suspended: boolean) {
  if (!audioCtx) return
  if (suspended) {
    stopTransitionAudio()
    if (audioCtx.state === 'running') {
      void audioCtx.suspend().catch(() => {})
    }
  } else if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {})
  }
}

function scheduleAudioTimeout(fn: () => void, ms: number) {
  const tid = setTimeout(() => {
    pendingTimeouts.delete(tid)
    fn()
  }, ms)
  pendingTimeouts.add(tid)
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

function trackNode(
  node: AudioScheduledSourceNode,
  event: SoundEvent,
  isTransition: boolean
) {
  activeAllNodes.add(node)
  activeEventCounts[event] = (activeEventCounts[event] ?? 0) + 1
  if (isTransition) activeTransitionNodes.add(node)
  node.onended = () => {
    activeAllNodes.delete(node)
    if (isTransition) activeTransitionNodes.delete(node)
    activeEventCounts[event] = Math.max(0, (activeEventCounts[event] ?? 1) - 1)
  }
}

function playTone(
  ctx: AudioContext,
  event: SoundEvent,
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
  trackNode(osc, event, isTransition)
  osc.start(now)
  osc.stop(now + duration)
}

function playNoiseBurst(
  ctx: AudioContext,
  event: SoundEvent,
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
  trackNode(src, event, isTransition)
  src.start(now)
  src.stop(now + duration)
}

export function playSoundEvent(event: SoundEvent, muted: boolean) {
  if (muted) return
  const ctx = getAudioContext()
  if (!ctx) return

  // Enforce 40–50ms per-event cooldown + global/per-event polyphony caps so M6 Siege chaos never clips
  const nowMs = performance.now()
  const cooldownMs = EVENT_COOLDOWN_MS[event] ?? 40
  const prevMs = lastPlayedAt[event] ?? 0
  if (nowMs - prevMs < cooldownMs) return

  const isHighPriority = HIGH_PRIORITY_EVENTS.has(event)
  if (!isHighPriority) {
    if (activeAllNodes.size >= MAX_CONCURRENT_VOICES) return
    if ((activeEventCounts[event] ?? 0) >= MAX_SAME_EVENT_VOICES) return
  }
  lastPlayedAt[event] = nowMs

  // Mix hierarchy: gunfire sits cleanly beneath high-priority feedback (player hurt, boss roar, rescue, victory)
  switch (event) {
    case 'las':
      playTone(ctx, event, 880, 220, 0.08, 'sawtooth', 0.065)
      break
    case 'heavy':
    case 'tank_fire':
      playNoiseBurst(ctx, event, 0.07, 0.095, 1200)
      playTone(ctx, event, 180, 65, 0.07, 'square', 0.065)
      break
    case 'thermic':
      playNoiseBurst(ctx, event, 0.16, 0.14, 1800)
      playTone(ctx, event, 320, 75, 0.15, 'sawtooth', 0.085)
      break
    case 'rocket':
    case 'grenade':
      playTone(ctx, event, 300, 140, 0.12, 'triangle', 0.09)
      break
    case 'tank_cannon':
      playNoiseBurst(ctx, event, 0.25, 0.2, 480)
      playTone(ctx, event, 130, 34, 0.24, 'sawtooth', 0.14)
      break
    case 'tank_enter':
      playTone(ctx, event, 160, 420, 0.14, 'square', 0.1)
      break
    case 'tank_eject':
      playTone(ctx, event, 420, 190, 0.16, 'square', 0.11)
      break
    case 'melee':
      playNoiseBurst(ctx, event, 0.08, 0.1, 2600)
      break
    case 'hit':
      playTone(ctx, event, 240, 95, 0.05, 'square', 0.05)
      break
    case 'enemy_die':
      playTone(ctx, event, 290, 60, 0.13, 'sawtooth', 0.08)
      break
    case 'explosion':
      playNoiseBurst(ctx, event, 0.3, 0.18, 520)
      playTone(ctx, event, 110, 28, 0.26, 'sawtooth', 0.12)
      break
    case 'pickup':
      playTone(ctx, event, 520, 960, 0.12, 'triangle', 0.12)
      break
    case 'rescue':
    case 'checkpoint':
      playTone(ctx, event, 440, 660, 0.1, 'triangle', 0.14)
      scheduleAudioTimeout(
        () => playTone(ctx, event, 660, 880, 0.14, 'triangle', 0.14),
        90
      )
      break
    case 'player_hurt':
      playTone(ctx, event, 190, 65, 0.18, 'sawtooth', 0.17)
      break
    case 'boss_roar':
      playNoiseBurst(ctx, event, 0.35, 0.2, 420)
      playTone(ctx, event, 145, 42, 0.38, 'sawtooth', 0.19)
      break
    case 'victory':
      playTone(ctx, event, 523, 523, 0.12, 'triangle', 0.15)
      scheduleAudioTimeout(
        () => playTone(ctx, event, 659, 659, 0.12, 'triangle', 0.15),
        120
      )
      scheduleAudioTimeout(
        () => playTone(ctx, event, 784, 1046, 0.28, 'triangle', 0.16),
        240
      )
      break
    case 'gate_grind':
      playNoiseBurst(ctx, event, 0.42, 0.14, 360, true)
      playTone(ctx, event, 110, 62, 0.4, 'sawtooth', 0.09, true)
      break
    case 'tractor_beam':
      playTone(ctx, event, 220, 480, 0.45, 'sine', 0.1, true)
      playTone(ctx, event, 330, 660, 0.45, 'triangle', 0.055, true)
      break
    case 'hull_klaxon':
      playTone(ctx, event, 540, 390, 0.24, 'sawtooth', 0.09, true)
      break
    case 'warp_whoosh':
      playNoiseBurst(ctx, event, 0.34, 0.13, 1400, true)
      playTone(ctx, event, 420, 140, 0.32, 'sine', 0.1, true)
      break
    case 'dropship_thrust':
      playNoiseBurst(ctx, event, 0.45, 0.14, 480, true)
      playTone(ctx, event, 95, 130, 0.42, 'triangle', 0.09, true)
      break
  }
}
