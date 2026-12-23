import type { Challenge } from './links';

/** Head-to-head series, keyed by the rival's player id. */
export interface Rivalry {
  name: string;
  me: number;
  them: number;
  /** Links already counted, so replaying one cannot farm points. */
  seen: string[];
}
export type Rivals = Record<string, Rivalry>;
export type Outcome = 'win' | 'lose' | 'tie';

export const outcomeOf = (mine: number, theirs: number): Outcome =>
  mine > theirs ? 'win' : mine < theirs ? 'lose' : 'tie';

/**
 * Bring the series up to date from a link. There is no server, so each link carries the sender's
 * view of the score. Whoever has counted more games is ahead of the other, so that view wins.
 */
export function mergeSeries(rivals: Rivals, c: Challenge, myId: string): Rivalry {
  const mine = rivals[c.fromId] ?? { name: c.name, me: 0, them: 0, seen: [] };
  const linkIsNewer = c.toId === myId && c.myWins + c.theirWins > mine.me + mine.them;
  return linkIsNewer
    ? { ...mine, name: c.name, me: c.theirWins, them: c.myWins }
    : { ...mine, name: c.name };
}

export function settle(rivals: Rivals, c: Challenge, myId: string, myWeight: number) {
  const outcome = outcomeOf(myWeight, c.weight);
  const series = mergeSeries(rivals, c, myId);
  const counted = !series.seen.includes(c.nonce) && c.fromId !== myId;
  const next: Rivalry = counted
    ? {
        ...series,
        me: series.me + (outcome === 'win' ? 1 : 0),
        them: series.them + (outcome === 'lose' ? 1 : 0),
        seen: [...series.seen, c.nonce].slice(-40),
      }
    : series;
  return { outcome, counted, series: next, rivals: c.fromId === myId ? rivals : { ...rivals, [c.fromId]: next } };
}

/** Who owes the coffee, from your point of view. */
export const coffeeLine = (r: Rivalry): string =>
  r.me === r.them ? 'Level. Coffee abhi split hai.' : r.me > r.them ? `${r.name} owes you a coffee` : `You owe ${r.name} a coffee`;
