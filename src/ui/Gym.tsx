import { useEffect, useMemo, useRef, useState } from 'react';
import { hush } from '../audio/music';
import * as sfx from '../audio/sfx';
import { NOT_IN, partOfDay } from '../game/clock';
import { Surprises, pet } from '../gym/surprises';
import { BARS, isOpen, seasonalBar, type Bar } from '../data/bars';
import { STATIONS, ZONES, liftSpot, platformBar, type Station, type StationId } from '../gym/layout';
import { CALLOUT, HELLO, pick } from '../data/captions';
import { PERSONAS } from '../data/people';
import { DRINKS } from '../data/drinks';
import { Counter, type Order } from '../gym/counter';
import { Duel, type DuelState } from '../gym/duel';
import { BARISTA, PLATFORM_REGULARS, RECEPTION, RUNNER, STAGE_REGULARS, WANDERERS } from '../gym/regulars';
import { StageLine, type LineState } from '../gym/line';
import { GymWorld } from '../gym/world';
import { dailyFor, rivalOfTheDay } from '../game/daily';
import { FED_UP } from '../game/people';
import { liveStreak } from '../game/progress';
import { online } from '../online/backend';
import { useGame } from '../store/game';
import { Board, useBoard } from './Board';
import { Dialog, announce, say, useCalm, useNotice } from './bits';
import { Chat } from './Chat';
import { Guide } from './Intro';
import { DuelPanel, PersonPanel, StoryLine, tellStory, type Person } from './People';
import { Reactions, StageTurn } from './StageTurn';
import { go, play, useSession } from './nav';
import { useToday } from './today';

/** Hidden stays hidden when you come back from a lift. */
let panelOpen = true;
/** Where you were standing, so coming back from a lift does not send you to the door. */
let lastSpot: { x: number; y: number } | null = null;

