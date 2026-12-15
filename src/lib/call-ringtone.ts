/**
 * Pure Web Audio API dual-tone ringtone generator for incoming calls.
 * Autoplay-safe (zero external audio assets, zero unhandled promise rejections).
 */

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    webkitAudioContext?: AudioContextCtor;
  };
  return window.AudioContext || win.webkitAudioContext || null;
}

class CallRingtoneController {
  private ctx: AudioContext | null = null;
  private cycleTimer: ReturnType<typeof setInterval> | null = null;
  private activeNodes: Array<{ stop: () => void }> = [];
  private isPlaying = false;
  private unlockHandler: (() => void) | null = null;

  public startIncoming(): void {
    if (typeof window === 'undefined') return;
    if (this.isPlaying) return;
    this.isPlaying = true;

    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return;

    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
      }
    } catch {
      this.isPlaying = false;
      return;
    }

    const startCadence = () => {
      if (!this.isPlaying) return;
      this.playDoubleRingPulse();
      if (this.cycleTimer !== null) {
        clearInterval(this.cycleTimer);
      }
      this.cycleTimer = setInterval(() => {
        if (!this.isPlaying) return;
        this.playDoubleRingPulse();
      }, 3_400);
    };

    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (this.isPlaying) {
            this.removeUnlockListener();
            startCadence();
          }
        })
        .catch(() => {
          // Browser blocked autoplay before user gesture; wait silently for interaction.
          this.attachUnlockListener(startCadence);
        });
    } else {
      startCadence();
    }
  }

  public stop(): void {
    this.isPlaying = false;
    this.removeUnlockListener();

    if (this.cycleTimer !== null) {
      clearInterval(this.cycleTimer);
      this.cycleTimer = null;
    }

    for (const node of this.activeNodes) {
      try {
        node.stop();
      } catch {
        // Ignore already stopped oscillators
      }
    }
    this.activeNodes = [];

    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {
        // Ignore suspend errors
      });
    }
  }

  private attachUnlockListener(onUnlocked: () => void): void {
    if (typeof window === 'undefined' || this.unlockHandler) return;
    const handler = () => {
      this.removeUnlockListener();
      if (!this.isPlaying || !this.ctx) return;
      this.ctx
        .resume()
        .then(() => {
          if (this.isPlaying) {
            onUnlocked();
          }
        })
        .catch(() => {
          // Ignore resume failure
        });
    };
    this.unlockHandler = handler;
    window.addEventListener('pointerdown', handler, {
      once: true,
      passive: true,
    });
    window.addEventListener('keydown', handler, { once: true, passive: true });
  }

  private removeUnlockListener(): void {
    if (typeof window === 'undefined' || !this.unlockHandler) return;
    window.removeEventListener('pointerdown', this.unlockHandler);
    window.removeEventListener('keydown', this.unlockHandler);
    this.unlockHandler = null;
  }

  private playDoubleRingPulse(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Two gentle dual-tone pulses (440 Hz + 523.25 Hz C5 harmonic)
    this.scheduleBurst(ctx, now, 0.52);
    this.scheduleBurst(ctx, now + 0.72, 0.52);
  }

  private scheduleBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
  ): void {
    try {
      const gain = ctx.createGain();
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();

      oscA.type = 'sine';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(440, startTime);
      oscB.frequency.setValueAtTime(523.25, startTime);

      const peakGain = 0.055;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.04);
      gain.gain.setValueAtTime(peakGain, startTime + duration - 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      oscA.connect(gain);
      oscB.connect(gain);
      gain.connect(ctx.destination);

      const handle = {
        stop: () => {
          try {
            oscA.stop();
          } catch {
            // noop
          }
          try {
            oscB.stop();
          } catch {
            // noop
          }
          try {
            oscA.disconnect();
            oscB.disconnect();
            gain.disconnect();
          } catch {
            // noop
          }
        },
      };

      this.activeNodes.push(handle);

      oscA.onended = () => {
        this.activeNodes = this.activeNodes.filter((n) => n !== handle);
        try {
          oscA.disconnect();
          oscB.disconnect();
          gain.disconnect();
        } catch {
          // noop
        }
      };

      oscA.start(startTime);
      oscB.start(startTime);
      oscA.stop(startTime + duration + 0.02);
      oscB.stop(startTime + duration + 0.02);
    } catch {
      // Ignore Web Audio errors on restricted devices
    }
  }
}

export const callRingtone = new CallRingtoneController();
