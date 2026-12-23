import type { Bar } from '../data/bars';
import type { Look } from '../data/cosmetics';
import { seeded } from '../game/rng';

export interface Row {
  id: string;
  name: string;
  weight: number;
  kind: 'you' | 'player' | 'house' | 'rival';
  look?: Look;
}

/** Combine every source into one ranked board: one row per person, heaviest first, you win ties. */
export function mergeBoard(...sources: Row[][]): Row[] {
  const best = new Map<string, Row>();
  for (const row of sources.flat()) {
    if (row.weight <= 0) continue;
    const seen = best.get(row.id);
    if (!seen || row.weight > seen.weight) best.set(row.id, { ...row, kind: seen?.kind === 'you' ? 'you' : row.kind });
  }
  return [...best.values()].sort((a, b) => b.weight - a.weight || Number(b.kind === 'you') - Number(a.kind === 'you'));
}

export const houseRows = (bar: Bar): Row[] =>
  bar.house.map((h) => ({ id: `house:${h.name}`, name: h.name, weight: h.weight, kind: 'house' }));

/** House scores for a daily, seeded so they are the same for everyone. */
export const houseDailyRows = (bar: Bar, day: string, start: number): Row[] => {
  const random = seeded(`dailyhouse:${day}`);
  return bar.house.map((h) => ({
    id: `house:${h.name}`, name: h.name, kind: 'house', weight: start + Math.floor(random() * 6) * 10,
  }));
};
