import { create } from 'zustand';
import * as sfx from './sfx';

/**
 * The gym's music system: original tunes, written for this game and played by the same synth as
 * every other sound. Nothing is sampled or copied from a real song.
 *
 * One bar is 16 steps. In a tune, a number is a note in semitones above the root, "-" holds the
 * note before it and "." is silence. In a beat, "x" is a hit.
 */
export interface Track {
  name: string; bpm: number; root: number; swing: number;
  voice: 'reed' | 'pluck' | 'strings';
  lead: string[]; bass: number[]; bassline: string;
  beat: { low: string; clap: string; stick: string; hat: string };
  /** Bars that open with an auto rickshaw horn, and bars that end on a "hoi!". */
  horn: number[]; hoi: number[];
}
export const TRACKS: Track[] = [
  {
    name: 'Meter Se Chalo', bpm: 122, root: 57, swing: 0, voice: 'reed',
    lead: [
      '7 . 7 8 7 . 5 4 5 - - . 4 . 1 .', '4 . 4 5 4 . 1 0 1 - - - 0 - - .',
      '7 . 7 8 10 . 8 7 8 - - . 7 . 5 .', '4 5 4 1 0 . 1 . 0 - - - . . . .',
      '12 - . 10 8 . 10 . 8 - 7 . 5 . 7 .', '8 - . 7 5 . 4 . 5 - - - . . 4 5',
      '7 . 5 . 4 . 1 . 4 . 5 . 7 . 8 .', '7 5 4 1 4 . 1 . 0 - - - . . . .',
    ],
    bass: [0, 1, 0, 0, 5, 5, 1, 0], bassline: '. . x . . . x . . . x . . . x x',
    beat: { low: 'x...x...x...x...', clap: '....x.......x...', stick: 'x..x..x...x.x...', hat: '..x...x...x...xx' },
    horn: [0, 4], hoi: [],
  },
  {
    name: 'Dhol Overload', bpm: 98, root: 62, swing: 0.32, voice: 'pluck',
    lead: [
      '0 . 4 . 7 . 4 7 9 . 7 . 4 . 2 .', '4 . 2 . 0 . 2 . 4 . . . 7 . 7 .',
      '0 . 4 . 7 . 4 7 9 . 12 . 9 . 7 .', '9 7 4 . 2 . 4 . 0 . . . 0 . 0 .',
      '12 . 12 . 9 . 7 . 9 . 9 . 7 . 4 .', '7 . 7 . 4 . 2 . 4 . . . 2 . 4 .',
      '12 . 9 12 9 . 7 . 4 . 7 . 9 . 7 .', '4 . 2 4 2 . -3 . 0 . . . . . . .',
    ],
    bass: [0, 0, 0, 7, 9, 7, 5, 0], bassline: 'x . . x . . x . x . . x . . . .',
    beat: { low: 'x..x..x.x..x..x.', clap: '....x.......x...', stick: 'x.xxx.xxx.xxx.xx', hat: '................' },
    horn: [], hoi: [3, 7],
  },
  {
    name: 'Cassette Side B', bpm: 88, root: 60, swing: 0.12, voice: 'strings',
    lead: [
      '3 - - - 7 - - - 5 - 3 - 2 - 3 -', '0 - - - - - . . -2 - 0 - 2 - 3 -',
      '8 - - - 7 - 5 - 7 - - - 3 - - -', '5 - - 3 2 - - - . . . . 7 - 8 -',
      '10 - - - 8 - 7 - 8 - - - 5 - - -', '7 - - 5 3 - - - . . 2 - 3 - 5 -',
      '3 - 2 - 0 - - - 5 - 3 - 2 - - -', '0 - - - - - - - . . . . . . . .',
    ],
    bass: [0, 8, 5, 7, 10, 3, 7, 0], bassline: 'x . . . . . x . x . . . . . x .',
    beat: { low: 'x.....x.x.......', clap: '....x.......x..x', stick: 'x.x.x.xxx.x.x.xx', hat: '..x...x...x...x.' },
    horn: [], hoi: [],
  },
];

/** Notes that start on this step, with how many steps they last. */
export function noteAt(bar: string, step: number): { note: number; steps: number } | null {
  const cells = bar.split(' ');
  if (!/^-?\d+$/.test(cells[step])) return null;
  let steps = 1;
  while (cells[step + steps] === '-') steps++;
  return { note: Number(cells[step]), steps };
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
interface Rig { ctx: BaseAudioContext; out: AudioNode; noise: AudioBuffer }

function blip(r: Rig, at: number, freq: number, length: number, gain: number, type: OscillatorType, o: { to?: number; attack?: number; cut?: number; wobble?: number; q?: number } = {}) {
  const osc = r.ctx.createOscillator();
  const amp = r.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + length);
  const attack = Math.min(o.attack ?? 0.006, length / 2);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + attack);
  if (o.attack) amp.gain.setValueAtTime(gain, at + length * 0.75);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  if (o.wobble) {
    const lfo = r.ctx.createOscillator();
    const depth = r.ctx.createGain();
    lfo.frequency.value = 5.6;
    depth.gain.value = freq * o.wobble;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(at);
    lfo.stop(at + length);
  }
  if (o.cut) {
    const f = r.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.cut;
    f.Q.value = o.q ?? 1;
    osc.connect(f).connect(amp);
  } else osc.connect(amp);
  amp.connect(r.out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}
function rattle(r: Rig, at: number, length: number, gain: number, freq: number, type: BiquadFilterType) {
  const src = r.ctx.createBufferSource();
  const f = r.ctx.createBiquadFilter();
  const amp = r.ctx.createGain();
  src.buffer = r.noise;
  f.type = type;
  f.frequency.value = freq;
  amp.gain.setValueAtTime(gain, at);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(f).connect(amp).connect(r.out);
  src.start(at, (at * 7.3) % 0.5, length + 0.02);
}

