import { useEffect, useRef, type PointerEvent } from 'react';
import * as sfx from '../audio/sfx';
import type { LiftControl } from '../game/control';
import { useGame } from '../store/game';

/**
 * Hold-and-release input: pointer anywhere on the pad, or Space / Enter. With "tap to lift" on,
 * one tap starts the lift and a second one ends it, for anyone who cannot hold a button down.
 */
export function usePress(control: LiftControl | null, enabled: boolean) {
  const tapMode = useGame((s) => s.settings.tapMode);
  const pointer = useRef<number | null>(null);

  const down = () => {
    if (!control || !enabled) return;
    sfx.unlock();
    if (tapMode && control.holding) control.release();
    else control.press();
  };
  const up = () => { if (!tapMode) control?.release(); };
  const latest = useRef({ down, up });
  latest.current = { down, up };

  useEffect(() => {
    if (!enabled) return;
    const isLiftKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return false;
      const el = e.target as HTMLElement;
      // Other buttons, links and fields keep their normal keys.
      return !el.closest('button, a, input, select, textarea, dialog, summary') || Boolean(el.closest('[data-pad]'));
    };
    const keydown = (e: KeyboardEvent) => {
      if (!isLiftKey(e)) return;
      e.preventDefault();
      if (!e.repeat) latest.current.down();
    };
    const keyup = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if (control?.holding) { e.preventDefault(); latest.current.up(); }
    };
    const lost = () => { pointer.current = null; control?.abort(); };
    const hidden = () => { if (document.hidden) lost(); };
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', lost);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', lost);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [control, enabled]);

  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || pointer.current !== null) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pointer.current = e.pointerId;
      down();
    },
    onPointerUp: (e: PointerEvent) => { if (pointer.current === e.pointerId) { pointer.current = null; up(); } },
    onPointerCancel: () => { pointer.current = null; control?.abort(); },
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  };
}
