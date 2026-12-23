import { describe, expect, it } from 'vitest';
import { BARS, getBar, isOpen } from '../src/data/bars';
import { dailyFor, rivalOfTheDay } from '../src/game/daily';
import { judge, makeLift, powerAt, zoneAt, OVERHOLD } from '../src/game/lift';
import { applyRun, liveStreak, newProfile } from '../src/game/progress';
import { seeded } from '../src/game/rng';
import { afterLift, canSip, platesFor, sip, startRun, type Run } from '../src/game/run';
import { moveIntoOneGym } from '../src/store/game';
import { istDay, msToIstMidnight, weekendKey } from '../src/game/time';

const focusBar = getBar('focus');
const lift = (weight: number, extra = {}) =>
  makeLift({ weight, bar: focusBar, stamina: 3, random: seeded('x'), ...extra });
const GOOD = { ok: true, perfect: false, miss: null, error: 0 };
const PERFECT = { ...GOOD, perfect: true };
const BAD = { ok: false, perfect: false, miss: 'early' as const, error: -1 };
const noon = Date.parse('2026-12-23T12:00:00+05:30');
const run = (extra: Partial<Run> = {}): Run => ({ ...startRun('focus', 60), over: true, ...extra });

describe('lift', () => {
  it('gets harder with weight', () => {
    expect(lift(160).width).toBeLessThan(lift(60).width);
    expect(lift(160).chargeTime).toBeLessThan(lift(60).chargeTime);
  });
  it('is always winnable, for every bar, weight and tiredness', () => {
    for (const bar of BARS)
      for (let weight = 40; weight <= 400; weight += 20)
        for (const stamina of [0, 3]) {
          const l = makeLift({ weight, bar, stamina, random: seeded(bar.id + weight) });
          let won = false;
          for (let held = 0; held <= l.chargeTime; held += 0.001) won ||= judge(l, held, held).ok;
          expect(won, `${bar.id} ${weight} ${stamina}`).toBe(true);
        }
  });
  it('crashes on early, late and over-long holds', () => {
    const l = lift(100);
    expect(judge(l, 0.1, 0.1).miss).toBe('early');
    const late = l.chargeTime * (OVERHOLD + 0.01);
    expect(judge(l, late, late).ok).toBe(false);
  });
  it('keeps the sweet spot on the meter', () => {
    const l = lift(200, { bar: { speed: 1, room: 1, drift: 3 } });
    for (let t = 0; t < 10; t += 0.05) {
      const c = zoneAt(l, t, t % l.chargeTime);
      expect(c + l.width / 2).toBeLessThan(1);
      expect(c - l.width / 2).toBeGreaterThan(0.05);
    }
    expect(powerAt(l, 99)).toBe(1);
  });
  it('keeps the Focus Corner free of surprises, and rewards a warm-up', () => {
    for (let i = 0; i < 200; i++) expect(lift(200, { quiet: true, random: seeded(`${i}`) }).chaos).toBeNull();
    expect(lift(100, { warm: true }).width).toBeGreaterThan(lift(100).width);
  });
  it('tired is worse, power-ups are better, calm mode stays still', () => {
    expect(lift(100, { stamina: 0 }).width).toBeLessThan(lift(100).width);
    expect(lift(100, { boost: true }).width).toBeGreaterThan(lift(100).width);
    expect(lift(100, { chalk: true }).chargeTime).toBeGreaterThan(lift(100).chargeTime);
    const calm = lift(100, { calm: true });
    expect(zoneAt(calm, 0, 0)).toBe(zoneAt(calm, 3, 0.4));
  });
});

describe('run', () => {
  it('adds 10 kg on success and only spends stamina on imperfect lifts', () => {
    const a = afterLift(startRun('focus', 60), GOOD, false);
    expect([a.weight, a.best, a.stamina, a.volume]).toEqual([70, 60, 2, 60]);
    expect(afterLift(a, PERFECT, false).stamina).toBe(2);
  });
  it('socks save exactly one crash', () => {
    const saved = afterLift(startRun('focus', 60), BAD, true);
    expect([saved.over, saved.weight]).toEqual([false, 60]);
    expect(afterLift(saved, BAD, true).over).toBe(true);
  });
  it('sips refill until the flask is empty', () => {
    let r = { ...startRun('focus', 60), stamina: 0 };
    expect(canSip(startRun('focus', 60))).toBe(false);
    r = sip(r);
    expect([r.stamina, r.sips]).toEqual([1, 4]);
  });
  it('loads the right plates', () => {
    for (let kg = 40; kg <= 400; kg += 10)
      expect(20 + 2 * platesFor(kg).reduce((s, p) => s + p.kg, 0)).toBe(kg);
  });
});

describe('moving old saves into one gym', () => {
  it('keeps the best lift and removes duplicates', () => {
    const { profile } = moveIntoOneGym({ profile: { pr: 160, homeBar: 'saket', bestByBar: { saket: 100, cp: 120, meerut: 160 }, flags: ['saket', 'cp'], friends: [] } });
    expect(profile).toMatchObject({ pr: 160, bestByBar: { focus: 120, heavy: 160 }, flags: ['focus'] });
    expect(profile).not.toHaveProperty('homeBar');
  });
});