export function Gym() {
  const { profile } = useGame();
  const { today, left } = useToday();
  const calm = useCalm();
  const perks = useSession((s) => s.perks);
  const notice = useNotice((s) => s.text);
  const daily = useMemo(() => dailyFor(today), [today]);
  const season = seasonalBar(today);
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<GymWorld | null>(null);
  const [near, setNear] = useState<Station | null>(null);
  const [zone, setZone] = useState('desk');
  const line = useRef<StageLine | null>(null);
  const [spot, setSpot] = useState<LineState | null>(null);
  const counter = useRef<Counter | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [away, setAway] = useState(false);
  const [open, setOpen] = useState(panelOpen);
  useEffect(() => { panelOpen = open; }, [open]);
  // Your turn on stage is the one thing worth popping up for.
  useEffect(() => { if (spot?.phase === 'called') setOpen(true); }, [spot?.phase]);
  const [talking, setTalking] = useState(false);
  const [resting, setResting] = useState(false);
  const duel = useRef<Duel | null>(null);
  const [fight, setFight] = useState<DuelState | null>(null);
  const [person, setPerson] = useState<{ id: string; callout: boolean } | null>(null);
  const guide = useGame((s) => s.settings.guide);
  // Friends from challenge links, each with their heaviest lift.
  const people = useMemo(() => {
    const out = NOT_IN[partOfDay(new Date().getHours())];
    const list: (Person & { talk?: string })[] = [...STAGE_REGULARS, ...WANDERERS, RUNNER, ...PLATFORM_REGULARS, BARISTA, RECEPTION]
      .filter((r) => !out.includes(r.id)).map((r) => ({ id: r.id, name: r.name, look: r.look, strength: PERSONAS[r.id].max, friend: false }));
    const pals = new Map<string, Person & { talk?: string }>();
    for (const f of profile.friends) if ((pals.get(f.id)?.strength ?? 0) < f.weight) pals.set(f.id, { id: `pal${f.id}`, name: f.name, look: f.look, strength: f.weight, friend: true, talk: f.talk });
    return [...[...pals.values()].slice(0, 4), ...list];
  }, [profile.friends]);
  // Timers in the world outlive a render, so they read the latest state from here.
  const idle = useRef(true);
  idle.current = !person && !fight && !order && !resting && !talking && spot?.phase === 'out';
  const leavePerson = () => setPerson(null);
  useEffect(() => {
    if (!person) return;
    if (useGame.getState().settings.guide === 3) useGame.getState().setSetting({ guide: 0 });
    return () => { if (duel.current?.state?.id !== person.id) world.current?.release(person.id); };
  }, [person]);
  useEffect(() => { if (guide === 1 && near && platformBar(near.id, BARS, season)) useGame.getState().setSetting({ guide: 2 }); }, [guide, near, season]);
  const [board, setBoard] = useState<Bar | 'daily' | null>(null);

  useEffect(() => {
    const w = new GymWorld(canvas.current!, profile.name, profile.look);
    world.current = w;
    if (lastSpot) Object.assign(w.me, lastSpot);
    const pals = people.filter((p) => p.friend);
    w.invite(pals);
    // They walk in saying what they wrote on their link.
    pals.forEach((p, i) => { if (p.talk) w.after(4 + i * 4, () => w.say(p.id, p.talk!)); });
    w.onPerson = (id, callout) => {
      const mood = useGame.getState().profile.people[id]?.mood ?? 0;
      if (!callout) w.say(id, pick(HELLO[mood > 0 ? 'good' : mood < 0 ? 'bad' : 'neutral']));
      setPerson({ id, callout });
      setOpen(true);
    };
    const d = new Duel(w);
    duel.current = d;
    d.onChange = (s) => { setFight(s); if (s) setPerson(null); };
    d.onOver = (id, won) => { useGame.getState().duelOver(id, won); if (won) sfx.coins(); tellStory(world, id, 'duel', 3.5); };
    // Anyone you have pushed too far comes looking for you.
    const grudges = () => {
      const angry = people.find((p) => (useGame.getState().profile.people[p.id]?.mood ?? 0) <= FED_UP && w.actors.has(p.id));
      if (angry && idle.current) w.callOut(angry.id, pick(CALLOUT));
      w.after(9, grudges);
    };
    w.after(9, grudges);
    w.onNear = (s) => { setNear(s); if (s) say(`You are at: ${s.name}.`); };
    w.onZone = (z) => { setZone(z); setResting(false); say(ZONES.find((x) => x.id === z)!.name); };
    w.onLook = setAway;
    const bar = new Counter(w);
    counter.current = bar;
    bar.onChange = (o) => {
      setOrder(o);
      if (o) say(o.phase === 'making' ? `Making your ${o.drink.name}.` : o.phase === 'ready' ? `Your ${o.drink.name} is ready.` : `Drinking your ${o.drink.name}.`);
    };
    bar.onServed = () => { useSession.setState((s) => ({ perks: { ...s.perks, drink: true } })); tellStory(world, BARISTA.id, 'coffee', 3.5); };
    const surprises = new Surprises(w, () => idle.current && !w.locked);
    surprises.onNews = (text) => announce(text);
    w.onCat = () => pet(w);
    if (import.meta.env.DEV) Object.assign(window, { gym: { world: w, surprises } });
    // Trackpads and mouse wheels move the view too. Pinch zoom is left to the browser.
    const wheel = (e: WheelEvent) => { if (e.ctrlKey) return; e.preventDefault(); w.look(-e.deltaX, -e.deltaY); };
    const surface = canvas.current!;
    surface.addEventListener('wheel', wheel, { passive: false });
    const l = new StageLine(w);
    line.current = l;
    l.onChange = setSpot;
    l.onReaction = (id, kind) => useGame.getState().feel(id, kind === 'cheer' ? 1 : -1);
    setSpot(l.state);

    const typing = (e: KeyboardEvent) => e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).matches?.('input, select, textarea') || Boolean(document.querySelector('dialog[open], [role=dialog]'));
    const down = (e: KeyboardEvent) => { if (!typing(e) && w.key(e.code, true)) { e.preventDefault(); setResting(false); leavePerson(); } };
    const up = (e: KeyboardEvent) => { w.key(e.code, false); };
    const blur = () => w.releaseKeys();
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', blur);
    return () => {
      surface.removeEventListener('wheel', wheel);
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', blur);
      lastSpot = { x: w.me.x, y: w.me.y };
      w.destroy();
      hush(false);
      world.current = null;
    };
    // The world is built once per visit. The effect below keeps it up to date.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    w.me.look = profile.look;
    w.view.moods = Object.fromEntries(Object.entries(profile.people).map(([id, b]) => [id, b.mood]));
    w.view.calm = calm;
    w.view.names = { stage: 'Crowd Stage', season: season?.name ?? 'Coming next season' };
    for (const b of BARS) if (!b.season) { w.view.names[b.id] = b.name; w.view.accents[b.id] = b.accent; }
    if (season) w.view.accents.season = season.accent;
    w.view.flags = [...profile.flags, ...(season && profile.flags.includes(season.id) ? ['season'] : [])];
  }, [profile, calm, season]);

  const rest = (id: 'ice' | 'sauna' | 'treadmill') => {
    setResting(true);
    say(id === 'treadmill' ? 'Warming up' : 'Resting');
    world.current?.rest(id, 4, () => {
      setResting(false);
      useSession.setState((s) => ({ perks: { ...s.perks, ...(id === 'treadmill' ? { warm: true } : { spa: true }) } }));
      say(id === 'treadmill' ? 'Warmed up. Your next first lift is easier.' : 'Recovered. One extra sip on your next run.');
    });
  };
  // Tell the camera how much of the view the panel covers.
  const here = useRef<HTMLElement>(null);
  useEffect(() => {
    const watch = new ResizeObserver(() => { if (world.current) world.current.panel = here.current?.offsetHeight ?? 0; });
    watch.observe(here.current!);
    return () => watch.disconnect();
  }, []);
  // A short press walks. Moving the finger or mouse drags the view instead.
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const surface = {
    onPointerDown: (e: React.PointerEvent) => {
      if (drag.current || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      if (!d.moved && Math.hypot(dx, dy) < 8) return;
      Object.assign(d, { x: e.clientX, y: e.clientY, moved: true });
      world.current?.look(dx, dy);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      sfx.unlock();
      if (!d.moved) { setResting(false); leavePerson(); world.current?.tap(e.clientX, e.clientY); }
    },
    onPointerCancel: () => { drag.current = null; },
  };
  const rival = rivalOfTheDay(today);
  const best = profile.daily.day === today ? profile.daily.best : null;
  const streak = liveStreak(profile, today);

  const panel = (id: StationId) => {
    const bar = platformBar(id, BARS, season);
    if (bar) {
      const locked = bar.unlockAt > profile.pr || !isOpen(bar, today);
      return (
        <>
          <p className="text-foam">{bar.flavour}{profile.bestByBar[bar.id] ? ` Your best here: ${profile.bestByBar[bar.id]} kg.` : ''}</p>
          {id === rival.barId && profile.defendedOn !== today && <p className="mt-1">{rival.name} lifted {rival.weight} kg here. Match it today.</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {locked ? <p className="self-center font-bold">Unlocks at a {bar.unlockAt} kg PR</p>
              : <button type="button" className="btn btn-main" onClick={() => play({ barId: bar.id })}>Lift here</button>}
            <button type="button" className="btn" onClick={() => setBoard(bar)}>Leaderboard</button>
          </div>
        </>
      );
    }
    switch (id) {
      case 'season': return <p className="text-foam">Empty for now. A special platform shows up here each season.</p>;
      case 'stage':
      case 'machine': return (
        <>
          {spot?.phase === 'out' && <Action text="Take turns lifting in front of everyone. Join the line and we call you when it is your turn." label="Join the line" run={() => { sfx.unlock(); line.current?.join(); }} />}
          {online && <button type="button" className="btn mt-2 w-full" onClick={() => go('cafe')}>Table with friends</button>}
        </>
      );
      case 'counter': return order
        ? <p className="text-lg">{order.phase === 'making' ? `Filter Kiran is making your ${order.drink.name}.` : order.phase === 'ready' ? `Your ${order.drink.name} is ready.` : `Enjoy your ${order.drink.name}.`}</p>
        : (
          <>
            <p className="text-foam">{perks.drink ? 'Your extra sip is saved for the next run. Have another, just for fun.' : 'What will you have? Your first drink adds one sip to your next run.'}</p>
            <div className="mt-2 grid grid-cols-2 gap-x-2">
              {(['coffee', 'juice'] as const).map((from) => (
                <div key={from} role="group" aria-label={from === 'coffee' ? 'Coffee' : 'Juice'} className="flex flex-col gap-1.5">
                  <h3 className="text-lg">{from === 'coffee' ? 'Coffee' : 'Juice'}</h3>
                  {DRINKS.filter((d) => d.from === from).map((d) => (
                    <button key={d.id} type="button" className="btn !min-h-11 !justify-start !px-3 text-left text-sm" onClick={() => { sfx.unlock(); counter.current?.ask(d); }}>
                      <span aria-hidden className="size-4 shrink-0 rounded-full border border-milk" style={{ background: d.colour }} />{d.name}
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <StoryLine id={BARISTA.id} hint="Order anything" />
          </>
        );
      case 'locker': return <Action text="Outfits, power-ups, badges, team and settings." label="Open your locker" run={() => go('locker')} />;
      case 'treadmill': return resting ? <p>Running. Bas thoda aur.</p> : perks.warm ? <p className="text-foam">You are warmed up. Go lift.</p>
        : <Action text="Warm up to make the first lift of your next run easier." label="Warm up" run={() => rest('treadmill')} />;
      case 'ice':
      case 'sauna': return resting ? <p>Recovering. Phone side mein rakho.</p> : perks.spa ? <p className="text-foam">Fully recovered. One extra sip is waiting.</p>
        : <Action text="Recover for one extra sip on your next run." label={id === 'ice' ? 'Get in the ice' : 'Sit in the sauna'} run={() => rest(id)} />;
      case 'desk': return (
        <>
          <p>Daily lift: {daily.bar.name}, reach <strong>{daily.target} kg</strong>. {best !== null && `Your best: ${best} kg. `}{streak > 0 && `Streak: ${streak}.`}</p>
          <p className="text-sm text-foam">Resets in {Math.floor(left / 3600_000)}h {Math.floor((left % 3600_000) / 60_000)}m</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-main" onClick={() => play({ barId: daily.bar.id, daily: today })}>Lift the daily</button>
            <button type="button" className="btn" onClick={() => setBoard('daily')}>Leaderboard</button>
          </div>
          <StoryLine id={RECEPTION.id} hint="Talk to Shalu ji" />
        </>
      );
    }
  };

  const who = people.find((p) => p.id === person?.id);
  const stationName = (s: Station) => (s.id === 'season' && season ? season.name : s.name);

  return (
    <main className="relative h-[calc(100dvh-8.5rem)] min-h-96 overflow-hidden sm:h-[calc(100dvh-3.9rem)]">
      <h1 className="sr-only">The gym</h1>
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full cursor-grab touch-none active:cursor-grabbing" {...surface} />
      <nav aria-label="Walk to" className="absolute inset-x-2 top-2 flex justify-center gap-1">
        {ZONES.map((z) => (
          <button key={z.id} type="button" aria-current={zone === z.id ? 'location' : undefined}
            className="btn !min-h-11 !bg-night !px-2.5 text-sm aria-[current=location]:!text-amber" onClick={() => { setResting(false); leavePerson(); world.current?.goTo(z.door); }}>{z.short}</button>
        ))}
      </nav>
      {notice && <p aria-hidden className="pointer-events-none absolute inset-x-3 top-16 mx-auto w-fit max-w-md rounded-xl bg-milk px-4 py-2 text-center font-bold text-night">{notice}</p>}
      {away && !notice && <button type="button" className="btn absolute top-16 left-1/2 -translate-x-1/2 !bg-night" onClick={() => world.current?.lookBack()}>Back to me</button>}
      <section ref={here} aria-label="Here" className={`absolute bottom-2 ${open ? 'inset-x-2 mx-auto max-w-md rounded-2xl bg-room p-4' : 'left-1/2 -translate-x-1/2'}`}>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
          className={open ? 'absolute right-4 bottom-full min-h-11 rounded-t-xl bg-room px-5 font-bold' : `btn whitespace-nowrap ${near ? 'btn-main' : '!bg-night'}`}>
          {open ? 'Hide' : near ? stationName(near) : 'Show panel'}
        </button>
        {open && <>
        {!fight && !person && near?.id !== 'stage' && (!spot || spot.phase === 'out') && <Guide walk={() => world.current?.goToStation('focus')} />}
        {fight ? <DuelPanel duel={duel} state={fight} />
          : person && who ? <PersonPanel key={person.id} person={who} callout={person.callout} inLine={spot?.phase !== 'out'} world={world} duel={duel} close={leavePerson} />
          : <>
        {spot && near?.id === 'stage' && <Reactions line={line} spot={spot} />}
        {spot && <StageTurn line={line} spot={spot} walk={() => { setResting(false); world.current?.goTo(liftSpot('stage')); }} />}
        {spot && (['called', 'ready', 'lifting'].includes(spot.phase) || (near?.id === 'stage' && spot.phase === 'waiting')) ? null : near ? <><h2 className="mb-1 text-2xl">{stationName(near)}</h2>{panel(near.id)}</>
          : <p className="text-foam">Tap to walk, drag to look around. Tap people to talk to them.</p>}
        {talking && <Chat world={world} people={people} to={null} />}
        <div className="mt-3 flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Walk to a place or person</span>
          <select className="field" value="" onChange={(e) => {
            setResting(false);
            const to = e.target.value;
            if (people.some((p) => p.id === to)) world.current?.meet(to); else world.current?.goToStation(to as StationId);
          }}>
            <option value="" disabled>Walk to...</option>
            <optgroup label="Places">{STATIONS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
            <optgroup label="People">{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
          </select>
        </label>
          <button type="button" className="btn" aria-expanded={talking} onClick={() => setTalking(!talking)}>{talking ? 'Close' : 'Talk'}</button>
        </div>
        </>}
        </>}
      </section>
      {board && <Dialog title={board === 'daily' ? "Today's leaderboard" : board.name} onClose={() => setBoard(null)}>{board === 'daily' ? <Rows bar={daily.bar} daily={daily} /> : <Rows bar={board} />}</Dialog>}
    </main>
  );
}
const Rows = ({ bar, daily }: { bar: Bar; daily?: ReturnType<typeof dailyFor> }) => <Board rows={useBoard(bar, daily)} />;
const Action = ({ text, label, run }: { text: string; label: string; run: () => void }) => (
  <><p className="text-foam">{text}</p><button type="button" className="btn btn-main mt-3 w-full" onClick={run}>{label}</button></>
);
