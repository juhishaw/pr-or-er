import { PLATFORMS, PROPS, WALLS, WORLD, type Point, type Rect } from './layout';

/** Walking: a coarse grid, A* across it, then a pass that straightens the route. */
const CELL = 20;
const COLS = WORLD.w / CELL;
const ROWS = WORLD.h / CELL;
/** Half the width of a person's feet. */
const BODY = 11;

const solid: Rect[] = [{ x: 0, y: 0, w: WORLD.w, h: 128 }, ...WALLS, ...PROPS];

export function canStand(x: number, y: number): boolean {
  if (x < BODY + 4 || x > WORLD.w - BODY - 4 || y > WORLD.h - 12) return false;
  return !solid.some((r) => x > r.x - BODY && x < r.x + r.w + BODY && y > r.y - BODY && y < r.y + r.h + BODY);
}
const free: boolean[] = Array.from({ length: COLS * ROWS }, (_, i) => canStand((i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2));
const centre = (i: number): Point => ({ x: (i % COLS) * CELL + CELL / 2, y: Math.floor(i / COLS) * CELL + CELL / 2 });

/** People go around platforms, not through somebody's lift, unless that is where they are headed. */
const onMat = (p: Point) => Object.values(PLATFORMS).some((m) => Math.abs(p.x - m.x) < 95 && p.y > m.y - 60 && p.y < m.y + 70);
const mat = free.map((_, i) => onMat(centre(i)));

/** Closest walkable cell, so tapping on a table takes you next to it. */
function nearest(p: Point): number {
  let best = -1;
  let distance = Infinity;
  for (let i = 0; i < free.length; i++) {
    if (!free[i]) continue;
    const c = centre(i);
    const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
    if (d < distance) { distance = d; best = i; }
  }
  return best;
}

function clearLine(a: Point, b: Point): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
  const visiting = onMat(a) || onMat(b);
  for (let i = 0; i <= n; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
    if (!canStand(p.x, p.y) || (!visiting && onMat(p))) return false;
  }
  return true;
}

export function findPath(from: Point, to: Point): Point[] {
  const start = nearest(from);
  const goal = nearest(to);
  const end = canStand(to.x, to.y) ? to : centre(goal);
  const cost = new Float64Array(free.length).fill(Infinity);
  const came = new Int32Array(free.length).fill(-1);
  const open = new Set([start]);
  const target = centre(goal);
  const guess = (i: number) => Math.hypot(centre(i).x - target.x, centre(i).y - target.y);
  cost[start] = 0;
  while (open.size) {
    let here = -1;
    let low = Infinity;
    for (const i of open) { const f = cost[i] + guess(i); if (f < low) { low = f; here = i; } }
    if (here === goal) break;
    open.delete(here);
    const cx = here % COLS;
    const cy = Math.floor(here / COLS);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const next = ny * COLS + nx;
        // No squeezing diagonally past a corner.
        if (!free[next] || !free[cy * COLS + nx] || !free[ny * COLS + cx]) continue;
        const c = cost[here] + (dx && dy ? CELL * 1.414 : CELL) * (mat[next] ? 8 : 1);
        if (c < cost[next]) { cost[next] = c; came[next] = here; open.add(next); }
      }
  }
  if (came[goal] === -1 && goal !== start) return [];
  const cells: Point[] = [end];
  for (let i = came[goal]; i !== -1; i = came[i]) cells.unshift(centre(i));

  const route: Point[] = [];
  let at = from;
  for (let i = 0; i < cells.length; i++) {
    if (i === cells.length - 1 || !clearLine(at, cells[i + 1])) { route.push(cells[i]); at = cells[i]; }
  }
  return route;
}

/** Standing here would put you in the picture of whoever is lifting. */
export const inTheWay = (platform: string, p: Point) =>
  Math.abs(p.x - PLATFORMS[platform].x) < 95 && p.y > PLATFORMS[platform].y - 80 && p.y < PLATFORMS[platform].y + 85;
/** The closest free spot at the side of a platform, close enough to still use it. */
export function besidePlatform(platform: string, from: Point, others: Point[]): Point {
  const at = PLATFORMS[platform];
  const spots = [[-125, 115], [125, 115], [-142, 50], [144, 50], [-55, 140], [55, 140]]
    .map(([x, y]) => ({ x: at.x + x, y: at.y + y }))
    .filter((p) => canStand(p.x, p.y) && !inTheWay(platform, p));
  const free = spots.filter((p) => others.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 40));
  return (free.length ? free : spots).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
}
