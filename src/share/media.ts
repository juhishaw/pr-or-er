import { BRAND } from '../brand';
import { getBar } from '../data/bars';
import type { Look } from '../data/cosmetics';
import { drawScene, type Scene } from '../scene/draw';
import { makeScene } from '../scene/stage';

const SANS = '"Hanken Grotesk Variable", sans-serif';
const loadFonts = () =>
  Promise.all([document.fonts.load('80px Gloock'), document.fonts.load(`700 40px ${SANS}`)]).catch(() => {});

export interface CardData {
  name: string;
  look: Look;
  weight: number;
  barId: string;
  /** For example "Stronger than about 74% of lifters". */
  rank: string;
  rivalry?: string;
}

/** A 1080 x 1920 story image. */
export async function scoreCard(d: CardData): Promise<Blob> {
  await loadFonts();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d')!;
  const bar = getBar(d.barId);
  const win = d.weight > 0;
  const scene = makeScene(d.look, bar, win ? d.weight : bar.start);
  scene.t = 1;
  if (win) {
    Object.assign(scene.figure, { stand: 0, pose: 1, face: 'win' });
    Object.assign(scene, { held: true, glow: 1, bend: Math.min(20, Math.max(0, (d.weight - 60) * 0.1)) });
  } else Object.assign(scene.figure, { stand: 0, fall: 1, face: 'dizzy' });

  ctx.save();
  ctx.translate(0, 330);
  drawScene(ctx, 1080, 1120, scene);
  ctx.restore();
  ctx.fillStyle = '#17131a';
  ctx.fillRect(0, 0, 1080, 331);
  ctx.fillStyle = '#141014';
  ctx.fillRect(0, 1449, 1080, 471);

  ctx.textAlign = 'center';
  const text = (value: string, y: number, font: string, colour: string) => {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.fillText(value, 540, y, 960);
  };
  text(BRAND.name, 200, '104px Gloock', '#fff3df');
  text(BRAND.tagline, 270, `600 38px ${SANS}`, '#cdbfae');
  text(win ? `${d.weight} kg` : 'Straight to ER', 1580, win ? '210px Gloock' : '130px Gloock', '#f5a524');
  text(`${d.name || 'Mystery Lifter'} at ${d.barId ? bar.name : ''}`, 1706, `700 50px ${SANS}`, '#fff3df');
  text(d.rivalry ?? d.rank, 1772, `500 38px ${SANS}`, '#cdbfae');
  text(`Beat me at ${location.host}`, 1858, `600 36px ${SANS}`, '#f5a524');
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Could not draw the card'))), 'image/png'));
}

/** Re-render recorded scenes as a looping story-shaped GIF. Yields between frames so the page stays responsive. */
export async function replayGif(frames: Scene[], caption: string, onProgress: (k: number) => void): Promise<Blob> {
  const [{ GIFEncoder, applyPalette, quantize }] = await Promise.all([import('gifenc'), loadFonts()]);
  const W = 288, H = 512, TOP = 74;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const paint = (scene: Scene) => {
    ctx.save();
    ctx.translate(0, TOP);
    drawScene(ctx, W, H - TOP - 40, scene);
    ctx.restore();
    ctx.fillStyle = '#17131a';
    ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = '#141014';
    ctx.fillRect(0, H - 41, W, 41);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3df';
    ctx.font = '25px Gloock';
    ctx.fillText(caption, W / 2, 48, W - 24);
    ctx.fillStyle = '#f5a524';
    ctx.font = `700 14px ${SANS}`;
    ctx.fillText(`${BRAND.name}  |  ${location.host}`, W / 2, H - 16, W - 20);
    return ctx.getImageData(0, 0, W, H).data;
  };
  const gif = GIFEncoder();
  // One palette for the whole clip: smaller, and no flicker between frames.
  const palette = quantize(paint(frames[Math.floor(frames.length * 0.6)]), 200);
  for (let i = 0; i < frames.length; i++) {
    gif.writeFrame(applyPalette(paint(frames[i]), palette), W, H, { palette: i ? undefined : palette, delay: 50, repeat: 0 });
    if (i % 3 === 0) { onProgress(i / frames.length); await new Promise((r) => setTimeout(r)); }
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

export type ShareResult = 'shared' | 'saved' | 'cancelled';

/**
 * Phones get the system share sheet, which lists Instagram and WhatsApp. Anything else gets a
 * download, because websites cannot post to Instagram directly.
 */
export async function shareFile(blob: Blob, name: string, text: string): Promise<ShareResult> {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return 'shared'; }
    catch (error) { if ((error as Error).name === 'AbortError') return 'cancelled'; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return 'saved';
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
