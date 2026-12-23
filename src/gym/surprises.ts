import * as music from '../audio/music';
import * as sfx from '../audio/sfx';
import { pick } from '../data/captions';
import { speak, type Actor } from './actors';
import { ENTRANCE, PLATFORMS } from './layout';
import { findPath } from './path';
import { RECEPTION } from './regulars';
import type { GymWorld } from './world';

export type SurpriseKind = 'power' | 'cat' | 'mom' | 'fees';
const KINDS: SurpriseKind[] = ['cat', 'power', 'mom', 'fees'];

/** Small things that happen by themselves. One at a time, and never while you are busy. */
export class Surprises {
  /** One line about what is going on, for the top of the screen and for screen readers. */
  onNews: (text: string) => void = () => {};
  private queue: SurpriseKind[] = [];
  private running = false;

  constructor(private world: GymWorld, private free: () => boolean) { this.plan(25 + Math.random() * 20); }

  private plan(seconds: number) {
    this.world.after(seconds, () => {
      if (this.running || this.world.covered || !this.free()) return this.plan(6);
      if (!this.queue.length) this.queue = [...KINDS].sort(() => Math.random() - 0.5);
      this.run(this.queue.pop()!);
      this.plan(55 + Math.random() * 50);
    });
  }
  run(kind: SurpriseKind) { this.running = true; this[kind](); }
  private end(seconds: number) { this.world.after(seconds, () => { this.running = false; }); }

  /** Regulars who are free to talk, closest to you first. */
  private around(): Actor[] {
    const { world: w } = this;
    const far = (a: Actor) => Math.hypot(a.x - w.me.x, a.y - w.me.y);
    return [...w.actors.values()].filter((a) => a.id.startsWith('bot') && !w.busy.has(a.id) && !a.act && a.id !== RECEPTION.id).sort((a, b) => far(a) - far(b));
  }
  private chorus(lines: string[], from = 0, count = 3) {
    this.around().slice(0, count).forEach((a, i) => this.world.after(from + i * 0.5, () => speak(a, lines[i % lines.length], this.world.time)));
  }

  private power() {
    const w = this.world;
    w.blackout = true;
    music.hush(true);
    if (!w.covered) sfx.powerDown();
    this.onNews('Power cut!');
    this.chorus(['Arre yaar!', 'Light gayi!', 'Mera set chal raha tha!'], 0.5);
    w.after(5.5, () => {
      w.blackout = false;
      music.hush(false);
      if (!w.covered) sfx.powerUp();
      this.onNews('The lights are back.');
      this.chorus(['Aa gayi!', 'Woohoo!', 'Set phir se count karo'], 0.4);
    });
    this.end(9);
  }

  private mom() {
    const w = this.world;
    const a = this.around()[0];
    if (!a) return this.end(0);
    if (!w.covered) sfx.ring();
    const [mom, answer] = pick([
      ['Beta, khaana khaya?', 'Haan Mummy, protein khaya'],
      ['Sharma ji ka beta 200 uthata hai', 'Mummy, speaker pe ho!'],
      ['Gym mein AC toh hai na?', 'Mummy, sab sun rahe hain'],
      ['Itna wajan? Ghar ka cylinder toh uthata nahi', 'Mummy, please!'],
    ]);
    this.onNews(`${a.name}'s mom is on speaker.`);
    w.after(1.2, () => speak(a, `📱 ${mom}`, w.time, 3400));
    w.after(4.8, () => speak(a, answer, w.time, 3000));
    w.after(6, () => this.around().filter((x) => x !== a).slice(0, 2).forEach((x, i) => speak(x, ['Namaste Aunty!', 'Aunty sahi bol rahi hain'][i], w.time)));
    this.end(10);
  }

  private fees() {
    const w = this.world;
    if (!w.covered) sfx.chime();
    this.onNews('Shalu ji on the mic: "Fees due hai. Naam lun kya?"');
    w.say(RECEPTION.id, 'Fees due hai. Naam lun kya?', 5000);
    this.chorus(['Kal pakka, Shalu ji', 'Main toh bas dekhne aaya tha', 'UPI down hai aaj'], 1.4);
    this.end(8);
  }

  /** The gym cat naps on the seasonal platform, unless you are using it. */
  private cat() {
    const w = this.world;
    const bed = { x: PLATFORMS.season.x + 72, y: PLATFORMS.season.y + 22 };
    const close = () => Math.hypot(w.me.x - PLATFORMS.season.x, w.me.y - PLATFORMS.season.y) < 125;
    if (close()) { this.running = false; return; }
    const cat = { ...ENTRANCE, path: findPath(ENTRANCE, bed), left: false, asleep: false };
    w.view.cat = cat;
    if (!w.covered) sfx.chaos('cat');
    this.onNews('The gym cat is here.');
    const leave = () => {
      cat.asleep = false;
      cat.path = findPath(cat, ENTRANCE);
      const gone = () => { if (cat.path.length) return w.after(0.3, gone); w.view.cat = null; this.running = false; };
      gone();
    };
    const wait = () => {
      if (cat.path.length) return w.after(0.3, wait);
      cat.asleep = true;
      const woke = w.time + 16_000;
      const nap = () => { if (close() || w.time > woke) leave(); else w.after(0.5, nap); };
      nap();
      const fan = this.around()[0];
      if (fan) speak(fan, 'Billi ne platform book kar liya', w.time);
    };
    wait();
  }
}
/** Someone petted the cat. */
export function pet(world: GymWorld) {
  const { cat } = world.view;
  if (!cat) return;
  sfx.chaos('cat');
  speak(world.me, 'Kitni pyaari!', world.time);
  world.pop('chalk', { x: cat.x, y: cat.y + 30 });
}
