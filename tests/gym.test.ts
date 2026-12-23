import { describe, expect, it, vi } from 'vitest';
import { LIFT_SECONDS, makeActor, stepActor, walkTo } from '../src/gym/actors';
import { CROWD, ENTRANCE, HANGOUTS, PLATFORMS, STATIONS, ZONES, liftSpot, zoneAt } from '../src/gym/layout';
import { besidePlatform, canStand, findPath, inTheWay } from '../src/gym/path';
import { wrap } from '../src/gym/draw';
import { DRINKS } from '../src/data/drinks';
import { Counter } from '../src/gym/counter';
import { builtIn, reply, shrug, toneOf, trimReply } from '../src/gym/chat';
import { Duel, lifts } from '../src/gym/duel';
import { afterDuel, crowdEffect, shift } from '../src/game/people';
import { StageLine } from '../src/gym/line';
import { BARISTA, STAGE_REGULARS } from '../src/gym/regulars';
import type { GymWorld } from '../src/gym/world';
import { DEFAULT_LOOK } from '../src/data/cosmetics';

describe('the gym floor', () => {
  it('lets you walk from the entrance to every station, door and platform, without crossing walls', () => {
    const places = [...STATIONS, ...ZONES.map((z) => z.door), ...CROWD, ...Object.keys(PLATFORMS).map(liftSpot)];
    for (const to of places) {
      expect(canStand(to.x, to.y), JSON.stringify(to)).toBe(true);
      const path = findPath(ENTRANCE, to);
      expect(path.at(-1), JSON.stringify(to)).toEqual({ ...path.at(-1), x: to.x, y: to.y });
      let at = ENTRANCE;
      for (const next of path) {
        for (let k = 0; k <= 1; k += 0.05) expect(canStand(at.x + (next.x - at.x) * k, at.y + (next.y - at.y) * k)).toBe(true);
        at = next;
      }
    }
  });
  it('gets next to things you cannot stand on, like a table or a wall', () => {
    for (const p of [{ x: 1210, y: 430 }, { x: 5, y: 5 }, ...HANGOUTS]) expect(findPath(ENTRANCE, p).length).toBeGreaterThan(0);
  });
  it('puts every station in the room it claims', () => {
    for (const s of STATIONS) expect(zoneAt(s).id).toBe(s.zone);
  });
  it('walks an actor to the end and finishes a lift', () => {
    const a = makeActor('a', 'A', DEFAULT_LOOK, ENTRANCE);
    let arrived = false;
    walkTo(a, STATIONS[0], () => { arrived = true; });
    for (let i = 0; i < 2000 && !arrived; i++) stepActor(a, 1 / 60, i * 16);
    expect(arrived).toBe(true);
    a.lifting = { platform: 'stage', weight: 100, bend: 0 };
    a.act = { kind: 'lift', at: 0, ok: false };
    stepActor(a, 0.016, LIFT_SECONDS * 1000 + 20);
    expect([a.act, a.lifting, a.figure.fall]).toEqual([null, null, 0]);
  });
});

it('breaks long speech into short lines without losing a letter', () => {
  const words = 'Tere se zyada toh meri chhoti behen utha leti hai aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  expect(wrap(words).every((l) => l.length <= 24)).toBe(true);
  expect(wrap(words).join('').replaceAll(' ', '')).toBe(words.replaceAll(' ', ''));
});

/** A gym with a clock but no screen. */
function fakeGym() {
  let now = 0;
  let timers: { at: number; run: () => void }[] = [];
  const actors = new Map(STAGE_REGULARS.map((r) => [r.id, makeActor(r.id, r.name, r.look, ENTRANCE)]));
  const me = makeActor('me', 'You', DEFAULT_LOOK, ENTRANCE);
  actors.set('me', me);
  const after = (s: number, run: () => void) => { timers.push({ at: now + s, run }); };
  const world = {
    actors, me, after, locked: false, view: { board: {}, weights: {} as Record<string, number> }, wander() {}, react() {}, finish() {},
    busy: new Set<string>(), onStage: null as string | null, pops: [] as string[], pop(kind: string) { world.pops.push(kind); }, say() {}, gather() {}, released: [] as string[], release(id: string) { world.released.push(id); },
    goTo(p: { x: number; y: number }) { Object.assign(me, p); },
    hold() {}, callToStage: (_: string, ready: () => void) => after(2, ready),
    perform: (_a: unknown, _p: unknown, _w: unknown, s: number, chance: () => boolean, done: (ok: boolean) => void) => after(s, () => done(chance())),
  };
  const run = (seconds: number, until = () => false) => {
    for (const end = now + seconds; now < end && !until(); now += 0.1) {
      const due = timers.filter((t) => t.at <= now);
      timers = timers.filter((t) => t.at > now);
      due.forEach((t) => t.run());
    }
  };
  return { me, world, run, line: new StageLine(world as unknown as GymWorld) };
}

