export type MonopolySfxName =
  | 'dice_roll'
  | 'token_step'
  | 'cash_register'
  | 'auction_gavel'
  | 'card_swoosh'
  | 'card_tile_glow'
  | 'card_roulette_tick'
  | 'card_positive'
  | 'card_negative'
  | 'jail_confirm_prompt'
  | 'vn_quick_win'
  | 'jail_clang'
  | 'build_thud'
  | 'victory_fanfare'
  | 'ui_click'
  | 'bankrupt_drop'
  | 'go_jackpot'
  | 'monopoly_fanfare'
  | 'hotel_upgrade'
  | 'doubles_spark';

export interface PlayMonopolySfxOptions {
  /** Optional 0-based hop index for pitch-ascending multi-step token moves. */
  stepIndex?: number;
  /** Optional 0..1 progress for pitch-ramping cues such as card_roulette_tick. */
  progress?: number;
  /** Optional pitch multiplier (e.g. 0.8..1.6) for fine-tuned cue variation. */
  pitchMultiplier?: number;
}

const SOUND_MUTE_STORAGE_KEY = 'cnc_mg_monopoly_muted_v1';

// Warm C-major pentatonic frequencies for ascending marimba token hops
const MARIMBA_SCALE_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.0, // A6
  2093.0, // C7
  2349.32, // D7
] as const;

class MonopolySoundEngine {
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean | null = null;
  private lastStepAtMs = 0;
  private stepStreak = 0;

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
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

