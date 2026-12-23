/** `npm run og` draws public/og.png with the game's own renderer. Run it after a rebrand. */
import { writeFileSync } from 'node:fs';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { getBar } from '../src/data/bars';
import { DEFAULT_LOOK } from '../src/data/cosmetics';
import { drawScene } from '../src/scene/draw';
import { makeScene } from '../src/scene/stage';

GlobalFonts.registerFromPath('node_modules/@fontsource/gloock/files/gloock-latin-400-normal.woff2', 'Gloock');
GlobalFonts.registerFromPath('node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', 'Hanken Grotesk Variable');

const canvas = createCanvas(1200, 630);
const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
const scene = makeScene({ ...DEFAULT_LOOK, beard: 1 }, getBar('focus'), 180);
Object.assign(scene.figure, { stand: 0, pose: 1, face: 'win' });
Object.assign(scene, { held: true, bend: 13, glow: 1, t: 1 });
ctx.save();
ctx.translate(330, 0);
drawScene(ctx, 870, 630, scene);
ctx.restore();
const fade = ctx.createLinearGradient(330, 0, 620, 0);
fade.addColorStop(0, '#17131a');
fade.addColorStop(1, 'rgba(23,19,26,0)');
ctx.fillStyle = '#17131a';
ctx.fillRect(0, 0, 331, 630);
ctx.fillStyle = fade;
ctx.fillRect(330, 0, 290, 630);
ctx.fillStyle = '#fff3df';
ctx.font = '150px Gloock';
ctx.fillText('PR', 64, 230);
ctx.fillText('or ER', 64, 375);
ctx.fillStyle = '#f5a524';
ctx.font = '700 34px "Hanken Grotesk Variable"';
ctx.fillText('Deadlift. Espresso. Repeat.', 68, 450);
writeFileSync('public/og.png', (canvas as unknown as { toBuffer(t: 'image/png'): Buffer }).toBuffer('image/png'));
