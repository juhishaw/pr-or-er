import { DECORS } from '../data/cosmetics';
import { DRINKS, type Drink } from '../data/drinks';
import { drawBarbell } from '../scene/draw';
import { drawLifter } from '../scene/lifter';
import type { DayPart } from '../game/clock';
import type { Actor } from './actors';
import { PLATFORMS, PROPS, STATIONS, WALLS, WORLD, type Point, type Prop, type Rect, type Station } from './layout';

type Ctx = CanvasRenderingContext2D;
/** People are drawn at half the size of the close-up lifter. */
export const PERSON = 0.5;
const SANS = '"Hanken Grotesk Variable", sans-serif';

export interface View {
  t: number;
  actors: Actor[];
  me: string;
  camera: { x: number; y: number; zoom: number };
  near: Station | null;
  /** Weight waiting on each platform. */
  weights: Record<string, number>;
  /** Platforms with your flag. */
  flags: string[];
  names: Record<string, string>;
  accents: Record<string, string>;
  board: { now: string; next: string };
  /** What the barista is making right now. */
  making: Drink | null;
  /** Reactions floating over people. */
  now: number;
  pops: { kind: 'cheer' | 'boo' | 'chalk'; x: number; y: number; at: number }[];
  /** How people feel about you, shown next to their name. */
  moods: Record<string, number>;
  /** Time of day outside, and what is in the windows. */
  part: DayPart;
  lights: boolean;
  rain: boolean;
  /** 0 with the lights on, 1 in a power cut. */
  dark: number;
  /** Beats of the music so far, or null when it is quiet. */
  beat: number | null;
  cat: { x: number; y: number; path: Point[]; left: boolean; asleep: boolean } | null;
  calm: boolean;
  target: { x: number; y: number } | null;
}

export function drawGym(ctx: Ctx, W: number, H: number, v: View) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d0a0d';
  ctx.fillRect(0, 0, W, H);
  const { x, y, zoom } = v.camera;
  ctx.setTransform(zoom, 0, 0, zoom, W / 2 - x * zoom, H / 2 - y * zoom);
  drawFloors(ctx);
  drawNorthWall(ctx, v);
  for (const [id, p] of Object.entries(PLATFORMS)) drawPlatform(ctx, id, p.x, p.y, v);
  drawRing(ctx, v);

  // Painter's algorithm: whatever stands further down the screen is in front.
  const jobs: { base: number; draw: () => void }[] = [
    ...WALLS.map((w) => ({ base: w.y + w.h, draw: () => drawWall(ctx, w) })),
    ...PROPS.map((p) => ({ base: p.y + p.h, draw: () => drawProp(ctx, p, v) })),
    ...v.actors.map((a) => ({ base: a.y + (a.sunk ? 60 : a.act?.kind === 'run' ? 30 : a.figure.sit ? 14 : 0), draw: () => drawActor(ctx, a, v) })),
  ];
  const { cat } = v;
  if (cat) jobs.push({ base: cat.y, draw: () => drawGymCat(ctx, cat, v) });
  jobs.sort((a, b) => a.base - b.base).forEach((j) => j.draw());
  drawMood(ctx, v);
  // Names and speech go on top of everything.
  for (const a of v.actors) drawLabel(ctx, a, v);
  for (const p of v.pops) drawPop(ctx, p, (v.now - p.at) / 1500, v.calm);
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, colour: string, r = 0) {
  ctx.fillStyle = colour;
  if (!r) return ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function text(ctx: Ctx, value: string, x: number, y: number, size: number, colour: string, font = SANS, max?: number) {
  ctx.font = `${font === SANS ? 700 : 400} ${size}px ${font}`;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y, max);
}

