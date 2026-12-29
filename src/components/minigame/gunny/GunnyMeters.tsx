'use client';

import { Crosshair } from 'lucide-react';
import React, {
  type RefObject,
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  type GunnyAimController,
  inputEventTime,
} from '@/lib/minigame/gunny/aimController';
import type { GunnyWalker } from '@/lib/minigame/gunny/walker';

/**
 * The few HUD parts that change while a key is held. They write to their own
 * DOM nodes when notified, so charging or walking never renders React.
 */

function useLiveNode(
  subscribe: (listener: () => void) => () => void,
  paint: () => void,
): void {
  useEffect(() => {
    paint();
    return subscribe(paint);
  }, [paint, subscribe]);
}

function setText(ref: RefObject<HTMLElement>, text: string): void {
  const node = ref.current;
  if (node && node.textContent !== text) node.textContent = text;
}

const POWER_TICKS = [10, 20, 30, 40, 50, 60, 70, 80, 90];

export const PowerMeter = memo(function PowerMeter({
  aim,
  lastPower,
}: {
  aim: GunnyAimController;
  lastPower: number | null;
}) {
  const valueRef = useRef<HTMLElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const paint = useCallback(() => {
    const power = Math.max(0, Math.min(100, aim.power));
    setText(valueRef, String(Math.round(power)));
    const fill = fillRef.current;
    if (!fill) return;
    // Slides a full-width gradient behind a clip: no layout, no repaint. A
    // sliver stays visible at zero so the GPU has drawn it once beforehand.
    const shown = Math.max(0.6, power) - 100;
    fill.style.transform = `translate3d(${shown.toFixed(2)}%, 0, 0)`;
  }, [aim]);
  useLiveNode(aim.subscribe, paint);

  return (
    <>
      <div className="gn-power-head">
        <span className="gn-power-title">
          LỰC BẮN: <strong ref={valueRef} className="gn-power-num" /> / 100
        </span>
        {lastPower !== null ? (
          <span className="gn-prev-power">
            Lượt trước: <strong>{lastPower}</strong>
          </span>
        ) : (
          <span className="gn-prev-power">Giữ Space hoặc nút BẮN</span>
        )}
      </div>

      <div className="gn-power-track">
        <div className="gn-power-clip">
          <div ref={fillRef} className="gn-power-fill" />
        </div>
        <div className="gn-power-ticks" aria-hidden="true">
          {POWER_TICKS.map((tick) => (
            <span
              key={tick}
              className="gn-power-tick"
              style={{ left: `${tick}%` }}
            >
              <em>{tick}</em>
            </span>
          ))}
        </div>
        {lastPower !== null ? (
          <span
            className="gn-power-marker"
            style={{ left: `${lastPower}%` }}
            title={`Mốc lực bắn trước: ${lastPower}`}
          />
        ) : null}
      </div>
    </>
  );
});

export const EnergyMeter = memo(function EnergyMeter({
  walker,
  maxEnergy,
}: {
  walker: GunnyWalker;
  maxEnergy: number;
}) {
  const labelRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const paint = useCallback(() => {
    const { energy } = walker;
    setText(labelRef, `Thể lực: ${energy}/${maxEnergy}`);
    const fill = fillRef.current;
    if (!fill) return;
    const share = Math.max(0, Math.min(1, energy / Math.max(1, maxEnergy)));
    fill.style.transform = `scaleX(${share.toFixed(4)})`;
  }, [maxEnergy, walker]);
  useLiveNode(walker.subscribe, paint);

  return (
    <div className="gn-energy-row">
      <span ref={labelRef} className="gn-energy-label" />
      <div className="gn-energy-track">
        <div ref={fillRef} className="gn-energy-fill" />
      </div>
    </div>
  );
});

export const AngleDial = memo(function AngleDial({
  aim,
  minAngle,
  maxAngle,
}: {
  aim: GunnyAimController;
  minAngle: number;
  maxAngle: number;
}) {
  const angle = useSyncExternalStore(
    aim.subscribe,
    () => aim.angle,
    () => aim.angle,
  );
  return (
    <div
      className="gn-angle-dial"
      title={`Góc hợp lệ ${minAngle}-${maxAngle} độ`}
    >
      <Crosshair className="gn-angle-icon h-3.5 w-3.5" />
      <span className="gn-angle-num">{angle}°</span>
      <span className="gn-angle-range">
        {minAngle}-{maxAngle}°
      </span>
    </div>
  );
});

/**
 * Stays pressable between turns: a hold that starts a little early begins
 * charging as soon as the turn arrives, exactly like the Space key.
 */
export const FireButton = memo(function FireButton({
  aim,
  canAct,
}: {
  aim: GunnyAimController;
  canAct: boolean;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLElement>(null);
  const paint = useCallback(() => {
    buttonRef.current?.classList.toggle('is-charging', aim.charging);
    setText(labelRef, aim.charging ? `${Math.round(aim.power)}%` : 'BẮN');
    setText(hintRef, aim.charging ? 'THẢ ĐỂ BẮN' : 'GIỮ SPACE');
  }, [aim]);
  useLiveNode(aim.subscribe, paint);

  return (
    <button
      ref={buttonRef}
      type="button"
      className="gn-fire-btn"
      aria-disabled={!canAct}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        // The hold belongs to this button until it is lifted, wherever the
        // finger or mouse drifts in the meantime.
        e.currentTarget.setPointerCapture(e.pointerId);
        aim.clearBlock();
        aim.press('pointer', inputEventTime(e.nativeEvent));
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        aim.release('pointer', inputEventTime(e.nativeEvent));
      }}
      onPointerCancel={() => aim.cancel()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span ref={labelRef} className="gn-fire-label" />
      <small ref={hintRef} />
    </button>
  );
});

/** Counts the turn down on its own; only this pill renders each second. */
export const TurnTimer = memo(function TurnTimer({
  startedAtMs,
  limitSec,
  paused,
}: {
  startedAtMs: number;
  limitSec: number;
  paused: boolean;
}) {
  const [remaining, setRemaining] = useState(limitSec);

  useEffect(() => {
    if (paused) return;
    const update = () => {
      const passed = Math.floor((performance.now() - startedAtMs) / 1000);
      setRemaining(Math.max(0, limitSec - passed));
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [limitSec, paused, startedAtMs]);

  return (
    <div
      className={`gn-timer-pill ${
        remaining <= 5 ? 'gn-timer-pill--urgent' : ''
      }`}
      title="Thời gian còn lại của lượt"
    >
      {remaining}s
    </div>
  );
});
