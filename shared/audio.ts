import type { SoundEvent } from './types.js';

interface ToneStep {
  freq: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

const SOUND_RECIPES: Record<SoundEvent, ToneStep[]> = {
  move: [{ freq: 220, duration: 0.03, type: 'square', gain: 0.05 }],
  rotate: [{ freq: 330, duration: 0.045, type: 'square', gain: 0.06 }],
  hold: [{ freq: 260, duration: 0.05, type: 'triangle', gain: 0.06 }],
  drop: [{ freq: 140, duration: 0.07, type: 'square', gain: 0.08 }],
  lineClear: [
    { freq: 523.25, duration: 0.06, gain: 0.08 },
    { freq: 659.25, duration: 0.06, gain: 0.08 },
    { freq: 783.99, duration: 0.09, gain: 0.08 },
  ],
  tetris: [
    { freq: 523.25, duration: 0.06, gain: 0.09 },
    { freq: 659.25, duration: 0.06, gain: 0.09 },
    { freq: 783.99, duration: 0.06, gain: 0.09 },
    { freq: 1046.5, duration: 0.14, gain: 0.09 },
  ],
  gameOver: [
    { freq: 392, duration: 0.12, type: 'sawtooth', gain: 0.07 },
    { freq: 329.63, duration: 0.12, type: 'sawtooth', gain: 0.07 },
    { freq: 261.63, duration: 0.2, type: 'sawtooth', gain: 0.07 },
  ],
};

/**
 * Generates short procedural blips via the Web Audio API. No external audio
 * assets are used; every sound is synthesized on demand.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  play(event: SoundEvent): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const steps = SOUND_RECIPES[event];
    let startTime = ctx.currentTime;

    for (const step of steps) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = step.type ?? 'sine';
      osc.frequency.setValueAtTime(step.freq, startTime);
      const gain = step.gain ?? 0.06;
      gainNode.gain.setValueAtTime(gain, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + step.duration);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + step.duration);
      startTime += step.duration;
    }
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
