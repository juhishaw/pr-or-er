import { useEffect, useRef } from 'react';
import type { LiftControl } from '../game/control';

/** Painted straight to the DOM every frame. React never re-renders during a lift. */
export function Meter({ control }: { control: LiftControl | null }) {
  const fill = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const edge = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!control) return;
    control.paint = (v) => {
      if (!fill.current || !zone.current || !edge.current) return;
      fill.current.style.transform = `scaleX(${v.power})`;
      edge.current.style.left = `${v.power * 100}%`;
      zone.current.style.left = `${(v.centre - v.width / 2) * 100}%`;
      zone.current.style.width = `${v.width * 100}%`;
      zone.current.style.visibility = v.width ? 'visible' : 'hidden';
    };
    return () => { control.paint = null; };
  }, [control]);
  return (
    <div aria-hidden className="relative h-9 overflow-hidden rounded-lg border-2 border-line bg-night">
      <div ref={fill} className="absolute inset-0 origin-left scale-x-0 bg-linear-to-r from-[#8a4a12] to-amber" />
      <div ref={zone} className="zone absolute inset-y-0.5" />
      <div ref={edge} className="absolute inset-y-0 w-1 -translate-x-1/2 bg-white" />
    </div>
  );
}