describe('the stage line', () => {
  it('calls you, lets you lift, adds 10 kg and puts you back in line', () => {
    const { me, world, run, line } = fakeGym();
    run(3);
    line.join();
    expect(line.state).toMatchObject({ phase: 'waiting', ahead: 2 });
    run(60, () => line.state.phase === 'called');
    Object.assign(me, liftSpot('stage'));
    run(1);
    expect(line.state.phase).toBe('ready');
    line.hold(1);
    expect(world.locked).toBe(true);
    line.finish(true);
    run(4);
    expect(world.locked).toBe(false);
    expect(line.state).toMatchObject({ phase: 'waiting', weight: 70 });
    expect(canStand(me.x, me.y)).toBe(true);
    run(120, () => line.state.phase === 'ready');
    expect(line.state.phase).toBe('ready');
  });
  it('moves on when you do not come, or leave', () => {
    const { run, line } = fakeGym();
    run(3);
    line.join();
    run(60, () => line.state.phase === 'called');
    run(40); // this fake clock ticks coarsely, so allow more than 30 s
    expect(line.state).toMatchObject({ phase: 'out', ahead: 0 });
    line.join();
    line.leave();
    expect(line.state.phase).toBe('out');
  });
});

describe('talking', () => {
  const bunty = { id: 'botbunty', name: 'Bunty', friend: false };
  it('answers the topic, not just the greeting', () => {
    expect(builtIn(bunty, 'hi, kitna uthate ho?')).toContain('110');
    expect(builtIn(bunty, 'quantum physics')).toBeNull();
    expect(shrug('I adore submarines')).toContain('submarines');
  });
  it('notices rude and kind words, whole words only', () => {
    expect(['you are weak', 'sorry yaar', 'see you next week', 'chai?'].map(toneOf)).toEqual(['rude', 'nice', null, null]);
  });
  it('keeps replies short enough for a bubble', () => {
    expect(trimReply('"Rows, bhai."\nMore text')).toBe('Rows, bhai.');
    expect(trimReply('word '.repeat(60)).length).toBeLessThanOrEqual(113);
  });
  it('replies without any AI model', async () => {
    expect(await reply(bunty, 'tell me about submarines and whales in the ocean', 0, [])).toBeTruthy();
  });
});

describe('giving lifters space', () => {
  it('walks around a platform, not across it', () => {
    let at = { x: 270, y: 330 };
    for (const p of findPath(at, { x: 640, y: 345 })) {
      for (let k = 0; k <= 1; k += 0.05) {
        const [x, y] = [at.x + (p.x - at.x) * k, at.y + (p.y - at.y) * k];
        expect(Math.abs(x - 460) < 88 && y > 287 && y < 403).toBe(false);
      }
      at = p;
    }
    expect(at).toEqual({ x: 640, y: 345 });
  });
  it('always finds a side spot off the platform but within reach', () => {
    for (const id of Object.keys(PLATFORMS)) {
      const at = PLATFORMS[id];
      expect(inTheWay(id, liftSpot(id))).toBe(true);
      const spot = besidePlatform(id, liftSpot(id), []);
      expect([canStand(spot.x, spot.y), inTheWay(id, spot)]).toEqual([true, false]);
      expect(Math.hypot(spot.x - at.x, spot.y - at.y - 48)).toBeLessThan(160);
      const other = besidePlatform(id, liftSpot(id), [spot]);
      expect(Math.hypot(other.x - spot.x, other.y - spot.y)).toBeGreaterThan(40);
    }
  });
});