    if (!this.masterBus) {
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.92, this.ctx.currentTime);
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-12, this.ctx.currentTime);
        comp.knee.setValueAtTime(18, this.ctx.currentTime);
        comp.ratio.setValueAtTime(4, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
        comp.release.setValueAtTime(0.14, this.ctx.currentTime);
        gain.connect(comp);
        comp.connect(this.ctx.destination);
      } else {
        gain.connect(this.ctx.destination);
      }
      this.masterBus = gain;
    }

    return { ctx: this.ctx, out: this.masterBus };
  }

  private getSharedNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * 0.65));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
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

  public play(name: MonopolySfxName, options?: PlayMonopolySfxOptions): void {
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    try {
      switch (name) {
        case 'dice_roll':
          this.playWoodenDiceClatter(ctx, out, now);
          break;
        case 'token_step':
          this.playMarimbaTokenHop(ctx, out, now, options?.stepIndex);
          break;
        case 'cash_register':
          this.playCashChime(ctx, out, now);
          break;
        case 'go_jackpot':
          this.playBrassCoinCascade(ctx, out, now);
          break;
        case 'auction_gavel':
          this.playGavelKnock(ctx, out, now);
          break;
        case 'card_swoosh':
          this.playCardSwoosh(ctx, out, now);
          break;
        case 'card_tile_glow':
          this.playCardTileGlow(ctx, out, now);
          break;
        case 'card_roulette_tick':
          this.playCardRouletteTick(ctx, out, now, options);
          break;
        case 'card_positive':
          this.playCardPositive(ctx, out, now);
          break;
        case 'card_negative':
          this.playCardNegative(ctx, out, now);
          break;
        case 'jail_confirm_prompt':
          this.playJailConfirmPrompt(ctx, out, now);
          break;
        case 'vn_quick_win':
          this.playVnQuickWin(ctx, out, now);
          break;
        case 'jail_clang':
          this.playJailClang(ctx, out, now);
          break;
        case 'build_thud':
          this.playBuildThud(ctx, out, now);
          break;
        case 'monopoly_fanfare':
        case 'hotel_upgrade':
          this.playCelebratoryArpeggio(ctx, out, now);
          break;
        case 'doubles_spark':
          this.playDoublesSpark(ctx, out, now);
          break;
        case 'victory_fanfare':
          this.playVictoryFanfare(ctx, out, now);
          break;
        case 'bankrupt_drop':
          this.playBankruptDrop(ctx, out, now);
          break;
        case 'ui_click':
        default:
          this.playSoftClick(ctx, out, now);
          break;
      }
    } catch {
      // Ignore audio synthesis exceptions when browser autoplay policy blocks
    }
  }

  private playTone(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    gainPeak: number,
    type: OscillatorType = 'sine',
    attackSec = 0.006,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        startTime + durationSec,
      );
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + attackSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(out);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private playFilteredTone(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    gainPeak: number,
    type: OscillatorType,
    cutoffStart: number,
    cutoffEnd: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        startTime + durationSec,
      );
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(60, cutoffStart), startTime);
    if (cutoffEnd !== cutoffStart) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(60, cutoffEnd),
        startTime + durationSec,
      );
    }
    filter.Q.setValueAtTime(1.2, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    durationSec: number,
    gainPeak: number,
    filterType: BiquadFilterType,
    filterFreqStart: number,
    filterQ = 1.8,
    filterFreqEnd?: number,
  ): void {
    const buffer = this.getSharedNoiseBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreqStart, startTime);
    if (
      typeof filterFreqEnd === 'number' &&
      filterFreqEnd !== filterFreqStart
    ) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(60, filterFreqEnd),
        startTime + durationSec,
      );
    }
    filter.Q.setValueAtTime(filterQ, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    const maxOffset = Math.max(0, buffer.duration - durationSec - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    src.start(startTime, offset, durationSec + 0.01);
  }

  // Multi-tap wooden dice cup rattle + dual ivory clack settle on mahogany felt
  private playWoodenDiceClatter(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const taps: ReadonlyArray<readonly [number, number, number, number]> = [
      [0.0, 1180, 740, 0.14],
      [0.042, 1380, 960, 0.13],
      [0.09, 1020, 680, 0.15],
      [0.145, 1460, 1040, 0.13],
      [0.21, 960, 620, 0.11],
      [0.275, 1120, 760, 0.09],
      [0.345, 840, 520, 0.075],
    ];

    for (const [offset, noiseFreq, bodyFreq, vol] of taps) {
      const jitter = (Math.random() - 0.5) * 45;
      this.playNoiseBurst(
        ctx,
        out,
        now + offset,
        0.036,
        vol,
        'bandpass',
        noiseFreq + jitter,
        3.6,
      );
      this.playTone(
        ctx,
        out,
        now + offset,
        bodyFreq + jitter * 0.5,
        (bodyFreq + jitter * 0.5) * 0.68,
        0.032,
        vol * 0.52,
        'triangle',
        0.002,
      );
    }

    // Crisp final ivory settle clack + warm felt thud
    this.playTone(
      ctx,
      out,
      now + 0.39,
      980,
      580,
      0.04,
      0.085,
      'triangle',
      0.002,
    );
    this.playTone(ctx, out, now + 0.415, 185, 92, 0.075, 0.11, 'sine', 0.004);
  }

  // Crisp marimba token hop pitch-ascending across multi-step moves
  private playMarimbaTokenHop(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    explicitStepIndex?: number,
  ): void {
    const nowMs = Date.now();
    let stepIdx: number;
    if (typeof explicitStepIndex === 'number' && explicitStepIndex >= 0) {
      stepIdx = explicitStepIndex % MARIMBA_SCALE_HZ.length;
    } else {
      if (nowMs - this.lastStepAtMs <= 380) {
        this.stepStreak = (this.stepStreak + 1) % MARIMBA_SCALE_HZ.length;
      } else {
        this.stepStreak = 0;
      }
      this.lastStepAtMs = nowMs;
      stepIdx = this.stepStreak;
    }

    const baseFreq = MARIMBA_SCALE_HZ[stepIdx];
    // Warm wooden marimba fundamental + 4th harmonic overtone + soft mallet transient
    this.playTone(
      ctx,
      out,
      now,
      baseFreq,
      baseFreq * 0.992,
      0.115,
      0.11,
      'triangle',
      0.003,
    );
    this.playTone(
      ctx,
      out,
      now,
      baseFreq * 3.98,
      baseFreq * 3.92,
      0.045,
      0.03,
      'sine',
      0.002,
    );
    this.playNoiseBurst(ctx, out, now, 0.018, 0.045, 'bandpass', 2200, 2.4);
  }

  // Warm vintage brass register ping + twin metallic coin shimmer
  private playCashChime(ctx: AudioContext, out: AudioNode, now: number): void {
    // Soft mechanical latch click
    this.playNoiseBurst(ctx, out, now, 0.025, 0.06, 'bandpass', 1800, 2.5);
    // Warm brass bell harmonic pair
    this.playTone(ctx, out, now + 0.015, 1046.5, 1046.5, 0.18, 0.09, 'sine');
    this.playTone(
      ctx,
      out,
      now + 0.015,
      2093.0,
      2093.0,
      0.11,
      0.035,
      'sine',
      0.003,
    );
    // Rising metallic coin chimes
    this.playTone(
      ctx,
      out,
      now + 0.08,
      1318.51,
      1318.51,
      0.22,
      0.095,
      'triangle',
    );
    this.playTone(ctx, out, now + 0.155, 1567.98, 1567.98, 0.32, 0.105, 'sine');
    this.playTone(
      ctx,
      out,
      now + 0.155,
      3135.96,
      3135.96,
      0.18,
      0.03,
      'sine',
      0.003,
    );
  }

  // Shimmering brass coin cascade for Passing GO (+2.000K) and Free Parking Jackpot
  private playBrassCoinCascade(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const cascade: ReadonlyArray<readonly [number, number, number]> = [
      [0.0, 1046.5, 0.18],
      [0.055, 1318.51, 0.2],
      [0.11, 1567.98, 0.22],
      [0.165, 1975.53, 0.24],
      [0.22, 2093.0, 0.36],
      [0.29, 2637.02, 0.42],
    ];
    for (const [offset, freq, dur] of cascade) {
      this.playTone(ctx, out, now + offset, freq, freq, dur, 0.085, 'sine');
      this.playTone(
        ctx,
        out,
        now + offset,
        freq * 0.5,
        freq * 0.5,
        dur * 0.9,
        0.045,
        'triangle',
      );
      this.playNoiseBurst(
        ctx,
        out,
        now + offset,
        0.018,
        0.035,
        'highpass',
        4200,
        1.2,
      );
    }
  }

  // Deep resonant walnut auction gavel strikes
  private playGavelKnock(ctx: AudioContext, out: AudioNode, now: number): void {
    const strikes: ReadonlyArray<readonly [number, number]> = [
      [0.0, 1.0],
      [0.145, 0.92],
      [0.275, 1.08],
    ];
    for (const [offset, amp] of strikes) {
      this.playTone(
        ctx,
        out,
        now + offset,
        215,
        74,
        0.135,
        0.2 * amp,
        'triangle',
        0.002,
      );
      this.playTone(
        ctx,
        out,
        now + offset,
        420,
        195,
        0.06,
        0.085 * amp,
        'sine',
        0.002,
      );
      this.playNoiseBurst(
        ctx,
        out,
        now + offset,
        0.055,
        0.14 * amp,
        'bandpass',
        620,
        2.6,
        340,
      );
    }
  }

  // Crisp linen card flick off the stacked deck
  private playCardSwoosh(ctx: AudioContext, out: AudioNode, now: number): void {
    // Thumb edge flick
    this.playNoiseBurst(ctx, out, now, 0.022, 0.08, 'highpass', 2400, 1.5);
    // Air swoosh sweep
    this.playNoiseBurst(
      ctx,
      out,
      now + 0.015,
      0.21,
      0.11,
      'bandpass',
      580,
      1.6,
      3200,
    );
    // Gentle magical reveal chime
    this.playTone(ctx, out, now + 0.14, 783.99, 1046.5, 0.14, 0.045, 'sine');
  }

  // Heavy metallic iron prison bars slam + locking latch bolt
  private playJailClang(ctx: AudioContext, out: AudioNode, now: number): void {
    // Heavy door impact thud
    this.playTone(ctx, out, now, 155, 48, 0.19, 0.22, 'sine', 0.002);
    // Inharmonic steel bar modal resonances
    const partials: ReadonlyArray<readonly [number, number, number]> = [
      [312, 0.44, 0.075],
      [478, 0.38, 0.06],
      [721, 0.34, 0.048],
      [1085, 0.28, 0.036],
      [1590, 0.22, 0.025],
    ];
    for (const [freq, dur, vol] of partials) {
      this.playTone(
        ctx,
        out,
        now,
        freq,
        freq * 0.985,
        dur,
        vol,
        'square',
        0.003,
      );
    }
    this.playNoiseBurst(ctx, out, now, 0.095, 0.13, 'highpass', 1750, 1.4);
    // Metallic latch bolt clack
    this.playTone(
      ctx,
      out,
      now + 0.14,
      1260,
      880,
      0.045,
      0.07,
      'triangle',
      0.002,
    );
  }

  // Solid timber placement thud + crisp rising fifth construction chime
  private playBuildThud(ctx: AudioContext, out: AudioNode, now: number): void {
    this.playTone(ctx, out, now, 178, 62, 0.14, 0.22, 'sine', 0.003);
    this.playNoiseBurst(ctx, out, now, 0.04, 0.1, 'bandpass', 520, 2.2);
    this.playTone(
      ctx,
      out,
      now + 0.055,
      523.25,
      523.25,
      0.12,
      0.075,
      'triangle',
    );
    this.playTone(
      ctx,
      out,
      now + 0.115,
      783.99,
      783.99,
      0.18,
      0.085,
      'triangle',
    );
  }

  // Celebratory chord arpeggio for Monopoly completion & Grand Hotel upgrade
  private playCelebratoryArpeggio(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const notes: ReadonlyArray<readonly [number, number, number]> = [
      [0.0, 523.25, 0.24],
      [0.075, 659.25, 0.26],
      [0.15, 783.99, 0.28],
      [0.225, 987.77, 0.3],
      [0.3, 1046.5, 0.44],
      [0.375, 1318.51, 0.52],
    ];
    // Warm sustained tonic foundation
    this.playFilteredTone(
      ctx,
      out,
      now,
      261.63,
      261.63,
      0.78,
      0.085,
      'sawtooth',
      900,
      420,
    );
    for (const [offset, freq, dur] of notes) {
      this.playTone(ctx, out, now + offset, freq, freq, dur, 0.085, 'triangle');
      this.playTone(
        ctx,
        out,
        now + offset,
        freq * 2,
        freq * 2,
        dur * 0.65,
        0.025,
        'sine',
      );
    }
  }

  // Bright twin sparkle chime for rolling Doubles
  private playDoublesSpark(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    this.playTone(ctx, out, now, 659.25, 659.25, 0.14, 0.075, 'triangle');
    this.playTone(ctx, out, now + 0.065, 987.77, 987.77, 0.18, 0.085, 'sine');
    this.playTone(ctx, out, now + 0.13, 1318.51, 1318.51, 0.26, 0.09, 'sine');
  }

  // Lush championship victory fanfare with warm brass, bass, and glockenspiel shimmer
  private playVictoryFanfare(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const melody: ReadonlyArray<readonly [number, number, number, number]> = [
      [0.0, 523.25, 392.0, 0.15],
      [0.13, 659.25, 523.25, 0.15],
      [0.26, 783.99, 659.25, 0.16],
      [0.41, 1046.5, 783.99, 0.22],
      [0.57, 987.77, 783.99, 0.14],
      [0.7, 1046.5, 659.25, 0.68],
    ];
    for (const [offset, leadHz, harmonyHz, dur] of melody) {
      this.playFilteredTone(
        ctx,
        out,
        now + offset,
        leadHz,
        leadHz,
        dur,
        0.105,
        'sawtooth',
        2600,
        1100,
      );
      this.playTone(
        ctx,
        out,
        now + offset,
        harmonyHz,
        harmonyHz,
        dur,
        0.065,
        'triangle',
      );
      this.playTone(
        ctx,
        out,
        now + offset,
        leadHz * 0.5,
        leadHz * 0.5,
        dur,
        0.05,
        'sine',
      );
    }

    // Sparkling final glockenspiel chord flourish
    const chord = [1046.5, 1318.51, 1567.98, 2093.0];
    chord.forEach((freq, idx) => {
      this.playTone(
        ctx,
        out,
        now + 0.72 + idx * 0.04,
        freq,
        freq,
        0.55,
        0.04,
        'sine',
      );
    });
  }

  // Dramatic descending brass drop for bankruptcy
  private playBankruptDrop(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const notes: ReadonlyArray<readonly [number, number, number]> = [
      [0.0, 392.0, 0.18],
      [0.17, 369.99, 0.18],
      [0.34, 349.23, 0.18],
      [0.51, 311.13, 0.42],
    ];
    for (const [offset, freq, dur] of notes) {
      this.playFilteredTone(
        ctx,
        out,
        now + offset,
        freq,
        freq * 0.94,
        dur,
        0.095,
        'sawtooth',
        950,
        360,
      );
      this.playTone(
        ctx,
        out,
        now + offset,
        freq * 0.5,
        freq * 0.47,
        dur,
        0.06,
        'triangle',
      );
    }
  }

  private playSoftClick(ctx: AudioContext, out: AudioNode, now: number): void {
    this.playTone(ctx, out, now, 760, 460, 0.032, 0.055, 'sine', 0.002);
  }

  // Warm ascending crystalline shimmer when landing on Co Hoi / Khi Van
  private playCardTileGlow(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const shimmer: ReadonlyArray<readonly [number, number, number]> = [
      [0.0, 587.33, 0.24],
      [0.075, 880.0, 0.26],
      [0.15, 1174.66, 0.28],
      [0.23, 1760.0, 0.34],
    ];
    for (const [offset, freq, dur] of shimmer) {
      this.playTone(ctx, out, now + offset, freq, freq * 1.008, dur, 0.065, 'sine', 0.012);
      this.playTone(ctx, out, now + offset, freq * 0.5, freq * 0.5, dur * 0.85, 0.03, 'triangle', 0.012);
    }
    this.playNoiseBurst(ctx, out, now + 0.04, 0.28, 0.035, 'bandpass', 2600, 3.2, 4600);
  }

  // Crisp mechanical roulette wheel tick with optional progress/pitch sweep
  private playCardRouletteTick(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    options?: PlayMonopolySfxOptions,
  ): void {
    const progress =
      typeof options?.progress === 'number'
        ? Math.max(0, Math.min(1, options.progress))
        : typeof options?.stepIndex === 'number'
          ? Math.min(1, Math.max(0, options.stepIndex) / 14)
          : 0.5;
    const mult =
      typeof options?.pitchMultiplier === 'number' && options.pitchMultiplier > 0
        ? options.pitchMultiplier
        : 0.88 + progress * 0.44;
    const freq = 1120 * mult;
    this.playTone(ctx, out, now, freq, freq * 0.62, 0.028, 0.085, 'triangle', 0.001);
    this.playNoiseBurst(ctx, out, now, 0.016, 0.06, 'bandpass', 2800 * mult, 3.4);
  }

  // Joyous ascending harp + warm brass major-9th celebration arpeggio
  private playCardPositive(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const arp: ReadonlyArray<readonly [number, number, number]> = [
      [0.0, 523.25, 0.26],
      [0.055, 659.25, 0.28],
      [0.11, 783.99, 0.3],
      [0.165, 987.77, 0.32],
      [0.22, 1174.66, 0.4],
      [0.28, 1567.98, 0.48],
    ];
    this.playFilteredTone(ctx, out, now, 261.63, 261.63, 0.65, 0.08, 'sawtooth', 1200, 520);
    for (const [offset, freq, dur] of arp) {
      this.playTone(ctx, out, now + offset, freq, freq, dur, 0.085, 'triangle', 0.004);
      this.playTone(ctx, out, now + offset, freq * 2, freq * 2, dur * 0.6, 0.028, 'sine', 0.004);
    }
  }

  // Dramatic descending minor trombone + low thunder rumble
  private playCardNegative(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const brass: ReadonlyArray<readonly [number, number, number]> = [
      [0.0, 349.23, 0.17],
      [0.15, 311.13, 0.17],
      [0.3, 277.18, 0.22],
      [0.48, 220.0, 0.44],
    ];
    for (const [offset, freq, dur] of brass) {
      this.playFilteredTone(ctx, out, now + offset, freq, freq * 0.96, dur, 0.105, 'sawtooth', 980, 320);
      this.playTone(ctx, out, now + offset, freq * 0.5, freq * 0.48, dur, 0.065, 'triangle');
    }
    this.playNoiseBurst(ctx, out, now + 0.06, 0.52, 0.11, 'lowpass', 260, 1.1, 95);
    this.playTone(ctx, out, now + 0.08, 92, 46, 0.48, 0.13, 'sine', 0.02);
  }

  // Tense brass alert chime when prompted to use or save GOOJF
  private playJailConfirmPrompt(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    this.playFilteredTone(ctx, out, now, 440.0, 440.0, 0.18, 0.085, 'sawtooth', 1400, 620);
    this.playTone(ctx, out, now, 523.25, 523.25, 0.18, 0.055, 'triangle');
    this.playFilteredTone(ctx, out, now + 0.19, 415.3, 415.3, 0.34, 0.095, 'sawtooth', 1350, 480);
    this.playTone(ctx, out, now + 0.19, 622.25, 622.25, 0.34, 0.06, 'triangle');
  }

  // Grand celebratory fanfare for Vietnam Quick Win (3 Monopolies / 4 Stations)
  private playVnQuickWin(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
  ): void {
    const brass: ReadonlyArray<readonly [number, number, number, number]> = [
      [0.0, 523.25, 392.0, 0.12],
      [0.11, 659.25, 523.25, 0.12],
      [0.22, 783.99, 659.25, 0.14],
      [0.35, 1046.5, 783.99, 0.2],
      [0.52, 1174.66, 880.0, 0.16],
      [0.66, 1318.51, 1046.5, 0.64],
    ];
    for (const [offset, lead, harm, dur] of brass) {
      this.playFilteredTone(ctx, out, now + offset, lead, lead, dur, 0.11, 'sawtooth', 2900, 1200);
      this.playTone(ctx, out, now + offset, harm, harm, dur, 0.07, 'triangle');
      this.playTone(ctx, out, now + offset, lead * 0.5, lead * 0.5, dur, 0.05, 'sine');
    }
    const sparkles = [1046.5, 1318.51, 1567.98, 2093.0, 2637.02];
    sparkles.forEach((hz, idx) => {
      this.playTone(ctx, out, now + 0.68 + idx * 0.038, hz, hz, 0.5, 0.045, 'sine');
    });
  }
}

export const monopolySfx = new MonopolySoundEngine();

export function playMonopolySfx(
  name: MonopolySfxName,
  options?: PlayMonopolySfxOptions,
): void {
  monopolySfx.play(name, options);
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
