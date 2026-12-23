import type { ChaosKind } from '../game/lift';

/** Every sound is synthesised, so there are no audio files to load. */
let ctx: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;
let muted = false;

export function setMuted(value: boolean) {
  muted = value;
  if (ctx) master.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.02);
}

export const isMuted = () => muted;
/** Where music joins in, once sound is allowed. */
export const output = () => (ctx ? { ctx, out: master, noise } : null);

/** Browsers only allow sound after a tap or key press, so call this from input handlers. */
export function unlock() {
  if (typeof AudioContext === 'undefined') return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

function tone(freq: number, length: number, gain: number, type: OscillatorType = 'sine', delay = 0, slideTo?: number) {
  if (!ctx || muted) return;
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + length);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(amp).connect(master);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

function hiss(length: number, gain: number, freq: number, type: BiquadFilterType = 'bandpass', delay = 0, attack = 0.01) {
  if (!ctx || muted) return;
  const at = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  src.buffer = noise;
  src.loop = true;
  filter.type = type;
  filter.frequency.value = freq;
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(amp).connect(master);
  src.start(at);
  src.stop(at + length + 0.02);
}

export function clank(weight: number, gain = 1) {
  const low = 190 - Math.min(110, weight * 0.35);
  [1, 2.76, 5.4, 8.9].forEach((m, i) => tone(low * 3 * m, 0.5 - i * 0.09, (0.16 * gain) / (i + 1), 'triangle'));
  tone(low * 0.6, 0.22, 0.7 * gain, 'sine', 0, 36);
}
export const poof = () => hiss(0.4, 0.25, 900, 'lowpass');
export const whoosh = () => hiss(0.35, 0.12, 600, 'bandpass', 0, 0.15);

/** "Oooh": a few detuned voices through a vowel-like slide. */
export function crowd(gain = 1) {
  [196, 233, 262, 311].forEach((f, i) => tone(f, 0.9, 0.05 * gain, 'sawtooth', i * 0.03, f * 1.22));
  hiss(0.9, 0.05 * gain, 700, 'bandpass', 0, 0.3);
}
export function success(perfect: boolean) {
  (perfect ? [659, 831, 988, 1319] : [659, 988]).forEach((f, i) => tone(f, 0.35, 0.22, 'triangle', i * 0.075));
  if (perfect) crowd();
}
export function crash(weight: number) {
  setTimeout(() => { clank(weight, 1.3); poof(); }, 170);
  setTimeout(() => clank(weight, 0.5), 480);
  tone(420, 0.7, 0.12, 'sawtooth', 0.25, 90);
}
export function sip() {
  hiss(0.45, 0.12, 2600, 'bandpass', 0.2, 0.3);
  tone(880, 0.25, 0.14, 'triangle', 0.75);
  tone(1175, 0.3, 0.14, 'triangle', 0.84);
}
/** The juice blender. */
export function blend() {
  tone(150, 2.3, 0.1, 'sawtooth', 0.1, 230);
  hiss(1, 0.1, 1800, 'bandpass');
}
export function chaos(kind: ChaosKind) {
  if (kind === 'cat') { tone(620, 0.22, 0.16, 'sawtooth', 0, 900); tone(900, 0.3, 0.16, 'sawtooth', 0.2, 480); }
  if (kind === 'steam') hiss(1, 0.25, 5200, 'highpass', 0, 0.08);
  if (kind === 'dumbbell') setTimeout(() => clank(60, 0.8), 380);
}
export const tap = () => tone(520, 0.06, 0.1, 'triangle');
/** The lights go out, and come back. */
export const powerDown = () => { tone(240, 0.9, 0.2, 'sawtooth', 0, 34); hiss(0.25, 0.12, 900, 'lowpass'); };
export const powerUp = () => { tone(60, 0.5, 0.16, 'sawtooth', 0, 240); tone(988, 0.12, 0.08, 'triangle', 0.4); };
export const ring = () => [0, 0.5].forEach((d) => [0, 0.09, 0.18, 0.27].forEach((e, i) => tone(i % 2 ? 1319 : 1047, 0.08, 0.09, 'square', d + e)));
export const chime = () => [784, 659, 523].forEach((f, i) => tone(f, 0.4, 0.12, 'sine', i * 0.18));
export const coins = () => [988, 1319].forEach((f, i) => tone(f, 0.18, 0.12, 'square', i * 0.07));

/** A hum that rises with the meter, plus a tick on entering the sweet spot: play by ear. */
let hum: { osc: OscillatorNode; amp: GainNode } | null = null;
export function humStart() {
  humStop();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 110;
  amp.gain.value = 0.09;
  osc.connect(amp).connect(master);
  osc.start();
  hum = { osc, amp };
}
export function humSet(power: number) {
  if (hum && ctx) hum.osc.frequency.setTargetAtTime(110 + power * 330, ctx.currentTime, 0.01);
}
export function humStop() {
  if (!hum || !ctx) return;
  hum.amp.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  hum.osc.stop(ctx.currentTime + 0.15);
  hum = null;
}
export const zoneTick = () => tone(1568, 0.07, 0.2, 'square');
