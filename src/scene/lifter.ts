import { CHALKS, COLOURS, HAIR_COLOURS, OUTFITS, SKINS, type Look } from '../data/cosmetics';

/**
 * The lifter, drawn from joints. Units are in "world units": the floor is
 * y = 0, up is negative, and x = 0 is the middle of the body.
 */
export type Face = 'calm' | 'strain' | 'win' | 'dizzy' | 'awake';

export interface Figure {
  /** 1 = standing relaxed, 0 = on the bar. */
  stand: number;
  /** 0 = bar on the floor, 1 = locked out. */
  pose: number;
  /** 1 = sitting on the floor, seeing stars. */
  fall: number;
  /** 1 = cup at the mouth. */
  sip: number;
  /** 0-1, reddens the face and adds shaking. */
  strain: number;
  face: Face;
  /** Walking around the gym: how much, where in the stride, and which way they look (-1 to 1). */
  walk?: number;
  step?: number;
  turn?: number;
  /** Seen from behind. */
  back?: boolean;
  /** 1 = sitting on something. */
  sit?: number;
  /** What is in the cup. Coffee in a mug unless told otherwise. */
  drink?: { colour: string; glass?: boolean };
}

export const restingFigure = (): Figure => ({ stand: 1, pose: 0, fall: 0, sip: 0, strain: 0, face: 'calm' });

type P = [number, number];
interface Joints { hip: P; knee: P; foot: P; shoulder: P; elbow: P; hand: P; head: P }

const SETUP: Joints = { hip: [12, -42], knee: [30, -36], foot: [21, 0], shoulder: [24, -80], elbow: [33, -54], hand: [37, -24], head: [0, -101] };
const LOCKOUT: Joints = { hip: [12, -76], knee: [18, -39], foot: [21, 0], shoulder: [27, -130], elbow: [35, -99], hand: [37, -66], head: [0, -157] };
const READY: Joints = { hip: [12, -76], knee: [16, -39], foot: [19, 0], shoulder: [25, -128], elbow: [45, -106], hand: [22, -84], head: [0, -155] };
const FALLEN: Joints = { hip: [13, -15], knee: [36, -25], foot: [56, -4], shoulder: [23, -64], elbow: [41, -40], hand: [46, -6], head: [0, -90] };
const STROLL: Joints = { hip: [11, -76], knee: [13, -39], foot: [13, 0], shoulder: [24, -128], elbow: [33, -103], hand: [32, -80], head: [0, -155] };
const SEATED: Joints = { hip: [13, -46], knee: [18, -42], foot: [17, -8], shoulder: [24, -98], elbow: [33, -72], hand: [20, -50], head: [0, -125] };
const SIP_ELBOW: P = [44, -112];
const SIP_HAND: P = [15, -137];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixP = (a: P, b: P, k: number): P => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
function blend(a: Joints, b: Joints, k: number): Joints {
  const out = {} as Joints;
  for (const key of Object.keys(a) as (keyof Joints)[]) out[key] = mixP(a[key], b[key], k);
  return out;
}

/** Height of the hands, which is also the height of the middle of the bar. */
export const handHeight = (pose: number) => mix(SETUP.hand[1], LOCKOUT.hand[1], pose);

function solve(f: Figure): Joints {
  let j = blend(SETUP, LOCKOUT, f.pose);
  if (f.stand) j = blend(j, READY, f.stand);
  if (f.walk) j = blend(j, STROLL, f.walk);
  if (f.sit) j = blend(j, SEATED, f.sit);
  if (f.fall) j = blend(j, FALLEN, f.fall);
  return j;
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k));
  return `rgb(${c.join(',')})`;
}

type Ctx = CanvasRenderingContext2D;

function limb(ctx: Ctx, pts: P[], width: number, colour: string) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}
function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, colour: string, rot = 0) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}
const flip = ([x, y]: P): P => [-x, y];