function drawFloors(ctx: Ctx) {
  // Rubber floor with flecks
  box(ctx, 0, 120, 910, 670, '#29242b');
  for (let i = 0; i < 260; i++) box(ctx, (i * 137.5) % 900, 125 + ((i * 89.3) % 650), 2.5, 2.5, i % 3 ? '#38313b' : '#5a4a3a');
  ctx.strokeStyle = '#1f1a21';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 150; x < 900; x += 150) { ctx.moveTo(x, 120); ctx.lineTo(x, 780); }
  for (let y = 270; y < 780; y += 150) { ctx.moveTo(0, y); ctx.lineTo(900, y); }
  ctx.stroke();
  // Wooden boards at the bar
  box(ctx, 910, 120, 590, 530, '#5e4129');
  for (let row = 0, y = 120; y < 650; y += 26, row++) {
    box(ctx, 910, y, 590, 1.5, '#4a3220');
    for (let x = 910 + ((row * 83) % 150); x < 1500; x += 150) box(ctx, x, y, 1.5, 26, '#4a3220');
  }
  // Locker room tiles
  checks(ctx, { x: 0, y: 790, w: 570, h: 410 }, 40, '#33454b', '#2b3c42');
  // Reception
  box(ctx, 570, 780, 340, 420, '#3a3036');
  box(ctx, 690, 1000, 100, 200, '#7a3527', 4);
  box(ctx, 698, 1000, 84, 200, '#94442f');
  // Spa stone
  checks(ctx, { x: 910, y: 650, w: 590, h: 550 }, 58, '#3f5450', '#394d4a');
  box(ctx, 1255, 700, 245, 175, '#8a5a34');
  for (let y = 700; y < 875; y += 19) box(ctx, 1255, y, 245, 1.5, '#6d4525');
}
function checks(ctx: Ctx, r: Rect, size: number, a: string, b: string) {
  box(ctx, r.x, r.y, r.w, r.h, a);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  for (let j = 0; j * size < r.h; j++) for (let i = j % 2; i * size < r.w; i += 2) box(ctx, r.x + i * size, r.y + j * size, size, size, b);
  ctx.restore();
}

function drawNorthWall(ctx: Ctx, v: View) {
  box(ctx, 0, 0, WORLD.w, 120, '#241c25');
  for (let row = 0; row < 8; row++) for (let i = 0; i < 40; i++) if ((row * 7 + i * 13) % 5 < 2) box(ctx, i * 40 - (row % 2) * 20, row * 15, 36, 12, '#2c232d');
  box(ctx, 0, 114, WORLD.w, 6, '#120d12');
  // Mirror behind the dumbbells
  box(ctx, 322, 18, 266, 88, '#6b4526', 3);
  const glass = ctx.createLinearGradient(328, 20, 580, 104);
  glass.addColorStop(0, '#53616d');
  glass.addColorStop(0.5, '#738490');
  glass.addColorStop(1, '#4b5863');
  ctx.fillStyle = glass;
  ctx.fillRect(328, 24, 254, 76);
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  ctx.beginPath();
  ctx.moveTo(380, 24); ctx.lineTo(420, 24); ctx.lineTo(370, 100); ctx.lineTo(330, 100);
  ctx.fill();
  text(ctx, 'PR or ER', 150, 62, 44, '#fff3df', 'Gloock, serif');
  text(ctx, 'Therapy is expensive,', 755, 52, 17, '#f5a524');
  text(ctx, 'deadlift is free', 755, 74, 17, '#f5a524');
  drawWindow(ctx, 254, v);
  drawWindow(ctx, 598, v);
  if (v.lights) drawFairyLights(ctx, v);
  // Bar: shelves, stage screen and menu
  box(ctx, 934, 26, 180, 70, '#0f0c10', 4);
  text(ctx, 'ON STAGE', 1024, 40, 11, '#cdbfae');
  text(ctx, v.board.now, 1024, 58, 16, '#f5a524', SANS, 168);
  text(ctx, v.board.next, 1024, 80, 12, '#fff3df', SANS, 168);
  box(ctx, 1130, 58, 150, 5, '#7a4f2c');
  ['#d8432f', '#f0a01e', '#9be8a8', '#efe4d2', '#e0568d', '#f0a01e', '#efe4d2'].forEach((c, i) => { box(ctx, 1138 + i * 20, 36, 12, 22, c, 3); box(ctx, 1141 + i * 20, 31, 6, 6, '#1d171e'); });
  box(ctx, 1300, 16, 180, 92, '#1f2a25', 4);
  ctx.strokeStyle = '#6b4526';
  ctx.lineWidth = 4;
  ctx.strokeRect(1300, 16, 180, 92);
  text(ctx, 'Coffee & Juice', 1390, 34, 19, '#ffe2ae', 'Gloock, serif');
  ['coffee', 'juice'].forEach((from, col) =>
    DRINKS.filter((d) => d.from === from).forEach((d, i) => text(ctx, d.name, 1346 + col * 88, 53 + i * 14, 10, '#e8e0d4', SANS, 82)));
}

