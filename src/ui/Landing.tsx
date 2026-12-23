import { getBar } from '../data/bars';
import { trashTalk, type Challenge } from '../share/links';
import { mergeSeries } from '../share/rivalry';
import { useGame } from '../store/game';
import { Avatar } from './bits';
import { play } from './nav';

/** The first thing a friend sees after tapping a challenge link. */
export function Landing({ challenge: c, onSkip }: { challenge: Challenge; onSkip: () => void }) {
  const { profile } = useGame();
  const bar = getBar(c.barId);
  const own = c.fromId === profile.id;
  const series = mergeSeries(profile.rivals, c, profile.id);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10 text-center">
      <div className="mx-auto"><Avatar look={c.look} face={c.weight ? 'win' : 'dizzy'} size={170} /></div>
      <h1 className="mt-4 text-4xl">
        {c.weight > 0 ? <>{c.name} lifted <span className="whitespace-nowrap text-amber">{c.weight} kg</span> at {bar.name}</> : <>{c.name} went straight to the ER at {bar.name}</>}
      </h1>
      {trashTalk(c) && (
        <p className="pop mx-auto mt-6 max-w-full -rotate-2 rounded-xl [overflow-wrap:anywhere] bg-milk px-5 py-3 text-xl font-bold text-night">{trashTalk(c)}</p>
      )}
      {!own && series.me + series.them > 0 && <p className="mt-6 text-lg">Series so far: you <strong>{series.me} – {series.them}</strong> {c.name}</p>}
      <p className="mt-6 text-lg text-foam">{own ? 'This is your own link. Send it to a friend.' : 'Your turn. Loser buys the coffee.'}</p>
      <button type="button" className="btn btn-main mt-5 min-h-16 text-xl" onClick={() => play({ barId: c.barId, challenge: c })}>{own ? 'Race your own ghost' : 'Accept the challenge'}</button>
      <button type="button" className="btn mt-3" onClick={onSkip}>Look around first</button>
    </main>
  );
}
