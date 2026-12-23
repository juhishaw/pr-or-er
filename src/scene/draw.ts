import { platesFor } from '../game/run';
import type { ChaosKind } from '../game/lift';
import type { Look } from '../data/cosmetics';
import { drawLifter, handHeight, star, type Figure } from './lifter';

/**
 * The whole picture as a pure function of a Scene. The live game, the replay GIF, the share card
 * and the preview image all call drawScene, so they always match.
 */
export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; colour: string; kind: 'dust' | 'star' | 'steam' | 'heart';
}

export interface Scene {
  t: number;
  figure: Figure;
  look: Look;
  weight: number;
  /** Bar height above the floor while nobody holds it. Plates bounce with this. */
  drop: number;
  /** True while the bar is in the lifter's hands. */
  held: boolean;
  tilt: number;
  bend: number;
  ghost: { figure: Figure; look: Look; weight: number; name: string } | null;
  /** People standing behind the platform. */
  crowd: Look[];
  particles: Particle[];
  shake: number;
  zoom: number;
  glow: number;
  chaos: { kind: ChaosKind; k: number } | null;
  barName: string;
  accent: string;
  wet: boolean;
}

type Ctx = CanvasRenderingContext2D;
const FLOOR = 0.86;

export function drawScene(ctx: Ctx, W: number, H: number, s: Scene) {
  const unit = Math.min(W / 312, H / 335) * s.zoom;
  const floor = H * FLOOR;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (s.shake > 0.01) ctx.translate(Math.sin(s.t * 91) * s.shake * unit, Math.cos(s.t * 77) * s.shake * unit);
  drawRoom(ctx, W, H, floor, unit, s);

  ctx.translate(W / 2, floor);
  ctx.scale(unit, unit);
  drawCrowd(ctx, s, W / unit);
  if (s.ghost) drawGhost(ctx, s.ghost, s.t, W / unit);
  if (s.chaos?.kind === 'steam') drawHiss(ctx, s.chaos.k, W / unit);

  blobShadow(ctx, 0, 4, 60);
  drawLifter(ctx, s.figure, s.look, s.t, () => drawBarbell(ctx, s));
  if (s.chaos?.kind === 'cat') drawCat(ctx, s.chaos.k, s.t, W / unit);
  if (s.chaos?.kind === 'dumbbell') drawDumbbell(ctx, s.chaos.k);
  drawParticles(ctx, s.particles);
  ctx.restore();
}

