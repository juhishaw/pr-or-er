import { useEffect, useRef, useState, type RefObject } from 'react';
import { TRASH, pick } from '../data/captions';
import type { Tone } from '../data/people';
import { reply, toneOf, warmUp, type Line, type Speaker } from '../gym/chat';
import type { GymWorld } from '../gym/world';
import { useGame } from '../store/game';
import { TalkForm, say } from './bits';
import { tellStory } from './People';

/** Remembered until the page is closed, so people keep track of what you told them. */
const logs = new Map<string, Line[]>();

/** Talk to one person, or to whoever is closest when `to` is null. */
export function Chat({ world, people, to }: { world: RefObject<GymWorld | null>; people: Speaker[]; to: Speaker | null }) {
  const [who, setWho] = useState(to);
  const [log, setLog] = useState<Line[]>(() => (to && logs.get(to.id)) || []);
  const [thinking, setThinking] = useState(false);
  const [alone, setAlone] = useState(false);
  const latest = useRef(0);
  useEffect(() => { warmUp(); return () => { latest.current = -1; }; }, []);

  const talk = async (words: string, tone: Tone = toneOf(words)) => {
    const w = world.current;
    if (!w) return;
    const id = to?.id ?? w.listener(words);
    const person = people.find((p) => p.id === id);
    w.talk(words);
    setAlone(!person);
    if (!person) return say('Nobody is close enough to hear you.');
    const { profile, feel } = useGame.getState();
    const mood = profile.people[person.id]?.mood ?? 0;
    // Kind words help, but only a coffee makes a fan.
    if (tone === 'rude') feel(person.id, -1);
    if (tone === 'nice' && mood < 1) feel(person.id, 1);

    const before = logs.get(person.id) ?? [];
    logs.set(person.id, [...before, { me: true, text: words }].slice(-12));
    setWho(person);
    setLog(logs.get(person.id)!);
    setThinking(true);
    const turn = ++latest.current;
    w.say(person.id, '...', 13_000);
    const [text] = await Promise.all([reply(person, words, mood, before, tone), new Promise((done) => setTimeout(done, 900))]);
    logs.set(person.id, [...logs.get(person.id)!, { me: false, text }].slice(-12));
    w.me.bubble = null;
    w.say(person.id, text, 2500 + text.length * 55);
    if (latest.current !== turn) return;
    setLog(logs.get(person.id)!);
    setThinking(false);
    say(`${person.name}: ${text}`);
    // Give them time to read the answer first.
    if (tone !== 'rude') tellStory(world, person.id, 'talk', 2.6);
  };

  return (
    <div className="mt-3">
      {who && log.length > 0 && (
        <ul className="mb-3 space-y-1" aria-label={`Chat with ${who.name}`}>
          {log.slice(-4).map((l, i) => <li key={`${log.length}-${i}`} className={l.me ? 'text-right text-foam' : ''}><strong className="text-amber">{l.me ? 'You' : who.name}</strong> {l.text}</li>)}
          {thinking && <li className="text-foam">{who.name} is thinking...</li>}
        </ul>
      )}
      {alone && <p className="mb-2 text-foam">Nobody is close enough to hear you.</p>}
      <TalkForm label={to ? `Say something to ${to.name}` : 'Say something to people nearby'} onSay={(t) => void talk(t)} />
      <button type="button" className="btn mt-2 w-full" onClick={() => void talk(pick(TRASH), 'rude')}>Trash talk for me</button>
    </div>
  );
}
