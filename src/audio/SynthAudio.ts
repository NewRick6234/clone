import { GameEvent } from '../core/types';

export class SynthAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.35;
  private lastSoundTime = new Map<string, number>();

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  getVolume(): number {
    return this.volume;
  }

  private canPlay(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const prev = this.lastSoundTime.get(key) ?? 0;
    if (now - prev < minIntervalMs) return false;
    this.lastSoundTime.set(key, now);
    return true;
  }

  handleEvent(ev: GameEvent): void {
    switch (ev.type) {
      case 'shoot':
        if (this.canPlay('shoot', 48)) {
          this.playTone(540 + Math.random() * 140, 260, 0.055, 'triangle', 0.16);
        }
        break;
      case 'hit':
        if (this.canPlay('hit', 40)) {
          this.playTone(ev.crit ? 880 : 320, 140, 0.05, ev.crit ? 'sawtooth' : 'square', ev.crit ? 0.18 : 0.09);
        }
        break;
      case 'kill':
        if (this.canPlay('kill', 55)) {
          this.playTone(220, 75, 0.12, 'sawtooth', 0.18);
        }
        break;
      case 'playerHurt':
        if (this.canPlay('hurt', 120)) {
          this.playTone(170, 55, 0.24, 'sawtooth', 0.35);
        }
        break;
      case 'jump':
        if (this.canPlay('jump', 60)) {
          this.playTone(ev.air ? 340 : 240, ev.air ? 560 : 420, 0.08, 'sine', 0.16);
        }
        break;
      case 'pickup':
        if (this.canPlay('pickup', 45)) {
          this.playTone(ev.kind === 'heart' ? 520 : 720, ev.kind === 'heart' ? 880 : 1080, 0.08, 'sine', 0.14);
        }
        break;
      case 'explosion':
        if (this.canPlay('explosion', 80)) {
          this.playTone(130, 38, 0.22, 'sawtooth', 0.24);
        }
        break;
      case 'waveClear':
        this.playChord([440, 554.37, 659.25], 0.25);
        break;
      case 'waveStart':
        if (ev.hasBoss) {
          this.playChord([146.83, 174.61, 220], 0.38);
        }
        break;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainScale: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    const g = Math.max(0.001, this.volume * gainScale);
    gain.gain.setValueAtTime(g, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playChord(freqs: number[], duration: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    freqs.forEach((f, idx) => {
      setTimeout(() => {
        this.playTone(f, f * 1.02, duration, 'triangle', 0.16);
      }, idx * 55);
    });
  }
}
