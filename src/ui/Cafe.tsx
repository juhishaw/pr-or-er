import { useEffect, useMemo, useRef, useState } from 'react';
import * as sfx from '../audio/sfx';
import { CHAT_LINES, pick } from '../data/captions';
import { DECORS, DEFAULT_LOOK, type Look } from '../data/cosmetics';
import { makeLift, type Verdict } from '../game/lift';
import { STEP } from '../game/run';
import { online } from '../online/backend';
import { STAGE_BAR } from '../data/bars';
import { ENTRANCE } from '../gym/layout';
import { cleanRoomCode, openRoom, type Room, type RoomMessage } from '../online/room';
import { queue, startingTurns, type Member } from '../online/turns';
import { copyText } from '../share/media';
import { randomId } from '../share/links';
import { useGame } from '../store/game';
import { Avatar, MuteButton, TalkForm, say } from './bits';
import { Meter } from './Meter';
import { usePress } from './usePress';
import { useStage } from './useStage';

const TURN_LIMIT = 20_000;
/** Long enough for everyone to see the lift before the queue moves. */
const SHOW_TIME = 2800;

export function Cafe({ invite }: { invite: string | null }) {
  const { profile, setName } = useGame();
  const [code, setCode] = useState<string | null>(null);
  const [draft, setDraft] = useState(cleanRoomCode(invite ?? ''));
  const [name, setDraftName] = useState(profile.name);
  if (code) return <Table code={code} onLeave={() => setCode(null)} />;

  const join = (room: string) => { sfx.unlock(); setName(name); setCode(room); };
  return (
    <main className="mx-auto max-w-xl px-5 pt-5 pb-10">
      <h1 className="text-4xl">Table with friends</h1>
      <p className="mt-2 text-foam">Take turns on one platform. Everyone else sips, stares and gives unwanted form advice.</p>
      <label className="mt-6 block">
        <span className="mb-1 block font-bold">Your name</span>
        <input className="field" value={name} maxLength={14} autoComplete="nickname" onChange={(e) => setDraftName(e.target.value)} />
      </label>
      <form className="mt-5" onSubmit={(e) => { e.preventDefault(); if (draft.length >= 3) join(draft); }}>
        <label className="block">
          <span className="mb-1 block font-bold">Table code</span>
          <input className="field uppercase" value={draft} maxLength={6} autoCapitalize="characters" autoComplete="off" placeholder="For example CHAI" onChange={(e) => setDraft(cleanRoomCode(e.target.value))} />
        </label>
        <button type="submit" className={`btn mt-3 w-full ${draft.length >= 3 ? 'btn-main' : ''}`} disabled={draft.length < 3}>Join table</button>
      </form>
      <button type="button" className={`btn mt-3 w-full ${draft.length >= 3 ? '' : 'btn-main'}`} onClick={() => join(randomId().slice(0, 4).toUpperCase())}>Open a new table</button>
      {!online && <p className="mt-5 rounded-xl bg-room p-4 text-foam">Live play between phones is not switched on for this site yet. You can still lift with two house regulars, or open the same table in another tab of this browser.</p>}
    </main>
  );
}

const bot = (name: string, look: Partial<Look>, joined: number): Member => ({
  id: `bot${name.toLowerCase().slice(0, 6)}`, name, look: { ...DEFAULT_LOOK, belt: '', ...look }, decor: 'none', joined, turns: 0, weight: 60, best: 0, waiting: true, ...ENTRANCE, bot: true,
});

