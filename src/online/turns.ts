/** Whose turn it is in the waiting room. Every client works this out alone, so there is no host. */
export interface Member {
  id: string;
  name: string;
  look: import('../data/cosmetics').Look;
  decor: string;
  joined: number;
  /** Lifts taken so far. */
  turns: number;
  weight: number;
  best: number;
  /** In line for the stage. Otherwise you are just hanging out. */
  waiting: boolean;
  x: number;
  y: number;
  bot?: boolean;
}

/** Fewest turns goes first, then whoever sat down first. */
export const queue = <T extends Pick<Member, 'id' | 'turns' | 'joined'>>(members: T[]): T[] =>
  [...members].sort((a, b) => a.turns - b.turns || a.joined - b.joined || (a.id < b.id ? -1 : 1));

/** A late joiner starts level with the least-played person, so they neither wait ages nor jump in. */
export const startingTurns = (members: Pick<Member, 'turns'>[]): number =>
  members.length ? Math.min(...members.map((m) => m.turns)) : 0;
