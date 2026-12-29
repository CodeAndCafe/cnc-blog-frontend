export type MonopolySfxName =
  | 'dice_roll'
  | 'token_step'
  | 'cash_register'
  | 'auction_gavel'
  | 'card_swoosh'
  | 'jail_clang'
  | 'build_thud'
  | 'victory_fanfare'
  | 'ui_click'
  | 'bankrupt_drop';

const SOUND_MUTE_STORAGE_KEY = 'cnc_mg_monopoly_muted_v1';

class MonopolySoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.isMuted()) return null;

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
    return this.ctx;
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

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          SOUND_MUTE_STORAGE_KEY,
          nextMuted ? '1' : '0',
        );
      } catch {
        // Ignore storage restrictions in private mode
      }
    }
  }

  public toggleMute(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  public play(name: MonopolySfxName): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
      switch (name) {
        case 'dice_roll':
          this.playWoodenDiceClatter(ctx, now);
          break;
        case 'token_step':
          this.playTokenStepTap(ctx, now);
          break;
        case 'cash_register':
          this.playCashChime(ctx, now);
          break;
        case 'auction_gavel':
          this.playGavelKnock(ctx, now);
          break;
        case 'card_swoosh':
          this.playCardSwoosh(ctx, now);
          break;
        case 'jail_clang':
          this.playJailClang(ctx, now);
          break;
        case 'build_thud':
          this.playBuildThud(ctx, now);
          break;
        case 'victory_fanfare':
          this.playVictoryFanfare(ctx, now);
          break;
        case 'bankrupt_drop':
          this.playBankruptDrop(ctx, now);
          break;
        case 'ui_click':
        default:
          this.playSoftClick(ctx, now);
          break;
      }
    } catch {
      // Ignore audio synthesis exceptions when browser autoplay policy blocks
    }
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    gainPeak: number,
    type: OscillatorType = 'sine',
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        startTime + durationSec,
      );
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.015);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    durationSec: number,
    gainPeak: number,
    filterType: BiquadFilterType,
    filterFreq: number,
    filterQ = 1.8,
  ): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.45));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(filterQ, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + durationSec + 0.01);
  }

  private playWoodenDiceClatter(ctx: AudioContext, now: number): void {
    const taps = [0, 0.055, 0.115, 0.18, 0.255];
    const freqs = [920, 1140, 860, 1020, 780];
    taps.forEach((offset, idx) => {
      const vol = 0.14 * (1 - idx * 0.12);
      this.playNoiseBurst(
        ctx,
        now + offset,
        0.045,
        vol,
        'bandpass',
        freqs[idx],
        3.2,
      );
      this.playTone(
        ctx,
        now + offset,
        freqs[idx] * 0.55,
        freqs[idx] * 0.35,
        0.038,
        vol * 0.45,
        'triangle',
      );
    });
  }

  private playTokenStepTap(ctx: AudioContext, now: number): void {
    this.playTone(ctx, now, 420, 260, 0.055, 0.11, 'triangle');
    this.playNoiseBurst(ctx, now, 0.025, 0.04, 'highpass', 1400, 1.0);
  }

  private playCashChime(ctx: AudioContext, now: number): void {
    this.playTone(ctx, now, 1046.5, 1046.5, 0.14, 0.09, 'sine');
    this.playTone(ctx, now + 0.075, 1318.5, 1318.5, 0.18, 0.1, 'sine');
    this.playTone(ctx, now + 0.15, 1568.0, 1568.0, 0.28, 0.11, 'triangle');
  }

  private playGavelKnock(ctx: AudioContext, now: number): void {
    const hits = [0, 0.14];
    for (const offset of hits) {
      this.playTone(ctx, now + offset, 210, 95, 0.11, 0.18, 'triangle');
      this.playNoiseBurst(ctx, now + offset, 0.05, 0.14, 'bandpass', 620, 2.5);
    }
  }

  private playCardSwoosh(ctx: AudioContext, now: number): void {
    const duration = 0.2;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      const env = Math.sin((i / sampleCount) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + duration);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playJailClang(ctx: AudioContext, now: number): void {
    const partials = [310, 465, 698, 932];
    partials.forEach((freq, idx) => {
      this.playTone(
        ctx,
        now,
        freq,
        freq * 0.985,
        0.38 - idx * 0.05,
        0.07 / (idx + 1),
        'square',
      );
    });
    this.playNoiseBurst(ctx, now, 0.08, 0.12, 'highpass', 1800, 1.2);
  }

  private playBuildThud(ctx: AudioContext, now: number): void {
    this.playTone(ctx, now, 175, 68, 0.13, 0.2, 'sine');
    this.playTone(ctx, now + 0.06, 523.25, 659.25, 0.12, 0.07, 'triangle');
  }

  private playVictoryFanfare(ctx: AudioContext, now: number): void {
    const notes: ReadonlyArray<readonly [number, number, number]> = [
      [0, 523.25, 0.14],
      [0.12, 659.25, 0.14],
      [0.24, 783.99, 0.16],
      [0.38, 1046.5, 0.48],
    ];
    for (const [offset, freq, dur] of notes) {
      this.playTone(ctx, now + offset, freq, freq, dur, 0.11, 'triangle');
      this.playTone(ctx, now + offset, freq * 0.5, freq * 0.5, dur, 0.05, 'sine');
    }
  }

  private playBankruptDrop(ctx: AudioContext, now: number): void {
    this.playTone(ctx, now, 392, 311, 0.18, 0.1, 'sawtooth');
    this.playTone(ctx, now + 0.17, 311, 220, 0.34, 0.1, 'sawtooth');
  }

  private playSoftClick(ctx: AudioContext, now: number): void {
    this.playTone(ctx, now, 680, 520, 0.032, 0.06, 'sine');
  }
}

export const monopolySfx = new MonopolySoundEngine();

export function playMonopolySfx(name: MonopolySfxName): void {
  monopolySfx.play(name);
}

export function isMonopolySfxMuted(): boolean {
  return monopolySfx.isMuted();
}

export function setMonopolySfxMuted(muted: boolean): void {
  monopolySfx.setMuted(muted);
}

export function toggleMonopolySfxMuted(): boolean {
  return monopolySfx.toggleMute();
}