function drawWall(ctx: Ctx, w: Rect) {
  const up = 40;
  box(ctx, w.x, w.y + w.h - up, w.w, up, '#3b2f3a');
  box(ctx, w.x, w.y - up, w.w, w.h, '#6a5666');
  if (w.h > 40) box(ctx, w.x, w.y - up, w.w, w.h, '#6a5666');
  box(ctx, w.x, w.y + w.h - 5, w.w, 5, '#1c151c');
}

function drawPlatform(ctx: Ctx, id: string, x: number, y: number, v: View) {
  const stage = id === 'stage';
  const [hw, hh] = stage ? [122, 62] : [104, 50];
  if (stage) box(ctx, x - hw - 8, y - hh + 2, hw * 2 + 16, hh * 2 + 10, '#120d10', 6);
  box(ctx, x - hw, y - hh + 6, hw * 2, hh * 2, '#4f321b', 4);
  box(ctx, x - hw, y - hh, hw * 2, hh * 2, '#1c181d', 4);
  box(ctx, x - 48, y - hh, 96, hh * 2, stage ? '#b9834c' : '#9a6a3b');
  for (let i = -2; i <= 2; i++) box(ctx, x + i * 19, y - hh, 1.2, hh * 2, '#6f4a28');
  ctx.strokeStyle = v.accents[id] ?? '#f5a524';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x - hw + 3, y - hh + 3, hw * 2 - 6, hh * 2 - 6);
  if (stage) for (let i = 0; i < 11; i++) oval(ctx, x - hw + 12 + i * 22, y + hh + 6, 3, 3, v.calm || Math.floor(v.t * 3 + i) % 3 ? '#ffd98a' : '#7a5520');
  text(ctx, v.names[id] ?? '', x, y + hh - 11, 12, '#fff3df', SANS, hw * 2 - 20);
  if (v.flags.includes(id)) {
    box(ctx, x + hw - 16, y - hh - 38, 3, 42, '#fff3df');
    ctx.fillStyle = '#ff6b57';
    ctx.beginPath();
    ctx.moveTo(x + hw - 13, y - hh - 38); ctx.lineTo(x + hw + 13, y - hh - 30); ctx.lineTo(x + hw - 13, y - hh - 20);
    ctx.fill();
  }
}

