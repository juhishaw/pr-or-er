import type { Bar } from '../data/bars';

/**
 * The rules of one lift.
 *
 * Everything is a pure function of time, with no per-frame stepping. That makes a lift feel
 * identical at 30 and 120 fps, and lets a release be judged at the exact moment of the key-up
 * event instead of at the next frame.
 */
export type ChaosKind = 'cat' | 'steam' | 'dumbbell';

export interface Lift {
  weight: number;
  /** Seconds of holding needed to fill the meter. */
  chargeTime: number;
  /** Sweet spot width, as a fraction of the meter. */
  width: number;
  /** Sweet spot centre, and how it wanders. */
  base: number;
  drift: number;
  rate: number;
  phase: number;
  chaos: ChaosKind | null;
}

export interface LiftOptions {
  weight: number;
  bar: Pick<Bar, 'speed' | 'room' | 'drift'>;
  /** Espresso shots left, 0 to 3. Tired lifters get a smaller sweet spot. */
  stamina: number;
  random: () => number;
  /** Double espresso power-up. */
  boost?: boolean;
  /** Chalk bomb power-up. */
  chalk?: boolean;
  /** Warmed up on the treadmill. */
  warm?: boolean;
  /** Fans make the sweet spot bigger, hecklers smaller. 1 is neutral. */
  support?: number;
  /** No crowd, so no cats, steam or dropped dumbbells. */
  quiet?: boolean;
  /** Reduced motion: the sweet spot stays still but is slightly narrower to keep it fair. */
  calm?: boolean;
}

export type Verdict = { ok: boolean; perfect: boolean; miss: 'early' | 'late' | null; error: number };

export const MAX_STAMINA = 3;
const TIRED = [0.55, 0.8, 0.92, 1];
const CHAOS: ChaosKind[] = ['cat', 'steam', 'dumbbell'];
const PERFECT_SHARE = 0.36;
/** Hold past a full meter by this much and your grip gives out. */
export const OVERHOLD = 1.12;

export function makeLift({ weight, bar, stamina, random, boost, chalk, warm, support = 1, quiet, calm }: LiftOptions): Lift {
  const level = Math.max(0, (weight - 60) / 10);
  // Always draw the same number of random values, so options never shift a daily's sequence.
  const [spot, phase, chaosRoll, chaosPick] = [random(), random(), random(), random()];

  let width = Math.max(0.065, 0.25 * 0.935 ** level) * bar.room * TIRED[Math.max(0, Math.min(3, stamina))];
  if (boost) width *= 1.6;
  if (warm) width *= 1.25;
  width *= support;
  if (calm) width *= 0.88;
  let chargeTime = Math.max(0.62, 1.7 * 0.955 ** level) / bar.speed;
  if (chalk) chargeTime *= 1.45;

  const chaosChance = quiet || weight < 80 ? 0 : Math.min(0.45, 0.12 + level * 0.025);
  return {
    weight,
    chargeTime,
    width: Math.min(0.42, width),
    base: 0.62 + spot * 0.18,
    drift: calm ? 0 : Math.min(0.1, (0.035 + level * 0.003) * bar.drift),
    rate: 1.6 + level * 0.08,
    phase: phase * Math.PI * 2,
    chaos: chaosRoll < chaosChance ? CHAOS[Math.floor(chaosPick * CHAOS.length)] : null,
  };
}

/** Meter level after holding for `held` seconds. */
export const powerAt = (lift: Lift, held: number): number => Math.min(1, Math.max(0, held / lift.chargeTime));

/** Sweet spot centre. `t` is seconds since the lift was set up, `held` is seconds of holding. */
export function zoneAt(lift: Lift, t: number, held: number): number {
  let centre = lift.base + Math.sin(t * lift.rate + lift.phase) * lift.drift;
  if (lift.chaos && lift.drift > 0) {
    // A brief wobble in the middle of the hold, always finished before the meter is full.
    const k = (held / lift.chargeTime - 0.2) / 0.4;
    if (k > 0 && k < 1) centre += Math.sin(k * Math.PI) * Math.sin(k * 18) * 0.06;
  }
  const half = lift.width / 2;
  return Math.min(0.985 - half, Math.max(half + 0.1, centre));
}

export const gripLost = (lift: Lift, held: number): boolean => held > lift.chargeTime * OVERHOLD;

export function judge(lift: Lift, t: number, held: number): Verdict {
  const error = powerAt(lift, held) - zoneAt(lift, t, held);
  const ok = !gripLost(lift, held) && Math.abs(error) <= lift.width / 2;
  const perfect = ok && Math.abs(error) <= (lift.width / 2) * PERFECT_SHARE;
  return { ok, perfect, error, miss: ok ? null : error < 0 ? 'early' : 'late' };
}

/** Rough share of players who stop below this weight. Shown as an estimate, never as real data. */
export const estimatedPercentile = (weight: number): number =>
  weight <= 0 ? 1 : Math.round(Math.min(99, Math.max(1, 100 / (1 + Math.exp(-(weight - 112) / 21)))));
