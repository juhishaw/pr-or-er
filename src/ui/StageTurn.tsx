import { useEffect, type RefObject } from 'react';
import { crowdEffect } from '../game/people';
import type { LineState, StageLine } from '../gym/line';
import { STAGE_REGULARS, WANDERERS } from '../gym/regulars';
import { useGame } from '../store/game';
import { say } from './bits';
import { LiftPad } from './LiftPad';

/** Your place in the stage line, and the lift itself when you are up. */
export function StageTurn({ line, spot, walk }: { line: RefObject<StageLine | null>; spot: LineState; walk: () => void }) {
  const people = useGame((s) => s.profile.people);
  const { phase, ahead, weight, note } = spot;
  const crowd = [...STAGE_REGULARS, ...WANDERERS].map((r) => ({ name: r.name, mood: people[r.id]?.mood ?? 0 }));
  const fans = crowd.filter((c) => c.mood > 0).map((c) => c.name);
  const hecklers = crowd.filter((c) => c.mood < 0).map((c) => c.name);

  useEffect(() => {
    if (phase === 'ready') say(`You are on stage. ${weight} kilos. Hold Space, release in the stripes.`);
    if (phase === 'called') say('Your turn on the Crowd Stage. Walk to the stage.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (phase === 'out') return note ? <p className="mb-2 font-bold">{note}</p> : null;
  if (phase === 'waiting')
    return (
      <div className="mb-3 flex items-center justify-between gap-3">
        <p><strong className="text-amber">{note} {ahead <= 1 ? 'You are next.' : `${ahead} people before you.`}</strong> Hang around, we will call you.</p>
        <button type="button" className="btn shrink-0" onClick={() => line.current?.leave()}>Leave line</button>
      </div>
    );
  return (
    <>
      <h2 className="mb-2 text-2xl">{phase === 'called' ? 'Your turn!' : `Crowd Stage, ${weight} kg`}</h2>
      {phase === 'called'
        ? <button type="button" className="btn btn-main w-full" onClick={walk}>Go to the stage</button>
        : (
          <>
            {fans.length > 0 && <p className="mb-2 text-foam">On your side: {fans.join(', ')}</p>}
            {hecklers.length > 0 && <p className="mb-2 text-foam">Booing you: {hecklers.join(', ')}</p>}
            <LiftPad weight={weight} support={crowdEffect(crowd.map((c) => c.mood))}
              onHold={(s) => line.current?.hold(s)} onAbort={() => line.current?.abort()}
              onVerdict={(ok) => {
                if (ok) useGame.getState().earn(2);
                say(ok ? `Lockout at ${weight} kilos. Two beans earned.` : `Crash at ${weight} kilos.`);
                line.current?.finish(ok);
              }} />
          </>
        )}
      {phase !== 'lifting' && <button type="button" className="btn mt-2 w-full" onClick={() => line.current?.leave()}>Leave line</button>}
    </>
  );
}

const DID = { cheer: 'You cheered.', boo: 'You booed.', chalk: 'Chalk everywhere.' };
/** Get involved while a regular is on stage. */
export function Reactions({ line, spot }: { line: RefObject<StageLine | null>; spot: LineState }) {
  if (!spot.lifter) return null;
  return (
    <div className="mb-3">
      <p className="mb-2"><strong>{spot.lifter.name}</strong> is up with {spot.lifter.weight} kg. {spot.reacted ? DID[spot.reacted] : 'Help or distract?'}</p>
      {!spot.reacted && (
        <div className="grid grid-cols-3 gap-2" role="group" aria-label={`React to ${spot.lifter.name}`}>
          <button type="button" className="btn !px-1" onClick={() => line.current?.influence('cheer')}>Cheer</button>
          <button type="button" className="btn !px-1" onClick={() => line.current?.influence('boo')}>Boo</button>
          <button type="button" className="btn !px-1" onClick={() => line.current?.influence('chalk')}>Throw chalk</button>
        </div>
      )}
    </div>
  );
}
