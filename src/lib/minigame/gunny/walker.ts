import {
  type GunnyWalkPose,
  MAX_STEPS_PER_MOVE,
  poseOf,
  walkOneStep,
  walkSteps,
} from '@/lib/minigame/gunny/prediction';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type { GunnyActorState } from '@/lib/minigame/gunny/types';

const WALK_STEPS_PER_SEC = 90;
/** A tap still moves as far as it always did. */
const MIN_STEPS_PER_TAP = 6;
/** Taps in quick succession travel as one request. */
const FLUSH_DELAY_MS = 110;

export interface GunnyWalkerHooks {
  terrain: () => GunnyTerrain;
  /** A finished stretch, ready to be sent as one move action. */
  onStretch: (direction: -1 | 1, steps: number) => void;
  onFootstep: () => void;
}

/**
 * Walks my own actor locally, frame by frame, and hands the distance over in
 * stretches. The server repeats the same steps on the same terrain.
 */
export class GunnyWalker {
  private direction: -1 | 0 | 1 = 0;
  private carry = 0;
  private owed = 0;
  /** Steps taken on screen but not handed over yet. */
  private stretch: { direction: -1 | 1; steps: number } | null = null;
  private pose: GunnyWalkPose | null = null;
  private previous: GunnyWalkPose | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly hooks: GunnyWalkerHooks) {}

  /** Notified whenever the stamina or position shown to the player changes. */
  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public get energy(): number {
    return this.pose?.energy ?? 0;
  }

  /** Position for this frame, in between two steps while moving. */
  public livePose(): GunnyWalkPose | null {
    const { pose, previous } = this;
    if (!pose || !previous || this.direction === 0) return pose;
    const t = Math.min(1, this.carry);
    return {
      ...pose,
      x: previous.x + (pose.x - previous.x) * t,
      y: previous.y + (pose.y - previous.y) * t,
    };
  }

  public hold(direction: -1 | 1): void {
    if (this.direction === direction) return;
    this.cancelFlush();
    if (this.stretch && this.stretch.direction !== direction) this.flush();
    this.direction = direction;
    this.carry = 0;
    this.owed = MIN_STEPS_PER_TAP;
    this.previous = this.pose;
  }

  public release(direction?: -1 | 1): void {
    const walking = this.direction;
    if (walking === 0) return;
    if (direction !== undefined && direction !== walking) return;
    // Complete the minimum distance even if the key was barely touched.
    while (this.owed > 0 && this.step(walking)) {
      // step() counts down what is owed.
    }
    this.owed = 0;
    this.direction = 0;
    this.emit();
    this.cancelFlush();
    if (!this.stretch) return;
    this.flushTimer = setTimeout(() => this.flush(), FLUSH_DELAY_MS);
  }

  /** Stop now and hand over everything walked so far. */
  public stop(): void {
    this.release();
    this.flush();
  }

  /** Forget unsent steps: the turn is over. */
  public discard(): void {
    this.cancelFlush();
    this.direction = 0;
    this.owed = 0;
    this.stretch = null;
  }

  public tick(dtMs: number): void {
    if (this.direction === 0) return;
    this.carry += (WALK_STEPS_PER_SEC * dtMs) / 1000;
    const before = this.pose;
    while (this.carry >= 1 && this.advance()) {
      // advance() spends the carry.
    }
    if (this.pose !== before) this.emit();
  }

  /** Continue from `actor`, the latest state including handed-over steps. */
  public sync(actor: GunnyActorState | null): void {
    let pose = actor ? poseOf(actor) : null;
    if (pose && this.stretch) {
      const { direction, steps } = this.stretch;
      pose = walkSteps(this.hooks.terrain(), pose, direction, steps);
    }
    const moved = !pose || pose.x !== this.pose?.x || pose.y !== this.pose?.y;
    if (moved) this.previous = pose;
    this.pose = pose;
    this.emit();
  }

  private advance(): boolean {
    const { direction } = this;
    // A step can end the walk, for example by falling off the map.
    if (direction === 0) return false;
    this.carry -= 1;
    if (this.step(direction)) return true;
    // Wall, ledge or no stamina: the key stays down, the feet stop.
    this.carry = 0;
    this.previous = this.pose;
    return false;
  }

  private step(direction: -1 | 1): boolean {
    if (!this.pose) return false;
    const before = this.pose;
    const next = walkOneStep(this.hooks.terrain(), before, direction);
    this.previous = before;
    this.pose = next.pose;
    if (!next.moved) {
      this.owed = 0;
      // The server still has to learn which way I face.
      if (next.pose.facing !== before.facing) {
        this.stretch ??= { direction, steps: 1 };
      }
      return false;
    }
    const stretch = this.stretch ?? { direction, steps: 0 };
    stretch.steps += 1;
    this.stretch = stretch;
    this.owed = Math.max(0, this.owed - 1);
    if (stretch.steps % MIN_STEPS_PER_TAP === 1) this.hooks.onFootstep();
    if (next.pose.fell || stretch.steps >= MAX_STEPS_PER_MOVE) this.flush();
    return true;
  }

  private flush(): void {
    this.cancelFlush();
    const done = this.stretch;
    if (!done) return;
    this.stretch = null;
    this.hooks.onStretch(done.direction, done.steps);
  }

  private cancelFlush(): void {
    if (this.flushTimer !== null) clearTimeout(this.flushTimer);
    this.flushTimer = null;
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }
}
