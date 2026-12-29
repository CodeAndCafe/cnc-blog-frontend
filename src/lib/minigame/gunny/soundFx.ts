import type { WeaponId } from '@/lib/minigame/gunny/types';

export type GunnySfxName =
  | 'charge_tick'
  | 'fire_cannon'
  | 'fire_lightning'
  | 'fire_dart'
  | 'fire_dragon'
  | 'fire_fly'
  | 'fire_frost'
  | 'explosion_heavy'
  | 'explosion_crater'
  | 'ice_shatter'
  | 'crit_boom'
  | 'abyss_ko'
  | 'pow_roar'
  | 'heal_chime'
  | 'item_use'
  | 'wind_shift'
  | 'boss_warning'
  | 'walk_step'
  | 'victory_fanfare'
  | 'defeat_horn'
  | 'ui_click';

export interface PlayGunnySfxOptions {
  /** 0..1 progress for charge pitch climb */
  progress?: number;
  weaponId?: WeaponId;
}

const SOUND_MUTE_STORAGE_KEY = 'cnc_mg_gunny_muted_v1';

class GunnySoundEngine {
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
      gain.gain.setValueAtTime(0.82, this.ctx.currentTime);
      gain.connect(this.ctx.destination);
      this.masterBus = gain;
    }
    return { ctx: this.ctx, out: this.masterBus };
  }

  /** Open the audio device ahead of the first sound. */
  public prewarm(): void {
    const audio = this.ensureContext();
    if (audio) this.getNoiseBuffer(audio.ctx);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.6));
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
      this.muted = window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
    }
  }

  public toggleMute(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  public play(name: GunnySfxName, options?: PlayGunnySfxOptions): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    try {
      switch (name) {
        case 'charge_tick': {
          const p = Math.max(0, Math.min(1, options?.progress ?? 0.5));
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(260 + p * 680, now);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.06);
          break;
        }
        case 'fire_cannon':
        case 'fire_dragon': {
          this.playBurstNoise(ctx, out, now, 0.24, 650, 0.34);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = name === 'fire_dragon' ? 'sawtooth' : 'sine';
          osc.frequency.setValueAtTime(name === 'fire_dragon' ? 280 : 185, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
          gain.gain.setValueAtTime(0.32, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.25);
          break;
        }
        case 'fire_lightning': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(1280, now);
          osc.frequency.exponentialRampToValueAtTime(260, now + 0.16);
          gain.gain.setValueAtTime(0.18, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.18);
          this.playBurstNoise(ctx, out, now, 0.12, 2400, 0.18);
          break;
        }
        case 'fire_dart':
        case 'fire_fly': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(name === 'fire_fly' ? 420 : 880, now);
          osc.frequency.exponentialRampToValueAtTime(
            name === 'fire_fly' ? 980 : 320,
            now + 0.19,
          );
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.21);
          break;
        }
        case 'fire_frost': {
          this.playChime(ctx, out, now, [987.77, 1318.51, 1760], 0.08, 0.14);
          break;
        }
        case 'explosion_heavy':
        case 'explosion_crater': {
          const dur = name === 'explosion_heavy' ? 0.42 : 0.3;
          this.playBurstNoise(ctx, out, now, dur, 480, 0.4);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(140, now);
          osc.frequency.exponentialRampToValueAtTime(28, now + dur);
          gain.gain.setValueAtTime(0.38, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + dur + 0.02);
          break;
        }
        case 'ice_shatter': {
          this.playBurstNoise(ctx, out, now, 0.16, 3600, 0.22);
          this.playChime(ctx, out, now, [1760, 1480, 1174, 880], 0.045, 0.16);
          break;
        }
        case 'crit_boom': {
          this.playBurstNoise(ctx, out, now, 0.35, 920, 0.38);
          this.playChime(ctx, out, now, [523.25, 783.99, 1046.5], 0.055, 0.22);
          break;
        }
        case 'abyss_ko': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(620, now);
          osc.frequency.exponentialRampToValueAtTime(75, now + 0.55);
          gain.gain.setValueAtTime(0.24, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.6);
          break;
        }
        case 'pow_roar': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(180, now);
          osc.frequency.exponentialRampToValueAtTime(640, now + 0.32);
          gain.gain.setValueAtTime(0.25, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.44);
          this.playChime(ctx, out, now + 0.06, [523.25, 659.25, 783.99, 1046.5], 0.06, 0.2);
          break;
        }
        case 'heal_chime': {
          this.playChime(ctx, out, now, [523.25, 659.25, 783.99, 1046.5], 0.07, 0.18);
          break;
        }
        case 'item_use': {
          this.playChime(ctx, out, now, [587.33, 880], 0.05, 0.14);
          break;
        }
        case 'wind_shift': {
          this.playBurstNoise(ctx, out, now, 0.25, 1400, 0.14);
          break;
        }
        case 'boss_warning': {
          this.playChime(ctx, out, now, [220, 196, 220, 174.6], 0.11, 0.24);
          break;
        }
        case 'walk_step': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(180, now);
          osc.frequency.exponentialRampToValueAtTime(90, now + 0.045);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.055);
          break;
        }
        case 'victory_fanfare': {
          this.playChime(
            ctx,
            out,
            now,
            [523.25, 659.25, 783.99, 1046.5, 1318.51],
            0.11,
            0.22,
          );
          break;
        }
        case 'defeat_horn': {
          this.playChime(ctx, out, now, [349.23, 311.13, 261.63, 196], 0.15, 0.2);
          break;
        }
        case 'ui_click': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(720, now);
          osc.frequency.exponentialRampToValueAtTime(480, now + 0.035);
          gain.gain.setValueAtTime(0.09, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.045);
          break;
        }
      }
    } catch {
      // Never break gameplay on audio synthesis errors
    }
  }

  private playBurstNoise(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    duration: number,
    filterHz: number,
    volume: number,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playChime(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    notes: number[],
    stepSec: number,
    volume: number,
  ): void {
    notes.forEach((hz, idx) => {
      const start = now + idx * stepSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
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

const gunnySoundSingleton = new GunnySoundEngine();

export function playGunnySfx(
  name: GunnySfxName,
  options?: PlayGunnySfxOptions,
): void {
  gunnySoundSingleton.play(name, options);
}

export function prewarmGunnySfx(): void {
  gunnySoundSingleton.prewarm();
}

export function playWeaponFireSfx(weaponId: WeaponId): void {
  switch (weaponId) {
    case 'samset':
      gunnySoundSingleton.play('fire_lightning');
      break;
    case 'phitieu':
    case 'boomerang':
      gunnySoundSingleton.play('fire_dart');
      break;
    case 'tulanh':
      gunnySoundSingleton.play('fire_frost');
      break;
    case 'ronglua':
      gunnySoundSingleton.play('fire_dragon');
      break;
    default:
      gunnySoundSingleton.play('fire_cannon');
      break;
  }
}

export function isGunnySfxMuted(): boolean {
  return gunnySoundSingleton.isMuted();
}

export function toggleGunnySfxMuted(): boolean {
  return gunnySoundSingleton.toggleMute();
}