/** `drawBar` is called between the body and the arms, so the hands close over the bar. */
export function drawLifter(ctx: Ctx, f: Figure, look: Look, t: number, drawBar?: () => void) {
  const j = solve(f);
  const skin = SKINS[look.skin];
  const colour = COLOURS[look.colour];
  const dark = shade(colour, -0.28);
  const outfit = OUTFITS[look.outfit].id;
  const bare = outfit === 'singlet' || outfit === 'tiger';
  const breathe = Math.sin(t * 2.2) * 1.2 * f.stand;
  const bodyTop = j.shoulder[1] + breathe;

  // Legs
  const trousers = outfit === 'sherwani' ? '#efe4cf' : outfit === 'lehenga' ? dark : outfit === 'singlet' || outfit === 'tiger' ? colour : '#26222b';
  for (const s of [1, -1]) {
    // Walking lifts one foot, then the other.
    const lift = f.walk ? Math.max(0, Math.sin((f.step ?? 0) + (s > 0 ? 0 : Math.PI))) * 13 * f.walk : 0;
    const m = (p: P): P => [p[0] * s, (p === j.foot ? p[1] - 7 : p[1]) - (p === j.hip ? 0 : lift)];
    const shortLegs = bare || outfit === 'tee';
    limb(ctx, [m(j.hip), m(j.knee), m(j.foot)], 15, shortLegs ? skin : trousers);
    limb(ctx, [m(j.hip), mixP(m(j.hip), m(j.knee), 0.72)], 18, trousers);
    if (shortLegs) limb(ctx, [mixP(m(j.knee), m(j.foot), 0.62), m(j.foot)], 15, '#ece4d6');
    // Shoes
    const [fx, fy] = [j.foot[0] * s, j.foot[1] - lift];
    ctx.fillStyle = '#3a2b25';
    ctx.beginPath();
    ctx.roundRect(fx - 11 + s * 3, fy - 7, 22, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#f5a524';
    ctx.fillRect(fx - 9 + s * 3, fy, 18, 2);
  }
  if (outfit === 'lehenga') {
    const hem = Math.max(j.foot[1] - 6, -10);
    const wide = mix(46, 58, 1 - f.pose);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-17, j.hip[1] - 8);
    ctx.quadraticCurveTo(-wide, mix(j.hip[1], hem, 0.55), -wide, hem);
    ctx.quadraticCurveTo(0, hem + 9, wide, hem);
    ctx.quadraticCurveTo(wide, mix(j.hip[1], hem, 0.55), 17, j.hip[1] - 8);
    ctx.fill();
    ctx.strokeStyle = '#f6cf6a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-wide + 1, hem - 3);
    ctx.quadraticCurveTo(0, hem + 6, wide - 1, hem - 3);
    ctx.stroke();
    for (let i = -2; i <= 2; i++) blob(ctx, i * 15, mix(j.hip[1], hem, 0.72), 2, 2, '#f6cf6a');
  }

  // Torso
  const [sx] = j.shoulder;
  const [hx, hy] = j.hip;
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-sx - 4, bodyTop + 2);
    ctx.quadraticCurveTo(0, bodyTop - 9, sx + 4, bodyTop + 2);
    ctx.quadraticCurveTo(sx + 2, mix(bodyTop, hy, 0.6), hx + 8, hy + 5);
    ctx.quadraticCurveTo(0, hy + 11, -hx - 8, hy + 5);
    ctx.quadraticCurveTo(-sx - 2, mix(bodyTop, hy, 0.6), -sx - 4, bodyTop + 2);
    ctx.closePath();
  };
  torso();
  ctx.fillStyle = bare ? skin : outfit === 'barista' ? '#efe7da' : colour;
  ctx.fill();
  ctx.save();
  torso();
  ctx.clip();
  if (bare) {
    // Straps and scooped neck
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-17, bodyTop - 8);
    ctx.quadraticCurveTo(-16, mix(bodyTop, hy, 0.45), 0, mix(bodyTop, hy, 0.45));
    ctx.quadraticCurveTo(16, mix(bodyTop, hy, 0.45), 17, bodyTop - 8);
    ctx.lineTo(23, bodyTop - 8);
    ctx.quadraticCurveTo(21, mix(bodyTop, hy, 0.4), 34, mix(bodyTop, hy, 0.55));
    ctx.lineTo(34, hy + 14);
    ctx.lineTo(-34, hy + 14);
    ctx.lineTo(-34, mix(bodyTop, hy, 0.55));
    ctx.quadraticCurveTo(-21, mix(bodyTop, hy, 0.4), -23, bodyTop - 8);
    ctx.fill();
    if (outfit === 'tiger') {
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++)
        for (const s of [1, -1]) {
          const y = mix(bodyTop, hy, 0.6 + i * 0.2);
          ctx.beginPath();
          ctx.moveTo(s * 30, y - 3);
          ctx.quadraticCurveTo(s * 16, y, s * 9, y + 4);
          ctx.stroke();
        }
    }
  } else if (outfit === 'sherwani') {
    ctx.fillStyle = '#f6cf6a';
    ctx.fillRect(-1.6, bodyTop - 10, 3.2, 90);
    for (let i = 0; i < 4; i++) blob(ctx, 5.5, mix(bodyTop, hy, 0.15 + i * 0.22), 1.6, 1.6, '#fff2c9');
    ctx.fillStyle = dark;
    ctx.fillRect(-11, bodyTop - 9, 22, 8);
  } else if (outfit === 'lehenga') {
    ctx.fillStyle = skin;
    ctx.fillRect(-40, mix(bodyTop, hy, 0.55), 80, mix(bodyTop, hy, 0.82) - mix(bodyTop, hy, 0.55));
    ctx.strokeStyle = '#f6cf6a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-sx, bodyTop - 4);
    ctx.lineTo(hx + 10, hy + 4);
    ctx.stroke();
  } else if (outfit === 'barista') {
    ctx.fillStyle = colour;
    ctx.fillRect(-15, mix(bodyTop, hy, 0.22), 30, 90);
    ctx.fillRect(-40, mix(bodyTop, hy, 0.6), 80, 60);
  } else if (outfit === 'hoodie') {
    ctx.strokeStyle = shade(colour, 0.6);
    ctx.lineWidth = 1.6;
    for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(s * 5, bodyTop); ctx.lineTo(s * 6, bodyTop + 16); ctx.stroke(); }
    ctx.fillStyle = dark;
    ctx.fillRect(-13, mix(bodyTop, hy, 0.6), 26, 10);
  } else if (outfit === 'tee') {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, bodyTop - 6, 11, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  // Belt, with your name on it
  const by = hy - 7;
  ctx.fillStyle = '#4b2d1c';
  ctx.beginPath();
  ctx.roundRect(-23, by - 6, 46, 13, 4);
  ctx.fill();
  ctx.strokeStyle = '#d7a35c';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (look.belt) {
    ctx.fillStyle = '#ffe3b0';
    ctx.font = '700 8.5px "Hanken Grotesk Variable", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(look.belt.toUpperCase(), 0, by + 1, 40);
  }

  drawHead(ctx, j.head[0], j.head[1] + breathe * 1.3 + (f.face === 'strain' ? Math.sin(t * 47) * f.strain : 0), look, f.face, f.strain, t, f.turn ?? 0, f.back);
  drawBar?.();

  // Arms, over the bar
  const sleeve = bare ? null : outfit === 'barista' ? '#efe7da' : colour;
  const chalk = CHALKS[look.chalk].hex;
  for (const s of [1, -1]) {
    let [shoulder, elbow, hand] = [j.shoulder, j.elbow, j.hand];
    if (s === 1 && f.sip) [elbow, hand] = [mixP(elbow, SIP_ELBOW, f.sip), mixP(hand, SIP_HAND, f.sip)];
    shoulder = [shoulder[0], bodyTop + 5];
    if (f.walk) hand = [hand[0], hand[1] - Math.max(0, Math.sin((f.step ?? 0) + (s > 0 ? Math.PI : 0))) * 12 * f.walk];
    const pts = [shoulder, elbow, hand].map((p) => (s === 1 ? p : flip(p)));
    limb(ctx, pts, 12, skin);
    if (sleeve) {
      const long = outfit === 'hoodie' || outfit === 'sherwani';
      limb(ctx, long ? [pts[0], pts[1], mixP(pts[1], pts[2], 0.75)] : [pts[0], mixP(pts[0], pts[1], 0.6)], 14.5, sleeve);
    } else blob(ctx, pts[0][0], pts[0][1], 8, 8, skin);
    blob(ctx, pts[2][0], pts[2][1], 7.5, 7, skin);
    ctx.globalAlpha = 0.55;
    blob(ctx, pts[2][0], pts[2][1] + 1, 5.5, 4.5, chalk);
    ctx.globalAlpha = 1;
    if (s === 1 && f.sip > 0.05) drawCup(ctx, pts[2][0] - 4, pts[2][1] - 2, t, f.drink);
  }

  if (f.fall > 0.6) {
    for (let i = 0; i < 4; i++) {
      const a = t * 3.2 + (i * Math.PI) / 2;
      star(ctx, Math.cos(a) * 34, j.head[1] - 30 + Math.sin(a) * 8, 6, '#ffd166');
    }
  }
}

