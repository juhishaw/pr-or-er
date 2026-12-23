import type { Look } from '../data/cosmetics';
import { restingFigure, type Figure } from '../scene/lifter';
import { findPath } from './path';
import type { Point } from './layout';

/** Someone in the gym: you, a friend, or a regular. */
export interface Actor extends Point {
  id: string;
  name: string;
  look: Look;
  figure: Figure;
  path: Point[];
  speed: number;
  /** Runs once, when they get where they were going. */
  arrive: (() => void) | null;
  /** Up to the waist in the ice bath, for example. Everything below this height is hidden. */
  sunk: number;
  bubble: { text: string; until: number } | null;
  /** Which platform's bar is in their hands. */
  lifting: { platform: string; weight: number; bend: number } | null;
  act: Act | null;
  decor: string;
}

/** A movement on a platform, as a function of time since it began. */
export type Act =
  | { kind: 'hold'; at: number; seconds: number }
  | { kind: 'lift'; at: number; ok: boolean }
  | { kind: 'run'; at: number };

export const makeActor = (id: string, name: string, look: Look, at: Point, speed = 135): Actor => ({
  id, name, look, x: at.x, y: at.y, figure: { ...restingFigure(), walk: 1, step: 0 }, path: [], speed,
  arrive: null, sunk: 0, bubble: null, lifting: null, act: null, decor: 'none',
});

export function walkTo(a: Actor, to: Point, arrive: (() => void) | null = null) {
  stand(a);
  a.path = findPath(a, to);
  a.arrive = arrive;
  if (!a.path.length) { a.arrive = null; arrive?.(); }
}
export function stand(a: Actor) {
  Object.assign(a.figure, { sit: 0, stand: 1, walk: 1, fall: 0, pose: 0, strain: 0, face: 'calm', back: false, turn: 0, sip: 0, drink: undefined });
  a.sunk = 0;
  a.act = null;
  a.lifting = null;
}
export function sit(a: Actor, at: Point) {
  stand(a);
  a.path = [];
  Object.assign(a, at);
  a.figure.sit = 1;
}
export const speak = (a: Actor, text: string, now: number, ms = 3200) => { a.bubble = { text, until: now + ms }; };

/** Move along the path and swing the legs. */
export function stepActor(a: Actor, dt: number, now: number) {
  if (a.bubble && now > a.bubble.until) a.bubble = null;
  if (a.act) return playAct(a, now);
  const next = a.path[0];
  if (!next) { a.figure.step = 0; return; }
  const dx = next.x - a.x;
  const dy = next.y - a.y;
  const far = Math.hypot(dx, dy);
  const move = a.speed * dt;
  stride(a, dx / (far || 1), dy / (far || 1), dt);
  if (far > move) { a.x += (dx / far) * move; a.y += (dy / far) * move; return; }
  a.x = next.x;
  a.y = next.y;
  a.path.shift();
  if (!a.path.length) {
    a.figure.step = 0;
    a.figure.back = false;
    const done = a.arrive;
    a.arrive = null;
    done?.();
  }
}
export function stride(a: Actor, dx: number, dy: number, dt: number) {
  a.figure.walk = 1;
  a.figure.step = (a.figure.step ?? 0) + dt * a.speed * 0.075;
  a.figure.turn = dx;
  a.figure.back = dy < -0.75;
}

const ease = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
export const LIFT_SECONDS = 2.5;

function playAct(a: Actor, now: number) {
  const f = a.figure;
  const act = a.act!;
  const t = (now - act.at) / 1000;
  if (act.kind === 'run') { Object.assign(f, { walk: 1, back: true, step: t * 13, strain: Math.min(0.6, t / 6) }); return; }
  f.walk = 0;
  f.back = false;
  if (act.kind === 'hold') {
    Object.assign(f, { stand: 1 - ease(t / 0.15), pose: 0, strain: Math.min(1, t / act.seconds), face: 'strain' });
    if (a.lifting) a.lifting.bend = 0;
    return;
  }
  if (act.ok) {
    const up = t < 1.6 ? ease(t / 0.6) : 1 - ease((t - 1.6) / 0.25);
    Object.assign(f, { pose: up, stand: ease((t - 1.95) / 0.3), strain: up < 0.9 && t < 1 ? 0.8 : 0, face: t > 0.5 ? 'win' : 'strain', fall: 0 });
    if (a.lifting) a.lifting.bend = up * Math.min(16, Math.max(1, (a.lifting.weight - 60) * 0.1));
  } else {
    Object.assign(f, {
      pose: t < 0.3 ? ease(t / 0.3) * 0.25 : 0, stand: ease((t - 2.1) / 0.3),
      fall: ease((t - 0.3) / 0.25) * (1 - ease((t - 2.1) / 0.3)), strain: 0, face: t > 0.35 && t < 2.2 ? 'dizzy' : t < 1 ? 'strain' : 'calm',
    });
    if (t > 0.3) a.lifting = null;
  }
  if (t > LIFT_SECONDS) stand(a);
}