/** A ring marks places where you can do something. The closest one lights up. */
function drawRing(ctx: Ctx, v: View) {
  for (const s of STATIONS) {
    const on = v.near?.id === s.id;
    const pulse = v.calm ? 0 : Math.sin(v.t * 3) * 1.5;
    ctx.strokeStyle = on ? '#f5a524' : 'rgba(255,243,223,.35)';
    ctx.lineWidth = on ? 3.5 : 2;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 20 + (on ? pulse : 0), 9 + (on ? pulse / 2 : 0), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (v.target) oval(ctx, v.target.x, v.target.y, 6, 3, '#f5a524');
}

function drawProp(ctx: Ctx, p: Prop, v: View) {
  const { x, y, w, h } = p;
  const base = y + h;
  const cx = x + w / 2;
  switch (p.kind) {
    case 'barbell': {
      if (v.actors.some((a) => a.lifting?.platform === p.id && a.act)) return;
      ctx.save();
      ctx.translate(cx, base - 4);
      ctx.scale(PERSON, PERSON);
      drawBarbell(ctx, { figure: { stand: 1, pose: 0, fall: 0, sip: 0, strain: 0, face: 'calm' }, weight: v.weights[p.id!] ?? 60, drop: 0, held: false, tilt: 0, bend: 0 });
      ctx.restore();
      return;
    }
    case 'dumbbells':
      box(ctx, x, base - 40, w, 6, '#4b444f'); box(ctx, x, base - 18, w, 6, '#4b444f');
      for (const lx of [x + 4, x + w - 10]) box(ctx, lx, base - 44, 6, 44, '#37313b');
      for (let i = 0; i < 9; i++) for (const row of [0, 22]) {
        const dx = x + 20 + i * 24.5;
        box(ctx, dx - 7, base - 49 + row, 14, 3, '#a7a1ae'); box(ctx, dx - 9, base - 53 + row, 6, 11, '#1a161c', 2); box(ctx, dx + 3, base - 53 + row, 6, 11, '#1a161c', 2);
      }
      return;
    case 'treadmill':
      box(ctx, x, y, w, h, '#17131a', 5); box(ctx, x + 8, y + 4, w - 16, h - 8, '#3a343f', 3);
      for (let i = 0; i < 4; i++) box(ctx, x + 8, y + 6 + ((i * 16 + (v.calm ? 0 : v.t * 40)) % 58), w - 16, 1.5, '#4d4653');
      box(ctx, x + 3, y - 38, 4, 46, '#6b6472'); box(ctx, x + w - 7, y - 38, 4, 46, '#6b6472');
      box(ctx, x + 5, y - 50, w - 10, 18, '#231d26', 4); box(ctx, x + 14, y - 46, w - 28, 9, '#9be8a8', 2);
      return;
    case 'counter':
      box(ctx, x, base - 44, w, 44, '#3d2618', 3); box(ctx, x - 5, base - 54, w + 10, 13, '#c08a53', 3);
      for (let i = 0; i < 9; i++) box(ctx, x + 12 + i * 42, base - 36, 30, 30, '#4b301f', 2);
      // Espresso machine, blender and oranges
      box(ctx, x + 26, base - 92, 62, 36, '#8d8590', 4); box(ctx, x + 32, base - 78, 50, 18, '#2a242c'); box(ctx, x + 52, base - 66, 9, 8, '#fff3df', 1);
      for (let i = 0; i < 4; i++) box(ctx, x + 32 + i * 13, base - 99, 9, 6, '#efe4d2');
      if (v.making?.from === 'coffee') { box(ctx, x + 55, base - 72, 2, 8, v.making.colour); box(ctx, x + 34, base - 88, 5, 5, '#9be8a8', 2); }
      const mix = v.making?.from === 'juice' ? v.making : null;
      const jolt = mix && !v.calm ? Math.sin(v.t * 60) * 1.5 : 0;
      box(ctx, x + 290 + jolt, base - 94, 22, 32, 'rgba(255,255,255,.35)', 3); box(ctx, x + 292 + jolt, base - 84, 18, 22, mix?.colour ?? '#f0a01e', 3); box(ctx, x + 290, base - 63, 22, 9, '#37313b', 2);
      for (const [ox, oy] of [[330, 58], [342, 58], [354, 58], [336, 67], [348, 67]]) oval(ctx, x + ox, base - oy, 6, 6, '#f0902a');
      if (!v.calm) for (let i = 0; i < (v.making?.from === 'coffee' ? 9 : 3); i++) { ctx.globalAlpha = 0.25; oval(ctx, x + 56 + Math.sin(v.t * 2 + i) * 4, base - 104 - ((v.t * 14 + i * 9) % 27), 5, 5, '#fff'); ctx.globalAlpha = 1; }
      return;
    case 'table':
      for (const s of [-1, 1]) { oval(ctx, cx + s * 50, y + h - 3, 13, 5, '#2b1b11'); box(ctx, cx + s * 50 - 2, y - 6, 4, 26, '#2b1b11'); oval(ctx, cx + s * 50, y - 5, 14, 6, '#8d4a35'); }
      box(ctx, cx - 3, y - 14, 6, 34, '#2b1b11'); oval(ctx, cx, base - 2, 16, 5, '#2b1b11');
      oval(ctx, cx, y - 14, 30, 12, '#8f6137'); oval(ctx, cx, y - 17, 30, 12, '#cf9a62');
      box(ctx, cx - 17, y - 27, 10, 8, '#fff3df', 2); box(ctx, cx + 8, y - 30, 7, 12, '#f0a01e', 2);
      return;
    case 'machine':
      box(ctx, x, base - 58, w, 58, '#d8432f', 4); box(ctx, x + 4, base - 53, w - 8, 14, '#ffe2ae', 2); box(ctx, x + 6, base - 32, w - 12, 5, '#1d171e'); box(ctx, x + 9, base - 29, w - 18, 10, '#fff');
      return;
    case 'lockers':
      box(ctx, x - 4, base - 92, w + 8, 92, '#27343a', 3);
      for (let i = 0; i < 10; i++) {
        const lx = x + i * 40;
        const mine = i === 5;
        box(ctx, lx + 1, base - 88, 38, 84, mine ? '#f5a524' : i % 2 ? '#5f8590' : '#547782', 2);
        for (let k = 0; k < 3; k++) box(ctx, lx + 10, base - 80 + k * 5, 20, 2, 'rgba(0,0,0,.35)');
        text(ctx, String(i + 1), lx + 20, base - 54, 11, mine ? '#21140a' : '#e9f2f4');
        box(ctx, lx + 31, base - 44, 3, 9, '#1c262a');
      }
      return;
    case 'bench':
      for (const lx of [x + 14, x + w - 20]) box(ctx, lx, base - 16, 6, 16, '#2b1b11');
      box(ctx, x, base - 24, w, 11, '#b9834c', 3); box(ctx, x, base - 15, w, 4, '#6f4a28', 2);
      return;
    case 'icebath':
      box(ctx, x - 6, y - 8, w + 12, h + 14, '#cfe0e4', 16); box(ctx, x - 6, base - 8, w + 12, 14, '#8fa9b0', 8);
      box(ctx, x + 6, y + 2, w - 12, h - 14, '#4aa3c7', 12);
      for (let i = 0; i < 9; i++) box(ctx, x + 18 + ((i * 47) % (w - 50)), y + 10 + ((i * 31) % (h - 42)) + Math.sin(v.t * 1.5 + i) * (v.calm ? 0 : 2), 13, 10, 'rgba(235,250,255,.8)', 3);
      return;
    case 'sauna':
      box(ctx, x - 14, y - 34, w + 28, 40, '#6d4525', 3);
      for (let i = 1; i < 6; i++) box(ctx, x - 14, y - 34 + i * 7, w + 28, 1, '#54341b');
      box(ctx, x, base - 24, w, 12, '#d9a066', 3); box(ctx, x, base - 14, w, 14, '#a06a3a', 2);
      box(ctx, x + w - 26, base + 2, 30, 24, '#2a242c', 3); for (let i = 0; i < 4; i++) oval(ctx, x + w - 20 + i * 6, base + 2, 4, 3, i % 2 ? '#ff8a5c' : '#5d5661');
      if (!v.calm) for (let i = 0; i < 6; i++) { const k = (v.t * 0.25 + i / 6) % 1; ctx.globalAlpha = 0.22 * (1 - k); oval(ctx, x + 20 + i * 28, base - 20 - k * 60, 10 + k * 14, 8 + k * 10, '#fff'); } ctx.globalAlpha = 1;
      return;
    case 'lounger':
      box(ctx, x, base - 18, w, 14, '#efe4d2', 6); box(ctx, x, base - 8, w, 8, '#a08b72', 3); box(ctx, x + 4, base - 34, 34, 22, '#fff8ec', 7);
      return;
    case 'desk':
      box(ctx, x, base - 40, w, 40, '#4b301f', 4); box(ctx, x - 5, base - 50, w + 10, 13, '#c08a53', 3);
      box(ctx, x + 20, base - 74, 34, 24, '#1d171e', 3); box(ctx, x + 98, base - 80, 48, 30, '#1f2a25', 2);
      text(ctx, 'Notices', x + 122, base - 65, 10, '#ffe2ae');
      return;
    case 'plant':
      box(ctx, x, base - 20, w, 20, '#a5533a', 3);
      ctx.strokeStyle = '#4f8a5c';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (const [dx, dy] of [[-18, -52], [-8, -66], [6, -68], [18, -54]]) { ctx.beginPath(); ctx.moveTo(cx, base - 18); ctx.quadraticCurveTo(cx + dx * 0.3, base + dy * 0.7, cx + dx, base + dy); ctx.stroke(); }
  }
}

function drawActor(ctx: Ctx, a: Actor, v: View) {
  ctx.save();
  if (a.sunk) { ctx.beginPath(); ctx.rect(a.x - 80, a.y - 140, 160, 140 - a.sunk); ctx.clip(); }
  else oval(ctx, a.x, a.y + 1, 19, 6, 'rgba(0,0,0,.35)');
  if (a.id === v.me && !a.sunk) { ctx.strokeStyle = '#8ecbff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(a.x, a.y + 1, 23, 8, 0, 0, 7); ctx.stroke(); }
  ctx.translate(a.x, a.y);
  // Anyone standing or sitting around moves to the music.
  if (v.beat !== null && !a.act && !a.path.length && !a.sunk) ctx.translate(0, -Math.abs(Math.sin((v.beat + a.name.length * 0.5) * Math.PI)) * 3.5);
  ctx.scale(PERSON, PERSON);
  const bar = a.lifting;
  if (bar && a.act) {
    // The bar sits a little in front of the feet in the gym, and in the hands while lifting.
    drawLifter(ctx, a.figure, a.look, v.t, () => drawBarbell(ctx, { figure: a.figure, weight: bar.weight, drop: 0, held: true, tilt: 0, bend: bar.bend }));
  } else drawLifter(ctx, a.figure, a.look, v.t + a.name.length);
  ctx.restore();
  if (a.figure.sit && a.decor !== 'none') {
    ctx.font = '18px serif';
    ctx.textAlign = 'center';
    ctx.fillText(DECORS.find((d) => d.id === a.decor)?.emoji ?? '', a.x + 26, a.y - 26);
  }
}

function drawPop(ctx: Ctx, p: View['pops'][number], k: number, calm: boolean) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - k * k);
  for (let i = 0; i < 6; i++) {
    const dx = (i - 2.5) * 15;
    const rise = calm ? 20 : 15 + k * (45 + (i % 3) * 18);
    if (p.kind === 'chalk') oval(ctx, p.x + dx * (1 + k), p.y - 50 - Math.sin(i * 2) * 18 - rise * 0.3, 14 + k * 20, 11 + k * 15, 'rgba(255,255,255,.75)');
    else if (i % 2) { ctx.font = '22px serif'; ctx.textAlign = 'center'; ctx.fillText(p.kind === 'cheer' ? '👏' : '👎', p.x + dx, p.y - 85 - rise); }
  }
  ctx.restore();
}

