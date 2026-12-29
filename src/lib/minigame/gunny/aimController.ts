/**
 * Hold-to-charge and aiming, kept outside React on purpose.
 *
 * Power is a pure function of how long the trigger has been held, so a slow
 * frame can never lose charge, and nothing here re-renders the HUD: meters and
 * the canvas read the current values once per animation frame.
 */

export const CHARGE_RATE_PER_SEC = 72;
const CHARGE_START = 2;
const CHARGE_LOW = 1;
const CHARGE_HIGH = 100;
const CHARGE_SPAN = CHARGE_HIGH - CHARGE_LOW;

/** The server rejects anything weaker, so a shorter tap is not a shot. */
export const MIN_FIRE_POWER = 5;

const ANGLE_REPEAT_DELAY_MS = 220;
const ANGLE_REPEAT_PER_SEC = 38;
const CHARGE_TICK_SFX_STEP = 7;

export type GunnyTriggerSource = 'key' | 'pointer';

/** Power climbs 1..100 and swings back down for as long as the hold lasts. */
export function chargePowerAt(heldMs: number): number {
  const travelled =
    CHARGE_START -
    CHARGE_LOW +
    (CHARGE_RATE_PER_SEC * Math.max(0, heldMs)) / 1000;
  const phase = travelled % (2 * CHARGE_SPAN);
  return CHARGE_LOW + (phase <= CHARGE_SPAN ? phase : 2 * CHARGE_SPAN - phase);
}

export interface GunnyAimHooks {
  /** A completed hold. `power` is a whole number in MIN_FIRE_POWER..100. */
  onFire: (power: number) => void;
  onChargeStart?: () => void;
  onChargeStep?: (progress: number) => void;
  /** The trigger was tapped too briefly to count as a shot. */
  onTooShort?: () => void;
}

export class GunnyAimController {
  public angle = 45;
  /** Last computed power; stays on the fired value after release. */
  public power = 0;
  public charging = false;

  private minAngle = 10;
  private maxAngle = 80;
  private ready = false;
  private heldBy: GunnyTriggerSource | null = null;
  /** A cancelled hold must be released before it can charge again. */
  private blockedUntilRelease = false;
  private chargeStartMs = 0;
  private lastSfxStep = -1;
  private angleDir: -1 | 0 | 1 = 0;
  private angleHeldSinceMs = 0;
  private angleCarry = 0;
  private listeners = new Set<() => void>();

  constructor(private readonly hooks: GunnyAimHooks) {}

  /** Called at most once per frame, and on discrete changes. */
  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }

  public setAngleRange(minAngle: number, maxAngle: number): void {
    if (minAngle === this.minAngle && maxAngle === this.maxAngle) return;
    this.minAngle = minAngle;
    this.maxAngle = maxAngle;
    this.setAngle(this.angle);
  }

  public setAngle(next: number): void {
    const clamped = Math.max(
      this.minAngle,
      Math.min(this.maxAngle, Math.round(next)),
    );
    if (clamped === this.angle) return;
    this.angle = clamped;
    this.emit();
  }

  public resetPower(): void {
    if (this.charging || this.power === 0) return;
    this.power = 0;
    this.emit();
  }

  /**
   * Whether a shot may be taken right now. A trigger that is already down when
   * the turn becomes usable starts charging at that moment.
   */
  public setReady(ready: boolean, nowMs: number): void {
    if (ready === this.ready) return;
    this.ready = ready;
    if (!ready) {
      this.angleDir = 0;
      if (this.charging) this.cancel();
      return;
    }
    if (this.heldBy !== null && !this.blockedUntilRelease) {
      this.beginCharge(nowMs);
    }
  }

  public press(source: GunnyTriggerSource, nowMs: number): void {
    if (this.heldBy !== null || this.blockedUntilRelease) return;
    this.heldBy = source;
    if (this.ready) this.beginCharge(nowMs);
  }

  public release(source: GunnyTriggerSource, nowMs: number): void {
    if (this.heldBy !== null && this.heldBy !== source) return;
    this.heldBy = null;
    this.blockedUntilRelease = false;
    if (!this.charging) return;

    const raw = chargePowerAt(nowMs - this.chargeStartMs);
    this.charging = false;
    if (raw < MIN_FIRE_POWER && nowMs - this.chargeStartMs < 200) {
      this.power = 0;
      this.emit();
      this.hooks.onTooShort?.();
      return;
    }
    this.power = Math.max(
      MIN_FIRE_POWER,
      Math.min(CHARGE_HIGH, Math.round(raw)),
    );
    this.emit();
    this.hooks.onFire(this.power);
  }

  /** Drop the hold without firing (focus lost, dialog opened, turn over). */
  public cancel(): void {
    if (this.heldBy !== null) this.blockedUntilRelease = true;
    this.heldBy = null;
    if (!this.charging) return;
    this.charging = false;
    this.power = 0;
    this.emit();
  }

  /** A brand new key press proves the earlier one was released. */
  public clearBlock(): void {
    this.blockedUntilRelease = false;
  }

  /** Hold-to-turn: one degree at once, then a steady sweep. */
  public holdAngle(dir: -1 | 0 | 1, nowMs: number): void {
    if (dir === this.angleDir) return;
    this.angleDir = this.ready ? dir : 0;
    if (this.angleDir === 0) return;
    this.angleHeldSinceMs = nowMs;
    this.angleCarry = 0;
    this.setAngle(this.angle + this.angleDir);
  }

  public tick(nowMs: number, dtMs: number): void {
    if (
      this.angleDir !== 0 &&
      nowMs - this.angleHeldSinceMs > ANGLE_REPEAT_DELAY_MS
    ) {
      this.angleCarry += (ANGLE_REPEAT_PER_SEC * dtMs) / 1000;
      const whole = Math.floor(this.angleCarry);
      if (whole > 0) {
        this.angleCarry -= whole;
        this.setAngle(this.angle + this.angleDir * whole);
      }
    }

    if (!this.charging) return;
    this.power = chargePowerAt(nowMs - this.chargeStartMs);
    const step = Math.floor(this.power / CHARGE_TICK_SFX_STEP);
    if (step !== this.lastSfxStep) {
      this.lastSfxStep = step;
      this.hooks.onChargeStep?.(this.power / CHARGE_HIGH);
    }
    this.emit();
  }

  private beginCharge(nowMs: number): void {
    this.charging = true;
    this.chargeStartMs = nowMs;
    this.lastSfxStep = -1;
    this.power = chargePowerAt(0);
    this.hooks.onChargeStart?.();
    this.emit();
  }
}

/**
 * Input events carry the moment the key moved, which is earlier than the
 * moment a busy main thread gets around to handling it.
 */
export function inputEventTime(event: { timeStamp: number }): number {
  const now = performance.now();
  const age = now - event.timeStamp;
  return age >= 0 && age < 2000 ? event.timeStamp : now;
}
