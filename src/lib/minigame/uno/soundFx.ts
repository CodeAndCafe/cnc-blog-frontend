export type UnoSfxName =
  | 'card_flick'
  | 'deal_riffle'
  | 'card_slap'
  | 'reverse_whoosh'
  | 'skip_buzz'
  | 'stack_powerup'
  | 'challenge_gavel'
  | 'uno_trumpet'
  | 'uno_catch'
  | 'mercy_ko'
  | 'swap_whoosh'
  | 'victory_fanfare'
  | 'defeat_horn'
  | 'ui_click';

export interface PlayUnoSfxOptions {
  /** Stack magnitude (2, 4, 6, 8, 10+) to scale rising pitch on stack_powerup */
  stackCount?: number;
}

const UNO_SOUND_MUTE_STORAGE_KEY = 'cnc_mg_uno_muted_v1';

class UnoSoundEngine {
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
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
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
        window.localStorage.getItem(UNO_SOUND_MUTE_STORAGE_KEY) === '1';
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
          UNO_SOUND_MUTE_STORAGE_KEY,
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

  public play(name: UnoSfxName, options?: PlayUnoSfxOptions): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    try {
      switch (name) {
        case 'card_flick': {
          this.playFilteredNoise(ctx, out, now, 0.065, 'bandpass', 2400, 0.22);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.065);
          break;
        }
        case 'deal_riffle': {
          for (let i = 0; i < 6; i += 1) {
            const t = now + i * 0.042;
            this.playFilteredNoise(
              ctx,
              out,
              t,
              0.04,
              'bandpass',
              1900 + i * 240,
              0.16,
            );
          }
          break;
        }
        case 'card_slap': {
          this.playFilteredNoise(ctx, out, now, 0.085, 'highpass', 1100, 0.28);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.exponentialRampToValueAtTime(68, now + 0.09);
          gain.gain.setValueAtTime(0.24, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.11);
          break;
        }
        case 'reverse_whoosh': {
          this.playFilteredNoise(ctx, out, now, 0.22, 'bandpass', 1500, 0.15);
          this.playNotes(
            ctx,
            out,
            now,
            [440, 587.33, 783.99, 587.33],
            0.05,
            0.14,
            'sine',
          );
          break;
        }
        case 'skip_buzz': {
          for (let i = 0; i < 2; i += 1) {
            const t = now + i * 0.09;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(i === 0 ? 310 : 210, t);
            osc.frequency.exponentialRampToValueAtTime(120, t + 0.075);
            gain.gain.setValueAtTime(0.14, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(gain);
            gain.connect(out);
            osc.start(t);
            osc.stop(t + 0.085);
          }
          break;
        }
        case 'stack_powerup': {
          const boost = Math.min(1.65, 1 + (options?.stackCount ?? 2) * 0.04);
          this.playNotes(
            ctx,
            out,
            now,
            [329.63 * boost, 440 * boost, 554.37 * boost, 659.25 * boost],
            0.055,
            0.19,
            'sawtooth',
          );
          break;
        }
        case 'challenge_gavel': {
          this.playFilteredNoise(ctx, out, now, 0.14, 'lowpass', 720, 0.32);
          this.playNotes(
            ctx,
            out,
            now,
            [196, 233.08, 293.66, 392],
            0.07,
            0.2,
            'triangle',
          );
          break;
        }
        case 'uno_trumpet': {
          this.playNotes(
            ctx,
            out,
            now,
            [523.25, 659.25, 783.99, 1046.5],
            0.075,
            0.22,
            'sawtooth',
          );
          break;
        }
        case 'uno_catch': {
          this.playNotes(
            ctx,
            out,
            now,
            [880, 659.25, 880, 1174.66],
            0.065,
            0.2,
            'square',
          );
          break;
        }
        case 'mercy_ko': {
          this.playFilteredNoise(ctx, out, now, 0.44, 'lowpass', 520, 0.42);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(32, now + 0.46);
          gain.gain.setValueAtTime(0.36, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.5);
          this.playNotes(
            ctx,
            out,
            now + 0.05,
            [392, 311.13, 233.08, 155.56],
            0.08,
            0.18,
            'triangle',
          );
          break;
        }
        case 'swap_whoosh': {
          this.playNotes(
            ctx,
            out,
            now,
            [392, 523.25, 659.25, 523.25, 783.99],
            0.045,
            0.16,
            'triangle',
          );
          break;
        }
        case 'victory_fanfare': {
          this.playNotes(
            ctx,
            out,
            now,
            [523.25, 659.25, 783.99, 1046.5, 1318.51],
            0.1,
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
            [349.23, 311.13, 261.63, 196],
            0.14,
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

const unoSoundSingleton = new UnoSoundEngine();

export function playUnoSfx(
  name: UnoSfxName,
  options?: PlayUnoSfxOptions,
): void {
  unoSoundSingleton.play(name, options);
}

export function isUnoSfxMuted(): boolean {
  return unoSoundSingleton.isMuted();
}

export function setUnoSfxMuted(muted: boolean): void {
  unoSoundSingleton.setMuted(muted);
}

export function toggleUnoSfxMuted(): boolean {
  return unoSoundSingleton.toggleMute();
}
