import { LIFT_SECONDS, stand, walkTo } from './actors';
import { PLATFORMS, liftSpot, type Point } from './layout';
import type { GymWorld } from './world';

/** One against one: same weight, taking turns, until only one of you can lift it. */
export interface DuelState {
  id: string;
  name: string;
  weight: number;
  phase: 'theirs' | 'called' | 'ready' | 'lifting' | 'over';
  /** How their lift went this round. */
  theirs: boolean | null;
  won: boolean | null;
  note: string;
}
const PLATFORM = 'season';
const SIDE: Record<'me' | 'them', Point> = { me: { x: 655, y: 695 }, them: { x: 855, y: 695 } };
const WAIT_SECONDS = 40;

/** Chance of a lift, given the most they usually manage. Friends lift exactly what they really lifted. */
export const lifts = (weight: number, strength: number, friend: boolean, roll: number): boolean =>
  friend ? weight <= strength : roll < (weight <= strength - 20 ? 0.95 : weight <= strength ? 0.8 : weight <= strength + 20 ? 0.35 : 0.12);

export class Duel {
  state: DuelState | null = null;
  onChange: (s: DuelState | null) => void = () => {};
  onOver: (id: string, won: boolean) => void = () => {};
  private strength = 100;
  private friend = false;
  /** Goes up whenever the plan changes, so old timers do nothing. */
  private turn = 0;

  constructor(private world: GymWorld) {}
  private set(change: Partial<DuelState>) { this.state = { ...this.state!, ...change }; this.onChange(this.state); }

  start(id: string, strength: number, friend: boolean) {
    const w = this.world;
    const them = w.actors.get(id);
    if (!them || this.state) return;
    w.busy.add(id);
    this.strength = strength;
    this.friend = friend;
    this.state = { id, name: them.name, weight: Math.max(60, strength - 40), phase: 'theirs', theirs: null, won: null, note: 'They lift first. Match it.' };
    w.gather(PLATFORMS[PLATFORM], id);
    w.goTo(SIDE.me);
    this.round();
  }

  private round() {
    const w = this.world;
    const turn = ++this.turn;
    const { id, weight } = this.state!;
    const them = w.actors.get(id)!;
    w.view.weights[PLATFORM] = weight;
    this.set({ phase: 'theirs', theirs: null });
    walkTo(them, liftSpot(PLATFORM), () => {
      if (this.turn !== turn) return;
      w.perform(them, PLATFORM, weight, 1.5, () => lifts(weight, this.strength, this.friend, Math.random()), (ok) => {
        this.set({ theirs: ok, note: ok ? `${them.name} lifted ${weight} kg. Match it.` : `${them.name} crashed. Lift ${weight} kg to win.` });
        w.react(ok, id, PLATFORM);
        w.after(LIFT_SECONDS + 0.3, () => {
          if (this.turn !== turn) return;
          walkTo(them, SIDE.them);
          this.call();
          w.goTo(liftSpot(PLATFORM));
        });
      });
    });
  }

  private call() {
    const w = this.world;
    const turn = ++this.turn;
    let left = WAIT_SECONDS;
    this.set({ phase: 'called' });
    const check = () => {
      if (this.turn !== turn || this.state?.phase === 'lifting') return;
      const me = w.me;
      const here = !me.path.length && !me.act && !me.sunk && Math.hypot(me.x - PLATFORMS[PLATFORM].x, me.y - PLATFORMS[PLATFORM].y) < 62;
      const phase = here ? 'ready' : 'called';
      if (phase !== this.state!.phase) this.set({ phase });
      left -= 0.25;
      if (left <= 0) return this.over(false, 'You never came to the platform.');
      w.after(0.25, check);
    };
    check();
  }
  walk() { this.world.goTo(liftSpot(PLATFORM)); }

  hold(seconds: number) {
    this.set({ phase: 'lifting' });
    this.world.locked = true;
    this.world.hold(this.world.me, PLATFORM, this.state!.weight, seconds);
  }
  abort() { this.stepBack(); this.call(); }
  finish(ok: boolean) {
    const w = this.world;
    const turn = ++this.turn;
    const { theirs, weight, id, name } = this.state!;
    w.finish(w.me, ok);
    w.react(ok, 'me', PLATFORM);
    w.after(LIFT_SECONDS + 0.2, () => {
      this.stepBack();
      if (this.turn !== turn) return;
      if (ok !== theirs) return this.over(ok, ok ? `${name} could not lift ${weight} kg. You could.` : `${weight} kg was too much this time.`);
      w.goTo(SIDE.me);
      this.state = { ...this.state!, weight: ok ? weight + 20 : weight, note: ok ? `Both up! Now ${weight + 20} kg.` : 'Both crashed! Same weight again.' };
      w.say(id, ok ? 'Achha! Aur daalo plates' : 'Yeh wala count nahi hua');
      this.round();
    });
  }
  /** Walking away is a loss. */
  giveUp() { if (this.state && !['lifting', 'over'].includes(this.state.phase)) this.over(false, 'You walked away.'); }

  private over(won: boolean, note: string) {
    this.turn++;
    const { id } = this.state!;
    this.world.say(id, won ? 'Theek hai, coffee meri taraf se' : 'Coffee tere tab pe!');
    this.set({ phase: 'over', won, note });
    this.onOver(id, won);
  }
  /** Close the result and let everyone get back to their day. */
  close() {
    const id = this.state?.id;
    this.state = null;
    this.onChange(null);
    this.world.view.weights[PLATFORM] = 60;
    if (id) this.world.release(id);
  }
  private stepBack() {
    const { me } = this.world;
    stand(me);
    Object.assign(me, liftSpot(PLATFORM));
    this.world.locked = false;
  }
}
