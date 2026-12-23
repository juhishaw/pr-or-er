/** `npx tsx scripts/gym.ts out.png` draws the whole floor plan, for checking layout changes. */
import type { DayPart } from '../src/game/clock';
import { writeFileSync } from 'node:fs';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { makeActor, sit } from '../src/gym/actors';
import { drawGym } from '../src/gym/draw';
import { ENTRANCE, HANGOUTS, WORLD } from '../src/gym/layout';
import { BARISTA, RECEPTION, STAGE_REGULARS, WANDERERS } from '../src/gym/regulars';
import { DEFAULT_LOOK } from '../src/data/cosmetics';

GlobalFonts.registerFromPath('node_modules/@fontsource/gloock/files/gloock-latin-400-normal.woff2', 'Gloock');
GlobalFonts.registerFromPath('node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', 'Hanken Grotesk Variable');
(globalThis as any).window = { devicePixelRatio: 1 };
const actors = [makeActor('me', 'You', DEFAULT_LOOK, ENTRANCE), makeActor(BARISTA.id, BARISTA.name, BARISTA.look, { x: 1180, y: 196 }), makeActor(RECEPTION.id, RECEPTION.name, RECEPTION.look, { x: 740, y: 890 })];
[...STAGE_REGULARS, ...WANDERERS].forEach((r, i) => { const h = HANGOUTS[[0, 3, 10, 13, 15][i]]; const a = makeActor(r.id, r.name, r.look, h); if (h.sit) sit(a, h); actors.push(a); });
const lifter = makeActor('l', 'Lifter', DEFAULT_LOOK, { x: 460, y: 336 });
lifter.lifting = { platform: 'stage', weight: 140, bend: 7 };
lifter.act = { kind: 'lift', at: 0, ok: true };
Object.assign(lifter.figure, { walk: 0, stand: 0, pose: 1, face: 'win' });
lifter.bubble = { text: 'Kya uthaya hai!', until: 1 };
const ice = makeActor('i', 'Ice', { ...DEFAULT_LOOK, hair: 3 }, { x: 1085, y: 850 });
ice.sunk = 40;
actors.push(lifter, ice);
const canvas = createCanvas(WORLD.w, WORLD.h);
drawGym(canvas.getContext('2d') as unknown as CanvasRenderingContext2D, WORLD.w, WORLD.h, {
  part: (process.env.PART as DayPart) ?? 'day', lights: Boolean(process.env.LIGHTS), rain: Boolean(process.env.RAIN), dark: Number(process.env.DARK ?? 0), beat: null, cat: { x: 827, y: 642, path: [], left: false, asleep: true },
  t: 1, actors, me: 'me', camera: { x: WORLD.w / 2, y: WORLD.h / 2, zoom: 1 }, near: null, weights: { heavy: 190, stage: 100, speed: 120 }, flags: ['focus'],
  names: { focus: 'Focus Corner', stage: 'Crowd Stage', speed: 'Speed Platform', heavy: 'Heavy Corner', season: 'Resolution Platform' }, accents: {},
  board: { now: 'Bunty, 80 kg', next: 'Next: Pinky' }, now: 0, pops: [], moods: { botbunty: -3, botpinky: 2 }, making: null, calm: true, target: null,
});
writeFileSync(process.argv[2] ?? 'gym.png', canvas.toBuffer('image/png'));
