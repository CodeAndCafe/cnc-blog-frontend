/** Share of the full device resolution the arena is drawn at. */
export const RENDER_LEVELS = [1, 0.85, 0.7, 0.55] as const;

const WINDOW_FRAMES = 45;
const SLOW_FRAME_MS = 21;
const SMOOTH_FRAME_MS = 18.5;
const SMOOTH_WINDOWS_TO_RECOVER = 24;
const WORTHWHILE_GAIN = 0.92;

/**
 * Lowers the render resolution on machines that cannot hold 60 fps. A step
 * that does not help is undone: then pixels are not the bottleneck, as with a
 * 30 Hz display or a browser saving battery.
 */
export class FrameGovernor {
  private level = 0;
  private sum = 0;
  private count = 0;
  private smoothWindows = 0;
  private beforeStepMs: number | null = null;
  private locked = false;
  private recoveries = 0;

  public get scale(): number {
    return RENDER_LEVELS[this.level];
  }

  /** Feed one frame interval; true when `scale` has changed. */
  public sample(frameMs: number): boolean {
    if (this.locked) return false;
    // A single stall (tab switch, garbage collection) says nothing.
    this.sum += Math.min(60, frameMs);
    this.count += 1;
    if (this.count < WINDOW_FRAMES) return false;
    const mean = this.sum / this.count;
    this.sum = 0;
    this.count = 0;

    if (this.beforeStepMs !== null) {
      const helped = mean < this.beforeStepMs * WORTHWHILE_GAIN;
      this.beforeStepMs = null;
      if (!helped) {
        this.level = Math.max(0, this.level - 1);
        this.locked = true;
        return true;
      }
    }

    if (mean > SLOW_FRAME_MS && this.level < RENDER_LEVELS.length - 1) {
      this.beforeStepMs = mean;
      this.level += 1;
      this.smoothWindows = 0;
      return true;
    }

    this.smoothWindows = mean < SMOOTH_FRAME_MS ? this.smoothWindows + 1 : 0;
    if (
      this.level > 0 &&
      this.recoveries < 2 &&
      this.smoothWindows >= SMOOTH_WINDOWS_TO_RECOVER
    ) {
      this.level -= 1;
      this.recoveries += 1;
      this.smoothWindows = 0;
      return true;
    }
    return false;
  }
}