function drawLabel(ctx: Ctx, a: Actor, v: View) {
  // Keep words the same size on screen however far the camera is.
  const k = Math.min(1.5, Math.max(1, (window.devicePixelRatio > 1 ? 2 : 1) / v.camera.zoom));
  const mine = a.id === v.me;
  ctx.font = `700 ${12 * k}px ${SANS}`;
  const mood = v.moods[a.id] ?? 0;
  const label = a.name + (mood >= 2 ? ' ❤️' : mood <= -2 ? ' 😠' : '');
  const width = ctx.measureText(label).width + 10 * k;
  const y = a.y - (a.sunk ? 4 : -13 * k);
  box(ctx, a.x - width / 2, y - 8 * k, width, 16 * k, 'rgba(20,16,20,.82)', 5 * k);
  text(ctx, label, a.x, y + 0.5, 12 * k, mine ? '#8ecbff' : '#fff3df');
  if (!a.bubble) return;
  const top = a.y - (a.figure.sit ? 86 : a.figure.fall > 0.5 ? 66 : 100) - 10 * k;
  ctx.font = `700 ${13 * k}px ${SANS}`;
  const lines = wrap(a.bubble.text);
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18 * k;
  const tall = (lines.length - 1) * 16 * k;
  // Keep the words on screen when the speaker is near the edge.
  const edge = ctx.canvas.width / 2 / v.camera.zoom;
  const half = edge - bw / 2 - 6;
  const bx = half > 0 && Math.abs(a.x - v.camera.x) < edge ? Math.min(v.camera.x + half, Math.max(v.camera.x - half, a.x)) : a.x;
  box(ctx, bx - bw / 2, top - 12 * k - tall, bw, 24 * k + tall, '#fff3df', 9 * k);
  ctx.beginPath();
  ctx.moveTo(a.x - 5 * k, top + 11 * k); ctx.lineTo(a.x + 5 * k, top + 11 * k); ctx.lineTo(a.x, top + 18 * k);
  ctx.fill();
  lines.forEach((l, i) => text(ctx, l, bx, top + 0.5 - tall + i * 16 * k, 13 * k, '#141014'));
}
/** Break speech into short lines. */
export function wrap(value: string, max = 24): string[] {
  const lines = [''];
  for (const word of value.split(' ').flatMap((w) => w.match(new RegExp(`.{1,${max}}`, 'gu')) ?? [])) {
    const last = lines[lines.length - 1];
    if (last && last.length + word.length + 1 > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}

const SKY: Record<DayPart, [string, string]> = {
  morning: ['#f7b267', '#ffe3b0'], day: ['#6bb7e8', '#cdeafc'], evening: ['#4a3a78', '#ef7f5a'], night: ['#0c1236', '#243063'],
};
/** A window in the north wall, so you can see what time it is. */
function drawWindow(ctx: Ctx, x: number, v: View) {
  const [y, w, h] = [22, 54, 74];
  box(ctx, x - 4, y - 4, w + 8, h + 8, '#6b4526', 3);
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, v.rain && v.part !== 'night' ? '#5b6a78' : SKY[v.part][0]);
  sky.addColorStop(1, v.rain && v.part !== 'night' ? '#93a3ad' : SKY[v.part][1]);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  if (v.part === 'night') { oval(ctx, x + 36, y + 18, 8, 8, '#f4efe0'); oval(ctx, x + 32, y + 16, 7, 7, '#151c46'); for (let i = 0; i < 6; i++) box(ctx, x + 6 + ((i * 17) % 44), y + 8 + ((i * 23) % 34), 2, 2, '#fff'); }
  else if (!v.rain) oval(ctx, x + 30, y + (v.part === 'day' ? 16 : 42), 9, 9, '#fff3c4');
  // Rooftops across the road
  [16, 26, 12, 21].forEach((tall, i) => box(ctx, x + i * 13.5, y + h - tall, 13.5, tall, v.part === 'night' ? '#0a0d22' : v.part === 'evening' ? '#33254a' : '#6d7f8c'));
  if (v.part === 'night' || v.part === 'evening') for (const [lx, ly] of [[4, 9], [18, 19], [22, 11], [45, 14]]) box(ctx, x + lx, y + h - ly, 3, 4, '#ffd166');
  if (v.rain) {
    ctx.strokeStyle = 'rgba(225,240,255,.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const k = ((v.calm ? 0 : v.t * 1.3) + i * 0.37) % 1; ctx.moveTo(x + ((i * 19) % (w - 4)) + 4, y + k * (h - 9)); ctx.lineTo(x + ((i * 19) % (w - 4)) + 2, y + k * (h - 9) + 8); }
    ctx.stroke();
  }
  box(ctx, x + w / 2 - 1.5, y, 3, h, '#6b4526');
}
function drawFairyLights(ctx: Ctx, v: View) {
  ctx.strokeStyle = '#1a141b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < WORLD.w; x += 150) { ctx.moveTo(x, 4); ctx.quadraticCurveTo(x + 75, 26, x + 150, 4); }
  ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const k = (i % 6) / 6;
    const y = 4 + 44 * k * (1 - k);
    const glow = v.calm ? 1 : 0.65 + 0.35 * Math.sin(v.t * 1.6 + i * 1.9);
    ctx.globalAlpha = glow * (1 - v.dark);
    oval(ctx, i * 25, y + 4, 3.6, 4.6, ['#ffd166', '#ff7fb0', '#8ecbff', '#9be8a8'][i % 4]);
  }
  ctx.globalAlpha = 1;
}
function drawGymCat(ctx: Ctx, cat: NonNullable<View['cat']>, v: View) {
  const step = v.calm ? 3 : Math.sin(v.t * 14) * 4;
  ctx.save();
  ctx.translate(cat.x, cat.y);
  oval(ctx, 0, 1, 20, 5, 'rgba(0,0,0,.35)');
  if (cat.left) ctx.scale(-1, 1);
  ctx.strokeStyle = '#e08a3c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  const ears = (x: number, y: number) => { ctx.fillStyle = '#e08a3c'; for (const e of [-5, 4]) { ctx.beginPath(); ctx.moveTo(x + e - 3, y - 4); ctx.lineTo(x + e, y - 13); ctx.lineTo(x + e + 4, y - 4); ctx.fill(); } };
  if (cat.asleep) {
    const breath = v.calm ? 0 : Math.sin(v.t * 2) * 0.8;
    oval(ctx, 0, -8, 18, 9 + breath, '#e08a3c');
    ctx.beginPath(); ctx.arc(-3, -6, 14, 0.5, 2.6); ctx.stroke();
    ears(12, -9); oval(ctx, 12, -9, 7.5, 6.5, '#e08a3c');
    ctx.strokeStyle = '#22140c'; ctx.lineWidth = 1.4;
    for (const e of [9.500, 15]) { ctx.beginPath(); ctx.arc(e, -10, 2, 0.3, 2.8); ctx.stroke(); }
    ctx.restore();
    text(ctx, 'z z z', cat.x + 6, cat.y - 34 - (v.calm ? 0 : Math.sin(v.t * 1.5) * 4), 13, '#fff3df');
    return;
  }
  for (const [x, d] of [[-11, step], [-6, -step], [8, step], [12, -step]]) { ctx.beginPath(); ctx.moveTo(x, -8); ctx.lineTo(x + d, 0); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-14, -13); ctx.quadraticCurveTo(-26, -16, -23 + step * 0.4, -30); ctx.stroke();
  oval(ctx, 0, -12, 16, 7, '#e08a3c');
  ears(17, -20); oval(ctx, 17, -20, 7.5, 7.5, '#e08a3c');
  oval(ctx, 20, -21, 1.4, 1.4, '#22140c');
  ctx.restore();
}

