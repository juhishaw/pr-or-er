import { useEffect, useRef, useState } from 'react';
import type { Bar } from '../data/bars';
import type { Look } from '../data/cosmetics';
import { LiftControl } from '../game/control';
import { Stage } from '../scene/stage';
import { useCalm } from './bits';

/** Creates the canvas stage and the input controller, and cleans both up. */
export function useStage(look: Look, bar: Bar, weight: number) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [kit, setKit] = useState<{ stage: Stage; control: LiftControl } | null>(null);
  const calm = useCalm();
  useEffect(() => {
    const stage = new Stage(canvas.current!, look, bar, weight, calm);
    const control = new LiftControl();
    setKit({ stage, control });
    return () => { stage.destroy(); control.destroy(); setKit(null); };
    // The stage is built once per bar. Look and weight changes go through its setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bar]);
  useEffect(() => { if (kit) kit.stage.calm = calm; }, [kit, calm]);
  return { canvas, kit, calm };
}
