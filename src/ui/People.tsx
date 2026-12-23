import { useEffect, useRef, useState, type RefObject } from 'react';
import * as sfx from '../audio/sfx';
import type { Look } from '../data/cosmetics';
import { COFFEE, STRANGER, TREAT, moodName } from '../game/people';
import type { Duel, DuelState } from '../gym/duel';
import type { GymWorld } from '../gym/world';
import { useGame } from '../store/game';
import { STORIES, type Deed } from '../data/stories';
import { STORY_BEANS } from '../game/stories';
import { istDay } from '../game/time';
import { Avatar, announce, say } from './bits';
import { Chat } from './Chat';
import { LiftPad } from './LiftPad';
import { useSession } from './nav';

export interface Person { id: string; name: string; look: Look; strength: number; friend: boolean }

/** Do something with someone, and hear the next part of their story if they were waiting for it. */
export function tellStory(world: RefObject<GymWorld | null>, id: string, deed: Deed, wait = 0) {
  const part = useGame.getState().storyStep(id, deed);
  if (!part) return;
  const seen = useGame.getState().profile.stories[id].seen;
  const last = seen === STORIES[id].parts.length;
  const tell = () => {
    world.current?.say(id, part.says, 5500);
    say(part.says);
    // The note comes second, so it does not cover their words.
    world.current?.after(5, () => { announce(`${part.note}${last ? ` Story complete: ${STORY_BEANS} beans.` : ''}`, 6000); if (last) sfx.coins(); });
  };
  if (wait) world.current?.after(wait, tell); else tell();
}
const NEED: Record<Deed, string> = { talk: 'Talk', coffee: 'Buy a coffee', duel: 'Challenge' };

/** Where you are in someone's story, in one line. */
export function StoryLine({ id, hint }: { id: string; hint?: string }) {
  const at = useGame((s) => s.profile.stories[id]);
  const story = STORIES[id];
  if (!story) return null;
  const seen = at?.seen ?? 0;
  const total = story.parts.length;
  const next = seen === total ? 'The end.' : at?.day === istDay() ? 'More tomorrow.' : `${hint ?? NEED[story.parts[seen].need]} to ${seen ? 'hear more' : 'start'}.`;
  return (
    <p className="mt-2 border-t border-hair pt-2 text-sm">
      <strong className="text-amber">{story.title}, {seen} of {total}.</strong> {seen > 0 && `${story.parts[seen - 1].note} `}<span className="text-foam">{next}</span>
    </p>
  );
}

/** What you can do with someone you walked up to. */
export function PersonPanel({ person, callout, inLine, world, duel, close }: {
  person: Person; callout: boolean; inLine: boolean; world: RefObject<GymWorld | null>; duel: RefObject<Duel | null>; close: () => void;
}) {
  const { profile, earn, feel } = useGame();
  const spotter = useSession((s) => s.perks.spot);
  const [talking, setTalking] = useState(false);
  const [note, setNote] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const { id, name } = person;
  const bond = profile.people[id] ?? STRANGER;
  const tell = (text: string) => { setNote(text); say(text); };
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [id]);

  const treat = () => {
    sfx.unlock();
    earn(-TREAT);
    feel(id, 2);
    world.current?.treat(id);
    world.current?.say(id, 'Arre wah, thank you!');
    useSession.setState((s) => ({ perks: { ...s.perks, cheer: name } }));
    tell(`${name} will cheer for your next lift, so the stripes are wider.`);
    tellStory(world, id, 'coffee', 1.5);
  };
  const spot = () => {
    if (bond.mood < 0) { world.current?.say(id, 'Pehle sorry bol'); return tell(`${name} is annoyed. A coffee might help.`); }
    useSession.setState((s) => ({ perks: { ...s.perks, spot: { name, look: person.look } } }));
    world.current?.say(id, 'Main hoon na');
    tell(`${name} will save one crash in your next run.`);
  };
  const challenge = () => { sfx.unlock(); duel.current?.start(id, person.strength, person.friend); };

  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <Avatar look={person.look} size={52} face={bond.mood < 0 ? 'strain' : bond.mood > 0 ? 'win' : 'calm'} />
        <div className="min-w-0 flex-1">
          <h2 ref={heading} tabIndex={-1} className="text-2xl">{callout ? `${name} is calling you out` : name}</h2>
          <p className="text-sm text-foam">{moodName(bond.mood)}{bond.won + bond.lost > 0 && `. Duels: you ${bond.won}, ${name} ${bond.lost}`}</p>
        </div>
      </div>
      {talking ? <Chat world={world} people={[person]} to={person} /> : <>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-main" disabled={inLine} onClick={challenge}>Challenge</button>
        <button type="button" className="btn" onClick={() => setTalking(true)}>Talk</button>
        <button type="button" className="btn" disabled={profile.beans < TREAT} onClick={treat}>Buy a coffee, {TREAT} beans</button>
        <button type="button" className="btn" disabled={spotter?.name === name} onClick={spot}>{spotter?.name === name ? 'Spotting you' : 'Ask for a spot'}</button>
      </div>
      <p className="mt-2 text-foam">{note || (inLine ? 'Leave the stage line to start a duel.' : `In a duel you lift in turns. The loser pays ${COFFEE} beans.`)}</p>
      <StoryLine id={id} />
      </>}
      <div className="mt-3 flex gap-2">
        {talking && <button type="button" className="btn flex-1" onClick={() => setTalking(false)}>Back</button>}
        <button type="button" className="btn flex-1" onClick={() => { if (callout) feel(id, 1); close(); }}>{callout ? 'Not today' : 'Bye'}</button>
      </div>
    </>
  );
}

export function DuelPanel({ duel, state }: { duel: RefObject<Duel | null>; state: DuelState }) {
  const { phase, name, weight, won, note } = state;
  useEffect(() => {
    if (phase === 'called') say(`${note} Your turn.`);
    if (phase === 'ready') say(`${weight} kilos. Hold Space, release in the stripes.`);
    if (phase === 'over') say(`${won ? `You beat ${name}.` : `${name} wins.`} ${note}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  if (phase === 'over')
    return (
      <>
        <h2 className="text-2xl">{won ? `You beat ${name}!` : `${name} wins`}</h2>
        <p className="mt-1 text-foam">{note} {won ? `+${COFFEE} beans, coffee is on ${name}.` : `Coffee is on you, up to ${COFFEE} beans.`}</p>
        <button type="button" className="btn btn-main mt-3 w-full" onClick={() => duel.current?.close()}>Done</button>
      </>
    );
  return (
    <>
      <h2 className="text-2xl">You against {name}, {weight} kg</h2>
      <p className="mt-1 mb-3 text-foam">{note}</p>
      {phase === 'called' && <button type="button" className="btn btn-main w-full" onClick={() => duel.current?.walk()}>Go to the platform</button>}
      {(phase === 'ready' || phase === 'lifting') && (
        <LiftPad weight={weight} onHold={(s) => duel.current?.hold(s)} onAbort={() => duel.current?.abort()} onVerdict={(ok) => duel.current?.finish(ok)} />
      )}
      {phase !== 'lifting' && <button type="button" className="btn mt-2 w-full" onClick={() => duel.current?.giveUp()}>Give up</button>}
    </>
  );
}