const TINT: Record<DayPart, string> = { morning: 'rgba(255,196,120,.13)', day: 'rgba(0,0,0,0)', evening: 'rgba(120,40,90,.13)', night: 'rgba(8,10,52,.36)' };
/** The hour changes the colour of the whole room. Lamps, neon and phone torches go on top. */
function drawMood(ctx: Ctx, v: View) {
  box(ctx, -400, -400, WORLD.w + 800, WORLD.h + 800, TINT[v.part]);
  ctx.save();
  ctx.globalAlpha = 1 - v.dark;
  drawLight(ctx);
  if (v.part === 'night') {
    ctx.shadowBlur = 22;
    ctx.shadowColor = '#ff4fa0';
    text(ctx, 'PR or ER', 150, 62, 44, '#ffc2de', 'Gloock, serif');
    ctx.shadowColor = '#46c8ff';
    text(ctx, 'Therapy is expensive,', 755, 52, 17, '#bfeaff');
    text(ctx, 'deadlift is free', 755, 74, 17, '#bfeaff');
    ctx.shadowBlur = 0;
    glow(ctx, 150, 90, 230, '255,79,160', 0.2);
    glow(ctx, 755, 90, 230, '70,200,255', 0.2);
  }
  ctx.restore();
  if (v.dark < 0.01) return;
  box(ctx, -400, -400, WORLD.w + 800, WORLD.h + 800, `rgba(4,4,12,${0.8 * v.dark})`);
  for (const a of v.actors) if (a.id === v.me || a.name.length % 2) glow(ctx, a.x, a.y - 40, 90, '225,238,255', 0.2 * v.dark);
}
function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Warm pools of light over the stage and the counter. */
function drawLight(ctx: Ctx) {
  for (const [x, y, r, a] of [[PLATFORMS.stage.x, PLATFORMS.stage.y, 260, 0.26], [1205, 230, 330, 0.16], [PLATFORMS.focus.x, PLATFORMS.focus.y, 170, 0.14]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,190,100,${a})`);
    g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