/** Everything that sounds on one step. */
export function playStep(r: Rig, t: Track, n: number, at: number) {
  const step = n % 16;
  const bar = Math.floor(n / 16) % t.lead.length;
  const len = 15 / t.bpm;
  const { low, clap, stick, hat } = t.beat;
  if (low[step] === 'x') blip(r, at, 150, 0.26, step ? 0.6 : 0.8, 'sine', { to: 44 });
  if (clap[step] === 'x') { rattle(r, at, 0.14, 0.34, 1700, 'bandpass'); rattle(r, at + 0.018, 0.1, 0.2, 2300, 'bandpass'); }
  if (stick[step] === 'x') blip(r, at, step % 4 ? 410 : 520, 0.07, step % 4 ? 0.1 : 0.16, 'triangle', { to: 330 });
  if (hat[step] === 'x') rattle(r, at, 0.045, 0.12, 7500, 'highpass');

  if (t.bassline.split(' ')[step] === 'x') blip(r, at, hz(t.root - 24 + t.bass[bar]), len * 1.7, 0.34, 'sawtooth', { cut: 520, q: 5 });
  const lead = noteAt(t.lead[bar], step);
  if (lead) {
    const f = hz(t.root + 12 + lead.note);
    const long = len * lead.steps * 0.95;
    if (t.voice === 'reed') { blip(r, at, f, long, 0.12, 'sawtooth', { attack: 0.02, cut: 2600, q: 3, wobble: 0.008 }); blip(r, at, f * 1.006, long, 0.07, 'square', { attack: 0.02, cut: 1900 }); }
    if (t.voice === 'pluck') { blip(r, at, f, 0.24, 0.2, 'sawtooth', { cut: 3600, q: 4 }); blip(r, at, f * 2, 0.1, 0.07, 'square'); }
    if (t.voice === 'strings') for (const d of [0.996, 1.004]) blip(r, at, f * d, long, 0.09, 'sawtooth', { attack: 0.05, cut: 1700, wobble: 0.006 });
  }
  // A soft drone under the slow tune, like a harmonium.
  if (t.voice === 'strings' && !step) for (const d of [0, 7]) blip(r, at, hz(t.root - 12 + t.bass[bar] + d), len * 15.5, 0.045, 'triangle', { attack: 0.2 });
  if (t.horn.includes(bar) && [0, 2, 3].includes(step)) for (const f of [392, 494]) blip(r, at, f, len * 0.8, 0.07, 'square', { cut: 2200, attack: 0.01 });
  if (t.hoi.includes(bar) && step === 12) for (const f of [210, 262, 318]) blip(r, at, f, 0.28, 0.09, 'sawtooth', { to: f * 1.35, cut: 1100, q: 4, attack: 0.02 });
}
/** When each step falls. Swing pushes every second one late. */
export const stepTime = (t: Track, n: number) => (n + (n % 2 ? t.swing : 0)) * (15 / t.bpm);

// --- Playing it live -------------------------------------------------------------------------

const VOLUME = 0.6;
export const useMusic = create<{ track: number | null }>(() => ({ track: null }));
let bus: GainNode | null = null;
let timer = 0;
let start = 0;
let next = 0;
let quiet = false;

function level(value: number, soon = 0.08) {
  const live = sfx.output();
  if (live && bus) bus.gain.setTargetAtTime(value, live.ctx.currentTime, soon);
}
function stop() {
  clearInterval(timer);
  timer = 0;
  if (!bus) return;
  // Notes already lined up belong to the old bus, so they fade out with it.
  level(0, 0.03);
  const old = bus;
  setTimeout(() => old.disconnect(), 300);
  bus = null;
}
function begin() {
  stop();
  const { track } = useMusic.getState();
  const live = sfx.output();
  if (track === null || !live || document.hidden) return;
  const t = TRACKS[track];
  bus = live.ctx.createGain();
  bus.gain.value = quiet ? 0 : VOLUME;
  const squash = live.ctx.createDynamicsCompressor();
  bus.connect(squash).connect(live.out);
  const rig = { ctx: live.ctx, out: bus, noise: live.noise };
  start = live.ctx.currentTime + 0.08;
  next = 0;
  const fill = () => {
    // After a stall, carry on from now instead of playing everything that was missed at once.
    if (start + stepTime(t, next) < live.ctx.currentTime - 0.1) start = live.ctx.currentTime - stepTime(t, next) + 0.05;
    while (start + stepTime(t, next) < live.ctx.currentTime + 0.25) { playStep(rig, t, next, start + stepTime(t, next)); next++; }
  };
  fill();
  timer = window.setInterval(fill, 70);
}
/** One button: first song, second song, third song, off. Call it from a tap or key press. */
export function nextTrack(): Track | null {
  sfx.unlock();
  const { track } = useMusic.getState();
  const to = track === null ? 0 : track + 1 < TRACKS.length ? track + 1 : null;
  useMusic.setState({ track: to });
  begin();
  return to === null ? null : TRACKS[to];
}
/** The power is out. */
export function hush(on: boolean) { quiet = on; level(on ? 0 : VOLUME, on ? 0.12 : 0.05); }
/** Step back while you lift, so you can hear the meter. */
export function duck(on: boolean) { if (!quiet) level(on ? VOLUME * 0.25 : VOLUME); }
/** How many beats have passed, or null in silence. People move to this. */
export function beat(): number | null {
  const live = sfx.output();
  const { track } = useMusic.getState();
  if (!timer || quiet || track === null || !live || sfx.isMuted()) return null;
  return Math.max(0, ((live.ctx.currentTime - start) * TRACKS[track].bpm) / 60);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else begin(); });