describe('time', () => {
  it('rolls over at midnight in India', () => {
    expect(istDay(Date.parse('2026-12-23T18:29:59Z'))).toBe('2026-12-23');
    expect(istDay(Date.parse('2026-12-23T18:30:00Z'))).toBe('2026-12-24');
    expect(msToIstMidnight(Date.parse('2026-12-23T18:29:59Z'))).toBe(1000);
  });
  it('finds the weekend', () => {
    expect(weekendKey(Date.parse('2026-12-26T12:00:00+05:30'))).toBe('2026-12-26');
    expect(weekendKey(Date.parse('2026-12-27T23:00:00+05:30'))).toBe('2026-12-26');
    expect(weekendKey(noon)).toBeNull();
  });
  it('never has two seasonal platforms fighting for one spot', () => {
    for (let i = 0; i < 366; i++) {
      const day = istDay(noon + i * 86_400_000);
      expect(BARS.filter((b) => b.season && isOpen(b, day)).length).toBeLessThan(2);
    }
  });
  it('opens seasonal bars on time', () => {
    expect(isOpen(getBar('newyear'), '2026-12-23')).toBe(true);
    expect(isOpen(getBar('newyear'), '2027-02-01')).toBe(false);
    expect(isOpen(getBar('monsoon'), '2026-08-01')).toBe(true);
  });
});

describe('daily and home', () => {
  it('is the same all day, valid, and never a closed bar', () => {
    expect(dailyFor('2026-12-23')).toEqual(dailyFor('2026-12-23'));
    for (let i = 0; i < 400; i++) {
      const day = istDay(noon + i * 86_400_000);
      const d = dailyFor(day);
      expect(isOpen(d.bar, day)).toBe(true);
      expect(d.target).toBeGreaterThan(d.start);
    }
  });
  it('sends a rival worth beating', () => {
    expect(rivalOfTheDay('2026-12-23').weight).toBeGreaterThan(60);
  });
});

describe('progress', () => {
  const p = newProfile('abc12345');
  it('sets PRs, unlocks bars and plants flags', () => {
    const { profile, rewards } = applyRun(p, run({ best: 120, lifts: 7 }), { now: noon });
    expect(profile.pr).toBe(120);
    expect(rewards.unlocked).toContain('speed');
    expect(profile.flags).toEqual(['focus']);
    expect(rewards.badges).toEqual(expect.arrayContaining(['first100', 'flag1', 'dry']));
    expect(profile.powerUps.espresso).toBe(2);
    const again = applyRun(profile, run({ best: 120, lifts: 7 }), { now: noon });
    expect(again.rewards).toMatchObject({ flag: false, badges: [], newPr: false, unlocked: [] });
  });
  it('pays the daily once a day and counts streaks', () => {
    const day = '2026-12-23';
    const one = applyRun(p, run(), { now: noon, daily: day });
    expect(one.rewards.dailyFirst).toBe(true);
    const two = applyRun(one.profile, run(), { now: noon, daily: day });
    expect([two.rewards.dailyFirst, two.profile.streak.count]).toEqual([false, 1]);
    const next = applyRun(two.profile, run(), { now: noon + 86_400_000, daily: '2026-12-24' });
    expect(next.profile.streak.count).toBe(2);
    expect(liveStreak(next.profile, '2026-12-25')).toBe(2);
    expect(liveStreak(next.profile, '2026-12-26')).toBe(0);
    expect(applyRun(next.profile, run(), { now: noon, daily: '2026-12-29' }).profile.streak.count).toBe(1);
  });
  it('pays the daily target once', () => {
    const { target } = dailyFor('2026-12-23');
    const ctx = { now: noon, daily: '2026-12-23' };
    const a = applyRun(p, run({ best: target }), ctx);
    expect(a.rewards.dailyTarget).toBe(true);
    expect(applyRun(a.profile, run({ best: target }), ctx).rewards.dailyTarget).toBe(false);
  });
  it('beats the rival of the day once a day', () => {
    const home = p;
    const a = applyRun(home, run({ best: 200 }), { now: noon });
    expect(a.profile.honour).toBe(1);
    expect(applyRun(a.profile, run({ best: 200 }), { now: noon }).profile.honour).toBe(1);
  });
  it('awards shame and comebacks', () => {
    const flop = applyRun(p, run({ crashedAt: 60 }), { now: noon });
    expect(flop.rewards.badges).toContain('shame60');
    expect(applyRun(flop.profile, run({ best: 70, lifts: 2 }), { now: noon }).rewards.badges).toContain('comeback');
  });
  it('counts team weekends only at the weekend', () => {
    const t = { ...p, team: 'MEERUT MUSCLE' };
    expect(applyRun(t, run({ volume: 300 }), { now: noon }).profile.weekend.volume).toBe(0);
    const sat = Date.parse('2026-12-26T12:00:00+05:30');
    expect(applyRun(t, run({ volume: 300 }), { now: sat }).profile.weekend.volume).toBe(300);
  });
});
