import { useEffect, useRef, useState } from 'react';
import { STAGE_BAR } from '../data/bars';
import { LiftControl } from '../game/control';
import { makeLift } from '../game/lift';
import { useGame } from '../store/game';
import { useCalm } from './bits';
import { Meter } from './Meter';
import { useSession } from './nav';
import { usePress } from './usePress';

/** One lift inside the gym: the meter and the button. Mount it when somebody steps up. */
export function LiftPad({ weight, support = 1, onHold, onAbort, onVerdict }: {
  weight: number; support?: number; onHold: (seconds: number) => void; onAbort: () => void; onVerdict: (ok: boolean) => void;
}) {
  const tapMode = useGame((s) => s.settings.tapMode);
  const calm = useCalm();
  const [control, setControl] = useState<LiftControl | null>(null);
  const [judged, setJudged] = useState(false);
  const press = usePress(control, !judged);
  const [fan] = useState(() => useSession.getState().perks.cheer);
  const latest = useRef({ onHold, onAbort, onVerdict });
  latest.current = { onHold, onAbort, onVerdict };

  useEffect(() => {
    const c = new LiftControl();
    c.onHold = (lift) => latest.current.onHold(lift.chargeTime);
    c.onAbort = () => latest.current.onAbort();
    c.onVerdict = (v) => {
      setJudged(true);
      // A treated friend cheers for one lift.
      useSession.setState((s) => ({ perks: { ...s.perks, cheer: undefined } }));
      const { settings, setSetting } = useGame.getState();
      if (settings.guide === 1 || settings.guide === 2) setSetting({ guide: 3 });
      latest.current.onVerdict(v.ok);
    };
    c.arm(makeLift({ weight, bar: STAGE_BAR, stamina: 3, quiet: true, random: Math.random, calm, support: support * (fan ? 1.2 : 1) }));
    setControl(c);
    return () => c.destroy();
    // One mount is one lift.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {fan && <p className="mb-2 text-foam">{fan} is cheering for you.</p>}
      <Meter control={control} />
      <button type="button" data-pad {...press} aria-disabled={judged} className="pad btn btn-main mt-3 min-h-16 w-full text-lg">
        {judged ? 'Lifting' : tapMode ? 'Tap to pull, tap to lock out' : 'Hold to pull, release in the stripes'}
      </button>
    </>
  );
}
