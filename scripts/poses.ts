/** Draws a contact sheet of poses and outfits, for checking art changes without playing. */
import { writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { BARS } from '../src/data/bars';
import { DEFAULT_LOOK, HAIRS, OUTFITS } from '../src/data/cosmetics';
import { drawScene, type Scene } from '../src/scene/draw';
import { makeScene } from '../src/scene/stage';
import { restingFigure } from '../src/scene/lifter';

const W = 300, H = 360;
const looks = OUTFITS.map((_, i) => ({ ...DEFAULT_LOOK, outfit: i, hair: i % HAIRS.length, colour: i, skin: i % 6, beard: i % 2 }));
const g = { figure: { ...restingFigure(), stand: 0, pose: 1 }, look: looks[2], weight: 100, name: 'Rahul' };
const shots: ((s: Scene) => void)[] = [
  () => {},
  (s) => { Object.assign(s.figure, { stand: 0, strain: 0.8, face: 'strain' }); s.held = true; s.bend = 3; },
  (s) => { Object.assign(s.figure, { stand: 0, pose: 0.5, strain: 1, face: 'strain' }); s.held = true; s.bend = 14; s.weight = 260; },
  (s) => { Object.assign(s.figure, { stand: 0, pose: 1, face: 'win' }); s.held = true; s.bend = 10; s.weight = 180; s.ghost = g; },
  (s) => { Object.assign(s.figure, { stand: 0, fall: 1, face: 'dizzy' }); s.drop = 8; s.chaos = { kind: 'cat', k: 0.3 }; },
  (s) => { Object.assign(s.figure, { sip: 1, face: 'awake' }); s.wet = true; },
  (s) => { Object.assign(s.figure, { stand: 0, pose: 1, face: 'win' }); s.held = true; s.weight = 400; s.bend = 20; s.chaos = { kind: 'dumbbell', k: 0.4 }; },
];
const out = createCanvas(W * 4, H * 2);
const to = out.getContext('2d');
shots.forEach((shot, i) => {
  const c = createCanvas(W, H);
  const s = makeScene(looks[i], BARS[i % BARS.length], 100);
  s.t = 1;
  shot(s);
  drawScene(c.getContext('2d') as unknown as CanvasRenderingContext2D, W, H, s);
  to.drawImage(c, (i % 4) * W, Math.floor(i / 4) * H);
});
writeFileSync(process.argv[2] ?? 'poses.png', out.toBuffer('image/png'));
