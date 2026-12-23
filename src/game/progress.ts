import { BARS, championWeight, getBar } from '../data/bars';
import { ACHIEVEMENTS, getAchievement } from '../data/achievements';
import { DEFAULT_LOOK, type Look, type PowerUpId } from '../data/cosmetics';
import type { Rivals } from '../share/rivalry';
import { dailyFor, rivalOfTheDay } from './daily';
import type { Run } from './run';
import type { Bond } from './people';
import type { Progress } from './stories';
import { daysBetween, istDay, weekendKey } from './time';

/** Everything saved on this device. */
export interface Profile {
  id: string;
  name: string;
  look: Look;
  decor: string;
  beans: number;
  owned: string[];
  powerUps: Record<PowerUpId, number>;
  pr: number;
  bestByBar: Record<string, number>;
  flags: string[];
  runs: number;
  achievements: string[];
  /** The last run ended on its first weight. Needed for Comeback Kid. */
  lastRunFlopped: boolean;
  streak: { day: string; count: number };
  daily: { day: string; best: number };
  honour: number;
  defendedOn: string;
  team: string | null;
  teamVolume: Record<string, number>;
  weekend: { key: string; volume: number };
  rivals: Rivals;
  /** Scores that arrived in challenge links, shown on the local boards. */
  friends: { id: string; name: string; barId: string; weight: number; look: Look; talk?: string }[];
  /** Moods and duel scores of people in the gym. */
  people: Record<string, Bond>;
  /** How far you are in everyone's story. */
  stories: Record<string, Progress>;
  inbox: { id: string; text: string; at: number; read: boolean }[];
}

export const newProfile = (id: string): Profile => ({
  id, name: '', look: DEFAULT_LOOK, decor: 'none', beans: 0, owned: [],
  powerUps: { espresso: 1, chalk: 1, socks: 0 },
  pr: 0, bestByBar: {}, flags: [], runs: 0, achievements: [], lastRunFlopped: false,
  streak: { day: '', count: 0 }, daily: { day: '', best: 0 },
  honour: 0, defendedOn: '', team: null, teamVolume: {},
  weekend: { key: '', volume: 0 }, rivals: {}, friends: [], people: {}, stories: {}, inbox: [],
});

export interface Rewards {
  beans: number;
  newPr: boolean;
  flag: boolean;
  unlocked: string[];
  badges: string[];
  dailyFirst: boolean;
  dailyTarget: boolean;
  defended: string | null;
}

export interface RunContext {
  now: number;
  /** Set when this run was the daily challenge. */
  daily?: string;
  wonChallenge?: boolean;
}

/** The streak you still have today: it survives until you miss a full day. */
export const liveStreak = (p: Pick<Profile, 'streak'>, today: string): number =>
  p.streak.day && daysBetween(p.streak.day, today) <= 1 ? p.streak.count : 0;

/** Apply a finished run to a profile. Pure, so every reward rule can be tested. */
export function applyRun(p: Profile, run: Run, ctx: RunContext): { profile: Profile; rewards: Rewards } {
  const bar = getBar(run.barId);
  const today = istDay(ctx.now);
  const next: Profile = { ...p, powerUps: { ...p.powerUps }, runs: p.runs + 1 };
  const rewards: Rewards = {
    // Lifting in front of a crowd pays extra.
    beans: run.lifts * (bar.quiet ? 1 : 2) + run.perfects, newPr: run.best > p.pr, flag: false, unlocked: [], badges: [],
    dailyFirst: false, dailyTarget: false, defended: null,
  };

  next.pr = Math.max(p.pr, run.best);
  next.bestByBar = { ...p.bestByBar, [bar.id]: Math.max(p.bestByBar[bar.id] ?? 0, run.best) };
  rewards.unlocked = BARS.filter((b) => b.unlockAt > p.pr && b.unlockAt <= next.pr).map((b) => b.id);

  if (run.best >= championWeight(bar) && !p.flags.includes(bar.id)) {
    next.flags = [...p.flags, bar.id];
    rewards.flag = true;
    rewards.beans += 20;
  }

  // A run started before midnight still counts for the day it was started.
  if (ctx.daily) {
    const daily = dailyFor(ctx.daily);
    const before = p.daily.day === ctx.daily ? p.daily : { day: ctx.daily, best: -1 };
    if (before.best < 0) {
      const gap = p.streak.day ? daysBetween(p.streak.day, ctx.daily) : Infinity;
      const count = gap === 1 ? p.streak.count + 1 : gap === 0 ? p.streak.count : 1;
      next.streak = { day: ctx.daily, count };
      rewards.dailyFirst = true;
      rewards.beans += 20 + Math.min(10, count) * 5;
    }
    if (before.best < daily.target && run.best >= daily.target) {
      rewards.dailyTarget = true;
      rewards.beans += 30;
    }
    next.daily = { day: ctx.daily, best: Math.max(0, before.best, run.best) };
  }

  if (p.defendedOn !== today) {
    const rival = rivalOfTheDay(today);
    if (rival.barId === bar.id && run.best >= rival.weight) {
      next.honour = p.honour + 1;
      next.defendedOn = today;
      rewards.defended = rival.name;
      rewards.beans += 15;
    }
  }

  if (p.team) {
    next.teamVolume = { ...p.teamVolume, [bar.id]: (p.teamVolume[bar.id] ?? 0) + run.volume };
    const weekend = weekendKey(ctx.now);
    if (weekend) {
      const base = p.weekend.key === weekend ? p.weekend.volume : 0;
      next.weekend = { key: weekend, volume: base + run.volume };
    }
  }

  const hour = new Date(ctx.now).getHours();
  const earned: Record<string, boolean> = {
    first100: run.best >= 100,
    club150: run.best >= 150,
    club200: run.best >= 200,
    perfect5: run.perfects >= 5,
    shame60: run.crashedAt === 60,
    nightowl: hour < 4,
    comeback: p.lastRunFlopped && rewards.newPr,
    flag1: next.flags.length >= 1,
    flag3: ['focus', 'speed', 'heavy'].every((id) => next.flags.includes(id)),
    streak3: next.streak.count >= 3,
    streak7: next.streak.count >= 7,
    rival1: Boolean(ctx.wonChallenge),
    dry: run.best >= 120 && !run.sipped,
  };
  rewards.badges = ACHIEVEMENTS.map((a) => a.id).filter((id) => earned[id] && !p.achievements.includes(id));
  next.achievements = [...p.achievements, ...rewards.badges];
  for (const id of rewards.badges) {
    const gift = getAchievement(id)?.gift;
    if (gift) next.powerUps[gift] += 1;
    rewards.beans += 10;
  }

  next.lastRunFlopped = run.lifts === 0;
  next.beans = p.beans + rewards.beans;
  return { profile: next, rewards };
}
