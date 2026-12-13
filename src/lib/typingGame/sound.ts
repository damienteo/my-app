/**
 * Lightweight procedural Web Audio API retro SFX synthesizer (0 KB audio assets).
 * Starts muted by default; AudioContext is lazily created only when unmuted.
 */
export class RetroSoundEngine {
  private ctx: AudioContext | null = null
  private muted = true

  setMuted(muted: boolean): void {
    this.muted = muted
    if (!muted) {
      this.ensureContext()
    }
  }

  isMuted(): boolean {
    return this.muted
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      )
    }
    gain.gain.setValueAtTime(volume, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration + 0.01)
  }

  playShot(): void {
    this.tone(680, 220, 0.055, 'square', 0.06)
  }

  playMistype(): void {
    this.tone(150, 95, 0.09, 'sawtooth', 0.07)
  }

  playKill(isBoss: boolean): void {
    if (isBoss) {
      this.tone(320, 70, 0.25, 'sawtooth', 0.11, 0)
      this.tone(440, 880, 0.14, 'square', 0.08, 0.16)
      this.tone(660, 1180, 0.2, 'square', 0.08, 0.28)
      return
    }
    this.tone(260, 90, 0.11, 'square', 0.08)
    this.tone(520, 780, 0.08, 'triangle', 0.06, 0.04)
  }

  playBossHit(): void {
    this.tone(220, 110, 0.14, 'sawtooth', 0.09)
    this.tone(480, 640, 0.09, 'square', 0.07, 0.05)
  }

  playDamage(): void {
    this.tone(180, 55, 0.22, 'sawtooth', 0.12)
    this.tone(120, 42, 0.24, 'square', 0.09, 0.04)
  }

  playPowerUp(kind: 'medkit' | 'freeze'): void {
    if (kind === 'medkit') {
      this.tone(523, 659, 0.09, 'triangle', 0.09, 0)
      this.tone(659, 784, 0.09, 'triangle', 0.09, 0.08)
      this.tone(784, 1046, 0.14, 'triangle', 0.09, 0.16)
    } else {
      this.tone(980, 420, 0.18, 'sine', 0.09, 0)
      this.tone(740, 1280, 0.16, 'triangle', 0.07, 0.08)
    }
  }

  playWaveStart(isBoss: boolean): void {
    if (isBoss) {
      this.tone(165, 165, 0.18, 'sawtooth', 0.09, 0)
      this.tone(146, 146, 0.18, 'sawtooth', 0.09, 0.22)
      this.tone(110, 98, 0.32, 'sawtooth', 0.1, 0.44)
    } else {
      this.tone(440, 440, 0.08, 'square', 0.06, 0)
      this.tone(554, 554, 0.08, 'square', 0.06, 0.09)
      this.tone(659, 659, 0.14, 'square', 0.06, 0.18)
    }
  }

  playGameOver(): void {
    this.tone(330, 294, 0.18, 'sawtooth', 0.09, 0)
    this.tone(262, 220, 0.2, 'sawtooth', 0.09, 0.2)
    this.tone(196, 98, 0.4, 'sawtooth', 0.1, 0.42)
  }

  dispose(): void {
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {})
    }
    this.ctx = null
  }
}