describe('people', () => {
  it('lets you react once per lift, and skips anyone busy with you', () => {
    const { world, run, line } = fakeGym();
    run(3);
    const first = line.state.lifter!;
    const seen: string[] = [];
    line.onReaction = (id, kind) => seen.push(`${id}:${kind}`);
    line.influence('boo');
    line.influence('cheer');
    expect([seen, world.pops]).toEqual([[`${first.id}:boo`], ['boo']]);
    const next = STAGE_REGULARS.find((r) => r.id !== first.id)!;
    world.busy.add(next.id);
    run(200, () => (line.state.lifter !== null && line.state.lifter.id !== first.id));
    expect(line.state.lifter?.id).not.toBe(next.id);
  });
  it('plays a duel until only one of you can lift it', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { world, run } = fakeGym();
    const duel = new Duel(world as unknown as GymWorld);
    const results: boolean[] = [];
    duel.onOver = (_, won) => results.push(won);
    // A friend whose best is 120 lifts 80, 100 and 120, then fails 140.
    const them = world.actors.get('botbunty')!;
    duel.start('botbunty', 120, true);
    for (const weight of [80, 100, 120, 140]) {
      expect(duel.state).toMatchObject({ weight, phase: 'theirs' });
      for (let i = 0; i < 2000 && them.path.length; i++) stepActor(them, 0.05, 0);
      run(20, () => duel.state!.phase === 'ready');
      expect(duel.state).toMatchObject({ phase: 'ready', theirs: weight <= 120 });
      duel.hold(1);
      duel.finish(true);
      run(4);
    }
    expect(duel.state).toMatchObject({ phase: 'over', won: true });
    expect([results, world.locked]).toEqual([[true], false]);
    duel.close();
    expect([duel.state, world.released]).toEqual([null, ['botbunty']]);
    vi.restoreAllMocks();
  });
  it('counts walking away as a loss, once', () => {
    const { world } = fakeGym();
    const duel = new Duel(world as unknown as GymWorld);
    let losses = 0;
    duel.onOver = (_, won) => { if (!won) losses++; };
    duel.start('botpinky', 130, false);
    duel.giveUp();
    duel.giveUp();
    expect(losses).toBe(1);
  });
  it('keeps moods and odds within limits', () => {
    expect(shift(shift(undefined, -5), -5).mood).toBe(-3);
    expect(afterDuel({ mood: -3, won: 1, lost: 0 }, false)).toEqual({ mood: 0, won: 1, lost: 1 });
    expect([crowdEffect([]), crowdEffect(Array(9).fill(3)), crowdEffect(Array(9).fill(-3))]).toEqual([1, 1.2, 0.85]);
    expect([lifts(100, 100, true, 0.99), lifts(110, 100, true, 0)]).toEqual([true, false]);
  });
});

describe('the coffee and juice bar', () => {
  const gym = () => {
    let now = 0;
    let timers: { at: number; run: () => void }[] = [];
    const me = makeActor('me', 'You', DEFAULT_LOOK, { x: 1205, y: 290 });
    const barista = makeActor(BARISTA.id, BARISTA.name, BARISTA.look, { x: 1180, y: 196 });
    const world = {
      me, actors: new Map([['me', me], [barista.id, barista]]), view: { making: null as unknown }, covered: true, say() {},
      after: (s: number, run: () => void) => { timers.push({ at: now + s, run }); }, get time() { return now * 1000; },
    };
    const run = (seconds: number) => {
      for (const end = now + seconds; now < end; now += 0.02) {
        const due = timers.filter((t) => t.at <= now);
        timers = timers.filter((t) => t.at > now);
        due.forEach((t) => t.run());
        stepActor(barista, 0.02, now * 1000);
      }
    };
    return { me, barista, world, run, counter: new Counter(world as unknown as GymWorld) };
  };
  it('makes every drink, hands it over and lets you finish it', () => {
    for (const drink of DRINKS) {
      const { me, barista, world, run, counter } = gym();
      let served = 0;
      counter.onServed = () => { served++; };
      counter.ask(drink);
      run(2.5);
      expect(world.view.making).toBe(drink);
      expect(counter.order?.phase).toBe('making');
      run(4.2);
      expect(counter.order?.phase).toBe('drinking');
      expect([me.figure.drink, barista.figure.drink]).toEqual([drink, undefined]);
      run(6);
      expect([counter.order, me.figure.drink, me.figure.sip, served]).toEqual([null, undefined, 0, 1]);
    }
  });
  it('keeps the drink ready until you come back', () => {
    const { me, run, counter } = gym();
    counter.ask(DRINKS[0]);
    me.y = 600;
    run(20);
    expect(counter.order?.phase).toBe('ready');
    me.y = 290;
    run(3);
    expect(counter.order?.phase).toBe('drinking');
  });
});
