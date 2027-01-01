/** Slowest average frame that still counts as smooth (60 Hz plus jitter). */
const SMOOTH_FRAME_MS = 20;
const MIN_SAMPLES = 12;
const MAX_SAMPLE_MS = 100;

export interface FrameBudget {
  sample: (frameMs: number) => void;
  hasHeadroom: () => boolean;
}

/**
 * Tracks how fast a canvas loop really runs. Devices that hold about 60 fps keep
 * animating while the page scrolls, so the scene does not freeze and then jump.
 * Slower ones pause, which leaves the GPU to scrolling.
 */
export function createFrameBudget(): FrameBudget {
  let averageMs = 0;
  let samples = 0;
  return {
    sample(frameMs) {
      const value = Math.min(MAX_SAMPLE_MS, Math.max(0, frameMs));
      averageMs =
        samples === 0 ? value : averageMs + (value - averageMs) * 0.15;
      samples += 1;
    },
    hasHeadroom: () => samples >= MIN_SAMPLES && averageMs <= SMOOTH_FRAME_MS,
  };
}