function Table({ code, onLeave }: { code: string; onLeave: () => void }) {
  const { profile, settings } = useGame();
  const bar = STAGE_BAR;
  const { canvas, kit, calm } = useStage(profile.look, bar, 60);
  // Each tab is its own guest, so two tabs of one browser can share a table.
  const [me, setMe] = useState<Member>(() => ({
    id: randomId(), name: profile.name || 'Lifter', look: profile.look, decor: profile.decor,
    joined: Date.now(), turns: 0, weight: 60, best: 0, waiting: true, ...ENTRANCE,
  }));
  const [members, setMembers] = useState<Member[]>([me]);
  const [bots, setBots] = useState<Member[]>(() => [
    bot('Filter Kiran', { skin: 3, hair: 1, outfit: 5, colour: 3 }, Date.now() + 1),
    bot('Bunty', { skin: 1, hair: 4, beard: 1, colour: 2 }, Date.now() + 2),
  ]);
  const [ready, setReady] = useState(false);
  const [shout, setShout] = useState('');
  const [chats, setChats] = useState<Record<string, { text: string; n: number }>>({});
  const [lifting, setLifting] = useState(false);
  const [note, setNote] = useState('');
  const room = useRef<Room | null>(null);
  const placed = useRef(false);

  // People come first: the regulars leave as soon as a real friend sits down.
  const everyone = useMemo(() => {
    const real = members.map((m) => (m.id === me.id ? me : m));
    return real.length > 1 ? real : [...real, ...bots];
  }, [members, bots, me]);
  const line = queue(everyone);
  const current = line[0];
  const myTurn = current.id === me.id;
  const turnKey = `${current.id}:${current.turns}`;
  const press = usePress(kit?.control ?? null, myTurn && !lifting);

  const chat = (id: string, text: string) => {
    const n = Date.now();
    setChats((c) => ({ ...c, [id]: { text, n } }));
    setTimeout(() => setChats((c) => (c[id]?.n === n ? Object.fromEntries(Object.entries(c).filter(([k]) => k !== id)) : c)), 4000);
  };

  // Handlers change every render, so the room calls them through a ref.
  const handlers = useRef<{ message: (from: string, m: RoomMessage) => void }>({ message: () => {} });
  handlers.current.message = (from, m) => {
    if (!kit) return;
    if (m.type === 'react') return kit.stage.react(m.kind);
    if (m.type === 'chat') return chat(from, CHAT_LINES[m.line]);
    if (m.type === 'say') return chat(from, m.text);
    if (from !== current.id) return;
    if (m.type === 'hold') kit.stage.hold(null, m.seconds);
    if (m.type === 'meter') kit.control.show(m);
    if (m.type === 'cancel') { kit.control.clear(); void kit.stage.cancel(); }
    if (m.type === 'result') void showResult(m.ok, m.perfect, m.late, current);
  };

  useEffect(() => {
    let gone = false;
    void openRoom(code, me, {
      onMembers: (list) => {
        if (gone) return;
        const others = list.filter((m) => m.id !== me.id);
        // Start level with whoever is already here.
        if (!placed.current && others.length) {
          placed.current = true;
          setMe((m) => ({ ...m, turns: Math.max(m.turns, startingTurns(others)) }));
        }
        setMembers([me, ...others]);
      },
      onMessage: (from, message) => handlers.current.message(from, message),
    }).then((r) => { if (gone) r.leave(); else { room.current = r; setReady(true); } });
    return () => { gone = true; room.current?.leave(); room.current = null; };
    // Join once per table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  useEffect(() => { if (ready) room.current?.update(me); }, [me, ready]);

  const showResult = async (ok: boolean, perfect: boolean, late: boolean, who: Member) => {
    if (!kit) return;
    setLifting(true);
    say(`${who.name} ${ok ? 'locks out' : 'crashes at'} ${who.weight} kilos.`);
    setShout(ok ? (perfect ? 'Makkhan!' : 'Uth gaya!') : 'ER! ER!');
    if (ok) await kit.stage.lift(perfect); else await kit.stage.crash(late);
  };

  const score = (m: Member, ok: boolean): Member => ({
    ...m, turns: m.turns + 1, weight: ok ? m.weight + STEP : m.weight, best: ok ? Math.max(m.best, m.weight) : m.best,
  });

  // A new turn: put the right person on the platform.
  useEffect(() => {
    if (!kit) return;
    const { stage, control } = kit;
    const timers: ReturnType<typeof setTimeout>[] = [];
    setLifting(false);
    stage.setLook(current.look);
    stage.setWeight(current.weight);
    void stage.getUp();
    const order = `One deadlift for ${current.name}!`;
    setShout(order);
    say(myTurn ? `${order} Your turn, ${current.weight} kilos. Hold Space.` : order);
    control.disarm();
    control.clear();
    if (myTurn) {
      control.arm(makeLift({ weight: me.weight, bar, stamina: 3, random: Math.random, calm }));
      timers.push(setTimeout(() => {
        if (control.holding || !control.armed) return;
        control.disarm();
        setNote('You took too long, so your turn was skipped.');
        setMe((m) => ({ ...m, turns: m.turns + 1 }));
      }, TURN_LIMIT));
    } else if (current.bot) {
      const lift = makeLift({ weight: current.weight, bar, stamina: 3, random: Math.random });
      const ok = Math.random() < 0.78 - (current.weight - 60) * 0.004;
      const stop = ok ? lift.base : lift.base - 0.2;
      timers.push(setTimeout(() => {
        stage.hold(null, lift.chargeTime);
        const began = performance.now();
        const meter = setInterval(() => {
          const power = (performance.now() - began) / 1000 / lift.chargeTime;
          control.show({ power: Math.min(power, stop), centre: lift.base, width: lift.width });
          if (power < stop) return;
          clearInterval(meter);
          void showResult(ok, false, false, current);
          timers.push(setTimeout(() => setBots((list) => list.map((b) => (b.id === current.id ? score(b, ok) : b))), SHOW_TIME));
        }, 40);
        timers.push(meter as unknown as ReturnType<typeof setTimeout>);
      }, 1600));
      if (Math.random() < 0.6) timers.push(setTimeout(() => chat(current.id, pick(CHAT_LINES)), 700));
    }
    return () => timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    // Runs once per turn, not when other members change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit, turnKey]);

  // My own lift: animate it here and send it to everyone watching.
  useEffect(() => {
    if (!kit) return;
    const { stage, control } = kit;
    control.onHold = (lift) => {
      setNote('');
      stage.hold(lift.chaos, lift.chargeTime);
      room.current?.send({ type: 'hold', seconds: lift.chargeTime });
    };
    control.onAbort = () => { void stage.cancel(); room.current?.send({ type: 'cancel' }); };
    control.onVerdict = (v: Verdict) => {
      const late = v.miss === 'late';
      room.current?.send({ type: 'result', ok: v.ok, perfect: v.perfect, late });
      void showResult(v.ok, v.perfect, late, me);
      setTimeout(() => setMe((m) => score(m, v.ok)), SHOW_TIME);
    };
  });
  useEffect(() => {
    if (!kit || !myTurn) return;
    const t = setInterval(() => {
      if (kit.control.holding) room.current?.send({ type: 'meter', ...kit.control.current });
    }, 125);
    return () => clearInterval(t);
  }, [kit, myTurn]);

  const react = (kind: 'chalk' | 'heart' | 'ooh') => { sfx.unlock(); kit?.stage.react(kind); room.current?.send({ type: 'react', kind }); };
  const link = `${location.origin}/?room=${code}`;

  return (
    <main className="mx-auto max-w-5xl pb-8 lg:grid lg:grid-cols-[1.2fr_1fr] lg:gap-6 lg:px-6 lg:pt-4">
      <section aria-label="Platform">
        <header className="flex items-center justify-between gap-2 px-3 py-3 lg:px-0">
          <button type="button" className="btn" onClick={onLeave}>Leave</button>
          <h1 className="text-xl">Table {code}</h1>
          <MuteButton />
        </header>
        <div className="relative h-[42dvh] min-h-72 overflow-hidden lg:rounded-2xl" {...(myTurn ? press : {})}>
          <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full ${myTurn ? 'pad' : ''}`} />
          <p className="absolute top-3 left-4 font-display text-4xl tabular-nums">{current.weight}<span className="ml-1 text-lg text-foam">kg</span></p>
          <p key={shout + turnKey} aria-hidden className="pop absolute inset-x-3 top-[24%] text-center font-display text-3xl [text-shadow:0_2px_14px_#000]">{shout}</p>
        </div>
        <div className="px-4 pt-3 lg:px-0">
          <Meter control={kit?.control ?? null} />
          <button type="button" data-pad {...press} aria-disabled={!myTurn || lifting}
            className={`pad btn mt-3 min-h-16 w-full text-lg ${myTurn && !lifting ? 'btn-main' : ''}`}>
            {!myTurn ? `${current.name} is up` : lifting ? 'Lifting' : settings.tapMode ? 'Tap to pull, tap to lock out' : 'Your turn. Hold to pull'}
          </button>
          <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Reactions">
            <button type="button" className="btn" onClick={() => react('chalk')}>Throw chalk</button>
            <button type="button" className="btn" onClick={() => react('heart')}>Send hearts</button>
            <button type="button" className="btn" onClick={() => react('ooh')}>Oooh!</button>
          </div>
          {note && <p className="mt-2 text-foam">{note}</p>}
        </div>
      </section>

      <section aria-label="Waiting area" className="px-4 pt-6 lg:px-0 lg:pt-3">
        <h2 className="text-2xl">In the cafe</h2>
        <div className="relative mt-3 overflow-hidden rounded-2xl bg-[linear-gradient(#33242a,#241b22_62%,#4a3020_62%,#33211a)] px-2 pb-5">
        <FairyLights />
        <ul className="relative grid grid-cols-2 gap-x-2 gap-y-14 pt-20 xs:grid-cols-3">
          {everyone.map((m, i) => {
            const place = line.findIndex((x) => x.id === m.id);
            return (
              <li key={m.id} className="relative flex flex-col items-center text-center">
                {chats[m.id] && <p className="pop absolute bottom-full z-10 mb-1 max-w-full rounded-lg [overflow-wrap:anywhere] bg-milk px-2 py-1 text-sm leading-tight font-semibold text-night">{chats[m.id].text}</p>}
                <span className="bob -mb-2" style={{ animationDelay: `${-i * 0.7}s` }}><Avatar look={m.look} size={68} face={place === 0 ? 'strain' : 'calm'} /></span>
                <TableTop decor={DECORS.find((d) => d.id === m.decor)?.emoji ?? ''} />
                <p className="mt-1 max-w-full truncate font-bold">{m.name}{m.id === me.id && ' (you)'}</p>
                <p className="text-sm text-foam">{place === 0 ? 'Lifting now' : `Number ${place} in line`}{m.best > 0 && `, best ${m.best} kg`}</p>
                {m.bot && <p className="text-sm text-foam">House regular</p>}
              </li>
            );
          })}
        </ul>
        </div>
        <TalkForm className="mt-5" onSay={(text) => { chat(me.id, text); room.current?.send({ type: 'say', text }); }} />
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quick lines">
          {CHAT_LINES.map((text, i) => (
            <button key={text} type="button" className="btn !min-h-11 !px-3 text-sm" onClick={() => { chat(me.id, text); room.current?.send({ type: 'chat', line: i }); }}>{text}</button>
          ))}
        </div>
        <button type="button" className="btn mt-5 w-full" onClick={async () => setNote((await copyText(link)) ? 'Invite link copied.' : `Invite link: ${link}`)}>Copy invite link</button>
        {!online && <p className="mt-2 text-sm text-foam">On this site the link works between tabs of the same browser only.</p>}
      </section>
    </main>
  );
}

function FairyLights() {
  return (
    <svg viewBox="0 0 300 40" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-10 w-full" aria-hidden>
      <path d="M0 4Q50 30 100 8T200 8T300 4" fill="none" stroke="#120d10" strokeWidth="1.5" />
      {[[22, 14], [50, 18], [78, 15], [122, 3], [150, 1], [178, 3], [222, 13], [250, 15], [278, 10]].map(([x, y]) => (
        <g key={x}><circle cx={x} cy={y + 4} r="9" fill="#f5a524" opacity=".14" /><circle cx={x} cy={y + 4} r="2.6" fill="#ffd98a" /></g>
      ))}
    </svg>
  );
}

function TableTop({ decor }: { decor: string }) {
  return (
    <span className="relative block" aria-hidden>
      <svg viewBox="0 0 90 40" className="w-24">
        <path d="M42 14h6v20h-6z" fill="#3a2718" /><ellipse cx="45" cy="35" rx="16" ry="3.500" fill="#2a1c12" />
        <ellipse cx="45" cy="12" rx="42" ry="8" fill="#a5713f" /><ellipse cx="45" cy="10.500" rx="42" ry="7.500" fill="#c08a53" />
        <path d="M20 1h11v5a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4z" fill="#fff3df" /><path d="M31 2.500h2a2 2 0 0 1 0 4h-2.500" stroke="#fff3df" fill="none" strokeWidth="1.500" />
      </svg>
      {decor && <span className="absolute -top-3 right-3 text-xl">{decor}</span>}
    </span>
  );
}
