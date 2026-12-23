import { BARS, championWeight, getBar, isOpen, type Bar } from '../data/bars';
import { hash, seeded } from './rng';

export interface Daily {
  day: string;
  bar: Bar;
  start: number;
  target: number;
}

/** One bar and weight a day, worked out from the date so everyone gets the same one. */
export function dailyFor(day: string): Daily {
  const random = seeded(`daily:${day}`);
  const open = BARS.filter((bar) => isOpen(bar, day));
  const bar = open[Math.floor(random() * open.length)];
  const start = bar.start + Math.floor(random() * 3) * 10;
  return { day, bar, start, target: start + 30 + Math.floor(random() * 3) * 10 };
}

/** One regular calls you out in the Focus Corner every day. Match them for honour. */
export function rivalOfTheDay(day: string): { name: string; weight: number; barId: string } {
  const bar = getBar('focus');
  const random = seeded(`rival:${day}`);
  const lifter = bar.house[Math.floor(random() * bar.house.length)];
  const span = Math.max(1, Math.floor((championWeight(bar) - bar.start) / 10));
  return { name: lifter.name, weight: bar.start + 10 * Math.ceil(random() * span), barId: bar.id };
}

/** Kilos the house team lifts in a weekend, so solo players still have someone to beat. */
export const HOUSE_TEAM = 'House Blend Barbell';
export const houseTeamTotal = (weekend: string) => 2000 + (hash(`team:${weekend}`) % 21) * 100;