function blobShadow(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRoom(ctx: Ctx, W: number, H: number, floor: number, u: number, s: Scene) {
  // Back wall
  const wall = ctx.createLinearGradient(0, 0, 0, floor);
  wall.addColorStop(0, '#17131a');
  wall.addColorStop(1, '#2a2028');
  ctx.fillStyle = wall;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // Brick hints, denser near the light
  ctx.fillStyle = 'rgba(255,214,170,.035)';
  const bw = 34 * u, bh = 13 * u;
  for (let row = 0, y = floor - bh; y > -bh; y -= bh + 3 * u, row++)
    for (let i = -1, x = (row % 2) * -bw * 0.5 - bw * 0.2; x < W; x += bw + 3 * u, i++)
      if ((row * 7 + i * 13) % 5 < 2) ctx.fillRect(x, y, bw, bh);

  ctx.save();
  ctx.translate(W / 2, floor);
  ctx.scale(u, u);
  drawCounter(ctx, W / u, s);
  ctx.restore();

  // Pendant lamp and its cone of light
  const lampY = Math.max(16 * u, floor - 262 * u);
  const cone = ctx.createRadialGradient(W / 2, lampY, 0, W / 2, lampY, floor - lampY + 40 * u);
  cone.addColorStop(0, `rgba(255,196,110,${0.34 + s.glow * 0.3})`);
  cone.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 13 * u, lampY);
  ctx.lineTo(W / 2 + 13 * u, lampY);
  ctx.lineTo(W / 2 + 150 * u, floor);
  ctx.lineTo(W / 2 - 150 * u, floor);
  ctx.fill();
  ctx.fillStyle = '#0d0a0c';
  ctx.fillRect(W / 2 - u, -20, 2 * u, lampY + 12 * u);
  ctx.beginPath();
  ctx.moveTo(W / 2 - 5 * u, lampY - 10 * u);
  ctx.lineTo(W / 2 + 5 * u, lampY - 10 * u);
  ctx.lineTo(W / 2 + 17 * u, lampY + 2 * u);
  ctx.lineTo(W / 2 - 17 * u, lampY + 2 * u);
  ctx.fill();
  ctx.fillStyle = '#ffe2ae';
  ctx.fillRect(W / 2 - 13 * u, lampY + u, 26 * u, 2.5 * u);

  // Floor and lifting platform
  ctx.fillStyle = '#141014';
  ctx.fillRect(-20, floor, W + 40, H - floor + 40);
  const half = Math.min(W * 0.6, 170 * u);
  const wood = ctx.createLinearGradient(0, floor, 0, floor + 26 * u);
  wood.addColorStop(0, '#a5713f');
  wood.addColorStop(1, '#5b3a20');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(W / 2 - half, floor);
  ctx.lineTo(W / 2 + half, floor);
  ctx.lineTo(W / 2 + half * 1.08, floor + 24 * u);
  ctx.lineTo(W / 2 - half * 1.08, floor + 24 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,22,10,.4)';
  ctx.lineWidth = u;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + (i * half) / 5, floor);
    ctx.lineTo(W / 2 + (i * half * 1.08) / 5, floor + 24 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#2f1d11';
  ctx.fillRect(W / 2 - half * 1.08, floor + 24 * u, half * 2.16, 5 * u);
  if (s.wet) {
    ctx.fillStyle = 'rgba(150,210,255,.28)';
    for (const [x, r] of [[-90, 34], [40, 46], [118, 22]]) {
      ctx.beginPath();
      ctx.ellipse(W / 2 + x * u, floor + 14 * u, r * u, 4 * u, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(170,215,255,.25)';
    for (let i = 0; i < 26; i++) {
      const x = ((i * 97.3) % 100) / 100 * W;
      const y = ((s.t * 1.4 + i * 0.137) % 1) * floor;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2 * u, y + 11 * u); ctx.stroke();
    }
  }
}

/** Espresso counter on the left, name board on the right. */
function drawCounter(ctx: Ctx, w: number, s: Scene) {
  const left = Math.max(-w / 2 + 4, -210);
  ctx.fillStyle = '#1b151a';
  ctx.fillRect(left - 200, -58, 262, 58);
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(left - 200, -62, 266, 5);
  // Machine
  ctx.fillStyle = '#5c5560';
  ctx.beginPath(); ctx.roundRect(left + 4, -104, 48, 42, 4); ctx.fill();
  ctx.fillStyle = '#2a242c';
  ctx.fillRect(left + 9, -88, 38, 26);
  ctx.fillStyle = '#8d8590';
  ctx.fillRect(left + 4, -92, 48, 5);
  ctx.fillRect(left + 24, -88, 8, 6);
  ctx.fillStyle = '#efe4d2';
  ctx.fillRect(left + 24, -70, 8, 6);
  ctx.fillStyle = Math.sin(s.t * 3) > -0.6 ? '#f5a524' : '#7a4c10';
  ctx.beginPath(); ctx.arc(left + 12, -98, 2, 0, 7); ctx.fill();
  for (let i = 0; i < 4; i++) { ctx.fillStyle = '#d9ccb8'; ctx.fillRect(left + 6 + i * 11, -111, 8, 6); }

  // Board
  const right = Math.min(w / 2 - 8, 214);
  ctx.save();
  ctx.translate(right - 46, -162);
  ctx.strokeStyle = '#0d0a0c';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-30, -14); ctx.lineTo(-30, -500); ctx.moveTo(30, -14); ctx.lineTo(30, -500); ctx.stroke();
  ctx.fillStyle = '#1f2a25';
  ctx.strokeStyle = '#6b4526';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-46, -15, 92, 32, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = s.accent;
  ctx.font = '400 13px Gloock, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.barName, 0, 1.5, 84);
  ctx.restore();

  // Kettlebells on the floor
  ctx.fillStyle = '#0f0c10';
  for (const [x, r] of [[right - 22, 11], [right - 48, 8]]) {
    ctx.beginPath(); ctx.arc(x, -r, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#0f0c10'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x, -r * 2, r * 0.6, Math.PI, 0); ctx.stroke();
  }
}

/** A quadratic curve: the middle follows the hands and the loaded ends lag behind. */
export function drawBarbell(ctx: Ctx, s: Pick<Scene, 'figure' | 'weight' | 'drop' | 'held' | 'tilt' | 'bend'>) {
  const mid = s.held ? handHeight(s.figure.pose) : -24 - s.drop;
  const plates = platesFor(s.weight);
  const width = plates.reduce((n, p) => n + p.w + 0.6, 0);
  // Very heavy bars squeeze the plates together instead of running off the screen.
  const squash = Math.min(1, 74 / Math.max(1, width));
  const sag = (x: number) => s.bend * (x / 140) ** 2;
  ctx.save();
  ctx.translate(0, mid);
  ctx.rotate(s.tilt);
  const rod = (half: number, thick: number, colour: string) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = thick;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    for (let x = -half; x <= half; x += 7) ctx.lineTo(x, sag(x));
    ctx.stroke();
  };
  rod(147, 5, '#8b8792');
  rod(140, 1.4, '#e4e0e8');
  for (const side of [1, -1]) {
    let x = 62;
    const at = (w: number, r: number, colour: string) => {
      ctx.save();
      ctx.translate(side * (x + w / 2), sag(x + w / 2));
      ctx.rotate(side * Math.atan((2 * s.bend * x) / 140 ** 2));
      ctx.fillStyle = colour;
      ctx.beginPath(); ctx.roundRect(-w / 2, -r, w, r * 2, 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.fillRect(-w / 2 + 1, -r + 3, 1.5, r * 2 - 6);
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(w / 2 - 1.5, -r + 2, 1.5, r * 2 - 4);
      ctx.restore();
    };
    at(3, 7, '#b6b1bd');
    x += 3.4;
    for (const p of plates) { at(p.w * squash, p.r, p.colour); x += (p.w + 0.6) * squash; }
    at(4, 6, '#d9d5df');
  }
  ctx.restore();
}

function drawCrowd(ctx: Ctx, s: Scene, w: number) {
  const wide = w > 520;
  const spots = wide ? [-215, -165, 165, 215, -265, 265] : [-128, 128, -88, 88];
  const fell = s.figure.fall > 0.4;
  s.crowd.forEach((look, i) => {
    const x = spots[i];
    // The ghost needs the left side on a phone.
    if (x === undefined || (s.ghost && x < 0 && (!wide || x > -240))) return;
    const hop = s.glow > 0.3 ? Math.abs(Math.sin(s.t * 9 + i)) * 9 : 0;
    ctx.save();
    ctx.translate(x, -6 - hop);
    ctx.scale(0.6, 0.6);
    drawLifter(ctx, { stand: 1, pose: 0, fall: 0, sip: 0, strain: 0, face: fell ? 'awake' : s.glow > 0.3 ? 'win' : 'calm', walk: i % 2, step: 0, turn: x < 0 ? 0.6 : -0.6 }, look, s.t + i);
    ctx.restore();
  });
}

function drawGhost(ctx: Ctx, g: NonNullable<Scene['ghost']>, t: number, w: number) {
  ctx.save();
  // Beside you when there is room, over your shoulder on a phone.
  const wide = w > 520;
  ctx.translate(wide ? -205 : -Math.min(86, w / 2 - 62), wide ? 0 : -72);
  const k = wide ? 0.85 : 0.5;
  ctx.scale(k, k);
  ctx.globalAlpha = 0.5;
  // Outfits reset alpha for small details, so tint the ghost by drawing it faintly over the wall.
  drawLifter(ctx, g.figure, g.look, t + 1.3, () =>
    drawBarbell(ctx, { figure: g.figure, weight: g.weight, drop: 0, held: g.figure.stand < 0.5 && g.figure.fall < 0.1, tilt: 0, bend: g.figure.pose * 4 }));
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#d8ecff';
  ctx.font = '700 17px "Hanken Grotesk Variable", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(g.name, 0, -192, 170);
  ctx.restore();
}

function drawCat(ctx: Ctx, k: number, t: number, w: number) {
  const reach = Math.min(w / 2 + 40, 240);
  const x = -reach + k * reach * 2;
  const step = Math.sin(t * 16) * 5;
  ctx.save();
  ctx.translate(x, 14);
  ctx.strokeStyle = ctx.fillStyle = '#e08a3c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.5;
  for (const [lx, d] of [[-13, step], [-8, -step], [10, step], [15, -step]]) {
    ctx.beginPath(); ctx.moveTo(lx, -10); ctx.lineTo(lx + d, 0); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-17, -16); ctx.quadraticCurveTo(-32, -20, -29 + step * 0.4, -37); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -15, 20, 9, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(21, -24, 9.5, 0, 7); ctx.fill();
  for (const e of [15, 25]) { ctx.beginPath(); ctx.moveTo(e - 3, -30); ctx.lineTo(e + 1, -40); ctx.lineTo(e + 5, -30); ctx.fill(); }
  ctx.fillStyle = '#22140c';
  ctx.beginPath(); ctx.arc(24, -25, 1.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff1dd';
  ctx.beginPath(); ctx.arc(28, -21, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

function drawHiss(ctx: Ctx, k: number, w: number) {
  const left = Math.max(-w / 2 + 4, -210) + 30;
  for (let i = 0; i < 9; i++) {
    const p = (k * 1.6 + i / 9) % 1;
    ctx.globalAlpha = (1 - p) * 0.5 * Math.sin(Math.min(1, k * 1.2) * Math.PI);
    ctx.fillStyle = '#f2ece4';
    ctx.beginPath();
    ctx.arc(left + p * 110 + Math.sin(i * 5) * 8, -84 - p * 40 + Math.cos(i * 3) * 12, 8 + p * 20, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDumbbell(ctx: Ctx, k: number) {
  const y = k < 0.3 ? -190 * (1 - (k / 0.3) ** 2) : -Math.abs(Math.sin((k - 0.3) * 9)) * 26 * (1 - k);
  ctx.save();
  ctx.translate(98 + k * 26, y + 6);
  ctx.rotate(k * 5);
  ctx.fillStyle = '#6f6a78';
  ctx.fillRect(-10, -2.5, 20, 5);
  ctx.fillStyle = '#37323d';
  for (const x of [-16, 9]) { ctx.beginPath(); ctx.roundRect(x, -9, 8, 18, 2); ctx.fill(); }
  ctx.restore();
}

function drawParticles(ctx: Ctx, list: Particle[]) {
  for (const p of list) {
    const k = p.life / p.max;
    ctx.globalAlpha = Math.min(1, k * 1.4) * (p.kind === 'star' || p.kind === 'heart' ? 1 : 0.6);
    if (p.kind === 'star') star(ctx, p.x, p.y, p.size, p.colour);
    else if (p.kind === 'heart') {
      ctx.fillStyle = p.colour;
      const z = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + z);
      ctx.bezierCurveTo(p.x - z * 2, p.y - z * 0.4, p.x - z * 0.7, p.y - z * 1.5, p.x, p.y - z * 0.4);
      ctx.bezierCurveTo(p.x + z * 0.7, p.y - z * 1.5, p.x + z * 2, p.y - z * 0.4, p.x, p.y + z);
      ctx.fill();
    } else {
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - k * 0.8), 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
