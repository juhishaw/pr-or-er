import * as sfx from '../audio/sfx';
import { pick } from '../data/captions';
import type { Drink } from '../data/drinks';
import { speak, stand, type Actor } from './actors';
import { BARISTA } from './regulars';
import type { GymWorld } from './world';

export interface Order { drink: Drink; phase: 'making' | 'ready' | 'drinking' }

/** Behind the counter: where the coffee machine and the blender are. */
const MACHINE = { coffee: 1067, juice: 1311 };
const BEHIND = 196;
const MAKE_SECONDS = 2.6;

/** One order at a time: the barista makes it, brings it over, and you drink it. */
export class Counter {
  order: Order | null = null;
  onChange: (o: Order | null) => void = () => {};
  /** The drink is in your hand. */
  onServed: (d: Drink) => void = () => {};

  constructor(private world: GymWorld) {}

  private get barista(): Actor { return this.world.actors.get(BARISTA.id)!; }
  private set(order: Order | null) { this.order = order; this.onChange(order); }
  /** The barista only walks sideways, so no route finding is needed. */
  private step(x: number, then: () => void) {
    const b = this.barista;
    const drink = b.figure.drink;
    stand(b);
    b.figure.drink = drink;
    if (drink) b.figure.sip = 0.3;
    b.path = [{ x, y: BEHIND }];
    b.arrive = then;
  }
  private atCounter(): boolean {
    const me = this.world.me;
    return !me.path.length && !me.act && me.x > 990 && me.x < 1420 && me.y > 250 && me.y < 390;
  }

  ask(drink: Drink) {
    if (this.order) return;
    const w = this.world;
    this.set({ drink, phase: 'making' });
    w.say(BARISTA.id, `Ek ${drink.name}, abhi laya!`);
    this.step(MACHINE[drink.from], () => {
      const b = this.barista;
      b.figure.back = true;
      w.view.making = drink;
      if (!w.covered) { if (drink.from === 'coffee') sfx.chaos('steam'); else sfx.blend(); }
      w.after(MAKE_SECONDS, () => {
        w.view.making = null;
        b.figure.back = false;
        b.figure.drink = drink;
        b.figure.sip = 0.3;
        this.step(this.atCounter() ? this.side() : 1205, () => {
          this.set({ drink, phase: 'ready' });
          w.say(BARISTA.id, `${drink.name} ready!`);
          this.wait(drink);
        });
      });
    });
  }
  /** Level with the customer, but not inside the machines. */
  private side = () => Math.min(1280, Math.max(1115, this.world.me.x));

  /** Walked off? The drink waits until you come back. */
  private wait(drink: Drink) {
    if (!this.atCounter()) return this.world.after(0.3, () => this.wait(drink));
    this.step(this.side(), () => {
      if (!this.atCounter()) return this.wait(drink);
      const b = this.barista;
      b.figure.drink = undefined;
      b.figure.sip = 0;
      this.drinkUp(drink);
    });
  }
  private drinkUp(drink: Drink) {
    const w = this.world;
    const f = w.me.figure;
    f.drink = drink;
    f.sip = 0.3;
    this.set({ drink, phase: 'drinking' });
    this.onServed(drink);
    speak(this.barista, pick(['Lo ji, garma garam!', 'Enjoy karo!', 'Ab 200 kilo pakka']).replace('garma garam', drink.glass ? 'thanda thanda' : 'garma garam'), w.time);
    const began = w.time;
    let gulp = -1;
    const sipping = () => {
      const t = (w.time - began) / 1000;
      // Walking off puts the cup down early, which is fine.
      if (f.drink !== drink || t > 5.4) {
        if (f.drink === drink) { f.drink = undefined; f.sip = 0; f.face = 'calm'; speak(w.me, pick(['Kadak!', 'Aaah, mazaa aa gaya', 'Ab lift hoga']), w.time); }
        return this.set(null);
      }
      // Three gulps, 1.7 seconds apart.
      const k = Math.max(0, Math.sin(((t - 0.4) / 1.7) * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5);
      f.sip = 0.3 + 0.7 * (t < 0.4 ? 0 : k);
      const n = Math.floor((t - 0.4) / 1.7);
      if (n > gulp && f.sip > 0.8) { gulp = n; if (!w.covered) sfx.sip(); }
      w.after(0.03, sipping);
    };
    sipping();
  }
}
