import { type RefObject, useEffect } from 'react';

import { inputEventTime } from '@/lib/minigame/gunny/aimController';
import type { GunnyMatchController } from '@/lib/minigame/gunny/matchController';
import type { ItemId } from '@/lib/minigame/gunny/types';

const ITEM_KEYS: Record<string, ItemId> = {
  Digit1: 'add_two',
  Digit2: 'add_one',
  Digit3: 'triple',
  Digit4: 'dmg_50',
  Digit5: 'dmg_40',
  Digit6: 'dmg_30',
  Digit7: 'dmg_20',
  Digit8: 'dmg_10',
  KeyF: 'fly',
  KeyG: 'frost',
  KeyH: 'heal',
  KeyR: 'hide',
  KeyT: 'guide',
  KeyX: 'pierce',
  KeyC: 'no_hole',
  KeyV: 'vane',
};

const WALK_KEYS: Record<string, -1 | 1> = {
  ArrowLeft: -1,
  KeyA: -1,
  ArrowRight: 1,
  KeyD: 1,
};

const ANGLE_KEYS: Record<string, -1 | 1> = {
  ArrowUp: 1,
  KeyW: 1,
  ArrowDown: -1,
  KeyS: -1,
};

/** Input methods may leave `code` empty, so the character counts as well. */
const isSpace = (e: KeyboardEvent): boolean =>
  e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';

/** Keys meant for a text field or a control elsewhere on the page. */
function belongsElsewhere(
  target: EventTarget | null,
  shell: HTMLElement | null,
): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.isContentEditable ||
    target.closest('input, textarea, select') !== null
  ) {
    return true;
  }
  return (
    target.closest('a[href], button, summary, [role="button"]') !== null &&
    !shell?.contains(target)
  );
}

/**
 * Keyboard controls. Listeners are attached once per match: what a key does is
 * decided by the controller at that moment, never by a stale render.
 */
export function useGunnyKeyboard(
  controller: GunnyMatchController,
  shellRef: RefObject<HTMLElement>,
  options: { paused: boolean; onToggleMute: () => void },
): void {
  const { paused, onToggleMute } = options;

  useEffect(() => {
    if (paused) return;
    const { aim } = controller;
    const walkHeld: string[] = [];
    const angleHeld: string[] = [];

    const applyWalk = () => {
      const code = walkHeld[walkHeld.length - 1];
      if (code) controller.holdWalk(WALK_KEYS[code]);
      else controller.releaseWalk();
    };
    const applyAngle = () => {
      const code = angleHeld[angleHeld.length - 1];
      aim.holdAngle(code ? ANGLE_KEYS[code] : 0, performance.now());
    };
    const holdKey = (held: string[], code: string) => {
      if (!held.includes(code)) held.push(code);
    };
    const dropKey = (held: string[], code: string): boolean => {
      const at = held.indexOf(code);
      if (at < 0) return false;
      held.splice(at, 1);
      return true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (belongsElsewhere(e.target, shellRef.current)) return;

      if (isSpace(e)) {
        // Always ours while the arena is open, even between turns: the page
        // must not scroll, and an early press counts once the turn arrives.
        e.preventDefault();
        if (!e.repeat) aim.clearBlock();
        aim.press('key', inputEventTime(e));
        return;
      }
      if (WALK_KEYS[e.code]) {
        e.preventDefault();
        holdKey(walkHeld, e.code);
        applyWalk();
        return;
      }
      if (ANGLE_KEYS[e.code]) {
        e.preventDefault();
        holdKey(angleHeld, e.code);
        applyAngle();
        return;
      }
      if (e.repeat) return;
      if (e.code === 'KeyM') {
        onToggleMute();
      } else if (e.code === 'KeyB') {
        e.preventDefault();
        controller.togglePow();
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        controller.skipTurn();
      } else if (ITEM_KEYS[e.code]) {
        e.preventDefault();
        controller.useItem(ITEM_KEYS[e.code]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isSpace(e)) {
        // Also stops a focused button from being clicked by the release.
        if (!belongsElsewhere(e.target, shellRef.current)) e.preventDefault();
        aim.release('key', inputEventTime(e));
        return;
      }
      if (dropKey(walkHeld, e.code)) applyWalk();
      else if (dropKey(angleHeld, e.code)) applyAngle();
    };

    // The matching key-up may never arrive after losing focus.
    const letGo = () => {
      walkHeld.length = 0;
      angleHeld.length = 0;
      controller.releaseWalk();
      aim.holdAngle(0, performance.now());
      aim.cancel();
    };
    const onVisibility = () => {
      if (document.hidden) letGo();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      letGo();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [controller, onToggleMute, paused, shellRef]);
}