export function drawCup(ctx: Ctx, x: number, y: number, t: number, drink?: Figure['drink']) {
  if (drink?.glass) {
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 14, 16, 25, 3);
    ctx.fill();
    ctx.fillStyle = drink.colour;
    ctx.beginPath();
    ctx.roundRect(x - 6.5, y - 9, 13, 18.5, 2);
    ctx.fill();
    limb(ctx, [[x + 1, y - 4], [x + 6, y - 25]], 2.5, '#ff6b57');
    return;
  }
  ctx.fillStyle = '#fff8ec';
  ctx.beginPath();
  ctx.roundRect(x - 7, y - 6, 14, 12, [2, 2, 6, 6]);
  ctx.fill();
  ctx.fillStyle = drink?.colour ?? '#5a3018';
  ctx.fillRect(x - 6, y - 6, 12, 2.5);
  ctx.strokeStyle = 'rgba(255,248,236,.6)';
  ctx.lineWidth = 1.8;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) ctx.lineTo(x + i * 4 + Math.sin(k * 0.9 + t * 5 + i) * 2, y - 9 - k * 3);
    ctx.stroke();
  }
}

export function star(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.fill();
}

/** Also used on its own for avatars and map flags. */
export function drawHead(ctx: Ctx, x: number, y: number, look: Look, face: Face, strain: number, t: number, turn = 0, back = false) {
  const skin = SKINS[look.skin];
  const hair = HAIR_COLOURS[look.hairColour];
  const cloth = COLOURS[look.colour];
  ctx.save();
  ctx.translate(x, y);

  // Hair behind the head
  if (look.hair === 1) blob(ctx, 0, -28, 11, 10, hair);
  if (look.hair === 2) {
    const sway = Math.sin(t * 2) * 2;
    ctx.strokeStyle = hair;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, -20);
    ctx.quadraticCurveTo(40, -16, 34 + sway, 18);
    ctx.stroke();
  }
  if (look.hair === 3) for (let i = 0; i < 9; i++) blob(ctx, Math.cos(Math.PI + (i * Math.PI) / 8) * 23, -4 + Math.sin(Math.PI + (i * Math.PI) / 8) * 20, 9, 9, hair);
  if (look.hair === 5) {
    blob(ctx, 0, 1, 29, 30, cloth);
    blob(ctx, 0, 24, 24, 12, cloth);
  }

  // Head and ears
  if (look.hair !== 5) { blob(ctx, -23, 1, 5, 6, skin); blob(ctx, 23, 1, 5, 6, skin); }
  blob(ctx, 0, 0, 23, 24, skin);
  if (strain > 0) { ctx.globalAlpha = strain * 0.42; blob(ctx, 0, 0, 23, 24, '#e03a22'); ctx.globalAlpha = 1; }

  // Beard
  if (look.beard && look.hair !== 5) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-22.5, 3);
    ctx.quadraticCurveTo(-21, 27, 0, 27);
    ctx.quadraticCurveTo(21, 27, 22.5, 3);
    ctx.quadraticCurveTo(14, 8, 0, 7);
    ctx.quadraticCurveTo(-14, 8, -22.5, 3);
    ctx.fill();
  }

  // Hair on top
  ctx.fillStyle = hair;
  if (look.hair <= 3) {
    ctx.beginPath();
    ctx.moveTo(-23.5, -3);
    ctx.bezierCurveTo(-26, -34, 26, -34, 23.5, -3);
    if (look.hair === 0) { ctx.quadraticCurveTo(18, -14, 6, -13); ctx.quadraticCurveTo(-10, -10, -23.5, -3); }
    else { ctx.quadraticCurveTo(14, -15, 0, -17); ctx.quadraticCurveTo(-14, -15, -23.5, -3); }
    ctx.fill();
  }
  if (look.hair === 3) for (let i = -2; i <= 2; i++) blob(ctx, i * 8, -19 + Math.abs(i) * 2, 7, 6, hair);
  if (look.hair === 4) {
    ctx.fillStyle = cloth;
    ctx.beginPath();
    ctx.moveTo(-25, -5);
    ctx.bezierCurveTo(-34, -42, 34, -42, 25, -5);
    ctx.quadraticCurveTo(12, -12, 0, -18);
    ctx.quadraticCurveTo(-12, -12, -25, -5);
    ctx.fill();
    ctx.strokeStyle = shade(cloth, -0.25);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-25 + i * 3, -9 - i * 6);
      ctx.quadraticCurveTo(0, -20 - i * 5, 25 - i * 3, -13 - i * 6);
      ctx.stroke();
    }
  }
  if (look.hair === 5) {
    ctx.strokeStyle = cloth;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 1, 23, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (back) {
    if (look.hair <= 3) blob(ctx, 0, -2, 23.5, 22, hair);
    if (look.hair === 4 || look.hair === 5) blob(ctx, 0, -3, 24, 23, cloth);
    ctx.restore();
    return;
  }
  ctx.translate(turn * 7, 0);
  drawFace(ctx, face, strain, t, look.beard === 1 && look.hair !== 5);
  ctx.restore();
}

