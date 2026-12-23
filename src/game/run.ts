import { MAX_STAMINA, type Verdict } from './lift';

/** One run: lift, add 10 kg, repeat until you crash. */
export interface Run {
  barId: string;
  weight: number;
  /** Heaviest successful lift, 0 if none. */
  best: number;
  stamina: number;
  /** Sips left in the flask. Spend them wisely. */
  sips: number;
  /** Has touched the flask this run. */
  sipped: boolean;
  /** Did some cardio first: the opening lift is easier. */
  warm: boolean;
  /** Somebody you treated is cheering for the opening lift. */
  cheered: boolean;
  lifts: number;
  perfects: number;
  /** Total kg locked out, used for team weekends. */
  volume: number;
  crashedAt: number | null;
  socksUsed: boolean;
  usedPowerUp: { espresso: boolean; chalk: boolean };
  over: boolean;
}

export const STEP = 10;
export const FLASK = 5;

/** `extras` come from the juice bar, the spa and the treadmill. */
export const startRun = (barId: string, start: number, extras: { sips: number; warm: boolean; cheered?: boolean } = { sips: 0, warm: false }): Run => ({
  barId, weight: start, best: 0, stamina: MAX_STAMINA, sips: FLASK + extras.sips, sipped: false, warm: extras.warm, cheered: Boolean(extras.cheered), lifts: 0, perfects: 0, volume: 0,
  crashedAt: null, socksUsed: false, usedPowerUp: { espresso: false, chalk: false }, over: false,
});

/** A perfect lift costs no stamina. A normal one costs a shot. A crash ends the run unless socks save it. */
export function afterLift(run: Run, verdict: Verdict, hasSocks: boolean): Run {
  if (verdict.ok) {
    return {
      ...run,
      warm: false,
      cheered: false,
      best: Math.max(run.best, run.weight),
      weight: run.weight + STEP,
      lifts: run.lifts + 1,
      volume: run.volume + run.weight,
      perfects: run.perfects + (verdict.perfect ? 1 : 0),
      stamina: verdict.perfect ? run.stamina : Math.max(0, run.stamina - 1),
    };
  }
  if (hasSocks && !run.socksUsed) return { ...run, socksUsed: true };
  return { ...run, crashedAt: run.weight, over: true };
}

export const canSip = (run: Run) => !run.over && run.sips > 0 && run.stamina < MAX_STAMINA;
export const sip = (run: Run): Run =>
  canSip(run) ? { ...run, sipped: true, sips: run.sips - 1, stamina: run.stamina + 1 } : run;

/** Plates on one side of a 20 kg bar, heaviest first. */
export const PLATES = [
  { kg: 25, colour: '#cf3b2e', r: 24, w: 8 },
  { kg: 20, colour: '#2f62c4', r: 24, w: 7 },
  { kg: 15, colour: '#e8b428', r: 21, w: 6.5 },
  { kg: 10, colour: '#2f9560', r: 18, w: 6 },
  { kg: 5, colour: '#ece6da', r: 13, w: 5 },
];
export function platesFor(weight: number): typeof PLATES {
  let side = Math.max(0, (weight - 20) / 2);
  const out: typeof PLATES = [];
  for (const plate of PLATES) while (side >= plate.kg) { out.push(plate); side -= plate.kg; }
  return out;
}
