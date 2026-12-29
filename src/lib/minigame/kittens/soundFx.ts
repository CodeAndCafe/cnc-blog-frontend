export type KittensSfxName =
  | 'card_flick'
  | 'fuse_tick'
  | 'defuse_laser'
  | 'nope_horn'
  | 'yup_chime'
  | 'cat_meow'
  | 'shuffle_riffle'
  | 'future_shimmer'
  | 'nuclear_boom'
  | 'implosion_vortex'
  | 'victory_fanfare'
  | 'defeat_horn'
  | 'ui_click';

export interface PlayKittensSfxOptions {
  /** Nope chain depth or bomb danger intensity (1..5) to scale pitch tension */
  intensity?: number;
}

const KITTENS_SOUND_MUTE_STORAGE_KEY = 'cnc_mg_kittens_muted_v1';

class KittensSoundEngine {
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean | null = null;

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof window === 'undefined' || this.isMuted()) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.masterBus) {
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.78, this.ctx.currentTime);
      gain.connect(this.ctx.destination);
      this.masterBus = gain;
    }
    return { ctx: this.ctx, out: this.masterBus };
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.7));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  public isMuted(): boolean {
    if (this.muted !== null) return this.muted;
    if (typeof window === 'undefined') return true;
    try {
      this.muted =
        window.localStorage.getItem(KITTENS_SOUND_MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          KITTENS_SOUND_MUTE_STORAGE_KEY,
          next ? '1' : '0',
        );
      } catch {
        // Ignore storage quota or private-mode errors
      }
    }
  }

  public toggleMute(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  public play(name: KittensSfxName, options?: PlayKittensSfxOptions): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const intensity = Math.max(1, Math.min(5, options?.intensity ?? 1));

    try {
      switch (name) {
        case 'card_flick': {
          this.playFilteredNoise(ctx, out, now, 0.065, 'bandpass', 2350, 0.22);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(510, now);
          osc.frequency.exponentialRampToValueAtTime(185, now + 0.055);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.065);
          break;
        }
        case 'fuse_tick': {
          this.playFilteredNoise(
            ctx,
            out,
            now,
            0.09,
            'highpass',
            3200 + intensity * 350,
            0.14,
          );
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          const freq = 660 + intensity * 120;
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.045);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.06);
          break;
        }
        case 'defuse_laser': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1320, now);
          osc.frequency.exponentialRampToValueAtTime(440, now + 0.14);
          osc.frequency.exponentialRampToValueAtTime(987.77, now + 0.28);
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.34);
          this.playNotes(
            ctx,
            out,
            now + 0.12,
            [587.33, 880, 1174.66],
            0.06,
            0.16,
            'triangle',
          );
          break;
        }
        case 'nope_horn': {
          const pitchDrop = 1 + (intensity - 1) * 0.06;
          for (let i = 0; i < 2; i += 1) {
            const t = now + i * 0.11;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime((i === 0 ? 370 : 255) * pitchDrop, t);
            osc.frequency.exponentialRampToValueAtTime(
              (i === 0 ? 290 : 155) * pitchDrop,
              t + 0.1,
            );
            gain.gain.setValueAtTime(0.22, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
            osc.connect(gain);
            gain.connect(out);
            osc.start(t);
            osc.stop(t + 0.12);
          }
          break;
        }
        case 'yup_chime': {
          const boost = 1 + (intensity - 1) * 0.06;
          this.playNotes(
            ctx,
            out,
            now,
            [523.25 * boost, 659.25 * boost, 783.99 * boost, 1046.5 * boost],
            0.055,
            0.19,
            'triangle',
          );
          break;
        }
        case 'cat_meow': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(860, now + 0.09);
          osc.frequency.exponentialRampToValueAtTime(430, now + 0.26);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.3);
          break;
        }
        case 'shuffle_riffle': {
          for (let i = 0; i < 7; i += 1) {
            const t = now + i * 0.038;
            this.playFilteredNoise(
              ctx,
              out,
              t,
              0.036,
              'bandpass',
              1800 + i * 220,
              0.17,
            );
          }
          break;
        }
        case 'future_shimmer': {
          this.playNotes(
            ctx,
            out,
            now,
            [659.25, 880, 1174.66, 1318.51, 1760],
            0.05,
            0.13,
            'sine',
          );
          break;
        }
        case 'nuclear_boom': {
          this.playFilteredNoise(ctx, out, now, 0.58, 'lowpass', 460, 0.48);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(140, now);
          osc.frequency.exponentialRampToValueAtTime(26, now + 0.58);
          gain.gain.setValueAtTime(0.42, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.64);
          break;
        }
        case 'implosion_vortex': {
          this.playFilteredNoise(ctx, out, now, 0.45, 'bandpass', 950, 0.28);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(920, now);
          osc.frequency.exponentialRampToValueAtTime(48, now + 0.44);
          gain.gain.setValueAtTime(0.28, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.5);
          break;
        }
        case 'victory_fanfare': {
          this.playNotes(
            ctx,
            out,
            now,
            [523.25, 659.25, 783.99, 1046.5, 1318.51],
            0.095,
            0.22,
            'triangle',
          );
          break;
        }
        case 'defeat_horn': {
          this.playNotes(
            ctx,
            out,
            now,
            [349.23, 311.13, 261.63, 185],
            0.13,
            0.18,
            'triangle',
          );
          break;
        }
        case 'ui_click': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(760, now);
          osc.frequency.exponentialRampToValueAtTime(510, now + 0.032);
          gain.gain.setValueAtTime(0.09, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.042);
          break;
        }
      }
    } catch {
      // Never disrupt gameplay if Web Audio throws
    }
  }

  private playFilteredNoise(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    duration: number,
    filterType: BiquadFilterType,
    freqHz: number,
    volume: number,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqHz, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playNotes(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    notes: number[],
    stepSec: number,
    volume: number,
    wave: OscillatorType,
  ): void {
    notes.forEach((hz, idx) => {
      const start = now + idx * stepSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(hz, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + stepSec * 2.1);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + stepSec * 2.2);
    });
  }
}

const kittensSoundSingleton = new KittensSoundEngine();

export function playKittensSfx(
  name: KittensSfxName,
  options?: PlayKittensSfxOptions,
): void {
  kittensSoundSingleton.play(name, options);
}

export function isKittensSfxMuted(): boolean {
  return kittensSoundSingleton.isMuted();
}

export function setKittensSfxMuted(muted: boolean): void {
  kittensSoundSingleton.setMuted(muted);
}

export function toggleKittensSfxMuted(): boolean {
  return kittensSoundSingleton.toggleMute();
}