function drawFace(ctx: Ctx, face: Face, strain: number, t: number, bearded: boolean) {
  const ink = '#211512';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const line = (...pts: P[]) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
  const mouthInk = bearded ? '#fff1e4' : ink;
  const blink = face === 'calm' && t % 3.4 < 0.12;

  for (const s of [1, -1]) {
    const x = s * 9;
    if (face === 'dizzy') { line([x - 3.5, -3.5], [x + 3.5, 3.5]); line([x + 3.5, -3.5], [x - 3.5, 3.5]); }
    else if (face === 'win') { ctx.beginPath(); ctx.arc(x, 1, 4.2, Math.PI, 0); ctx.stroke(); }
    else if (face === 'strain') { line([x - s * 4, -3.5], [x + s * 0.5, 0], [x - s * 4, 3]); line([x - 5, -9 + s * 0], [x + 5, -9]); }
    else if (blink) line([x - 3.5, 0], [x + 3.5, 0]);
    else {
      const r = face === 'awake' ? 5.4 : 3.2;
      if (face === 'awake') blob(ctx, x, 0, 7, 7.5, '#fffdf6');
      blob(ctx, x, 0, r, r + 0.6, ink);
      blob(ctx, x + 1.3, -1.6, face === 'awake' ? 2 : 1.1, face === 'awake' ? 2 : 1.1, '#fff');
      ctx.strokeStyle = ink;
      line([x - 4, face === 'awake' ? -13 : -9], [x + 4, face === 'awake' ? -13 : -9]);
    }
    if (face === 'win' || face === 'awake') { ctx.globalAlpha = 0.35; blob(ctx, s * 15, 7, 4, 2.6, '#e8503a'); ctx.globalAlpha = 1; }
  }

  ctx.strokeStyle = ctx.fillStyle = mouthInk;
  if (face === 'win') {
    ctx.beginPath(); ctx.arc(0, 9, 7.5, 0, Math.PI); ctx.closePath(); ctx.fill();
    blob(ctx, 0, 14.5, 4, 2, '#e8604c');
  } else if (face === 'strain') {
    ctx.fillStyle = '#fffdf6';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-8, 9, 16, 7, 2.5); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1.1;
    line([-4, 9], [-4, 16]); line([0, 9], [0, 16]); line([4, 9], [4, 16]); line([-8, 12.5], [8, 12.5]);
    if (strain > 0.4) for (const s of [1, -1]) blob(ctx, s * 27, -14 + ((t * 40) % 16), 2, 3.4, '#a9dcff');
  } else if (face === 'dizzy') {
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) ctx.lineTo(-7 + i * 1.75, 12 + Math.sin(i * 1.6) * 2);
    ctx.stroke();
  } else { ctx.beginPath(); ctx.arc(0, 7, 5.5, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
}
