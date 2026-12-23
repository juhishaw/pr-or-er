/** How you get on with someone in the gym. */
export interface Bond { mood: number; won: number; lost: number }
export const STRANGER: Bond = { mood: 0, won: 0, lost: 0 };
export const MOOD_MAX = 3;
/** This annoyed, and they come to find you. */
export const FED_UP = -3;

export const shift = (bond: Bond | undefined, by: number): Bond => {
  const b = bond ?? STRANGER;
  return { ...b, mood: Math.max(-MOOD_MAX, Math.min(MOOD_MAX, b.mood + by)) };
};
/** A duel clears the air. */
export const afterDuel = (bond: Bond | undefined, won: boolean): Bond => {
  const b = bond ?? STRANGER;
  return { mood: Math.max(0, b.mood), won: b.won + Number(won), lost: b.lost + Number(!won) };
};
export const moodName = (mood: number) => (mood >= 2 ? 'Your fan' : mood === 1 ? 'Likes you' : mood === 0 ? 'Does not know you well' : mood > FED_UP ? 'Annoyed with you' : 'Fed up with you');
/** Friends and enemies around the platform change how big the sweet spot feels. */
export const crowdEffect = (moods: number[]): number =>
  Math.max(0.85, Math.min(1.2, 1 + 0.06 * moods.reduce((sum, m) => sum + Math.sign(m), 0)));

/** Price of a coffee, in beans. The loser of a duel pays it. */
export const COFFEE = 5;
export const TREAT = 3;
