import { LIFT_SECONDS, stand } from './actors';
import { PLATFORMS, liftSpot } from './layout';
import { STAGE_REGULARS } from './regulars';
import type { GymWorld } from './world';

/** Where you are in the line for the crowd stage. */
export interface LineState {
  phase: 'out' | 'waiting' | 'called' | 'ready' | 'lifting';
  /** People before you, counting whoever is lifting. */
  ahead: number;
  weight: number;
  note: string;
  /** The regular who is up, while you can still affect the lift. */
  lifter: { id: string; name: string; weight: number } | null;
  reacted: Reaction | null;
}
export type Reaction = 'cheer' | 'boo' | 'chalk';
const PUSH: Record<Reaction, number> = { cheer: 0.22, boo: -0.25, chalk: -0.3 };
const WAIT_SECONDS = 30;

/** Runs the crowd stage: calls the next person, lets the crowd react, moves the line. */
export class StageLine {
  state: LineState = { phase: 'out', ahead: 0, weight: 60, note: '', lifter: null, reacted: null };
  onReaction: (id: string, kind: Reaction) => void = () => {};
  onChange: (s: LineState) => void = () => {};
  private order = STAGE_REGULARS.map((r) => r.id);
  private weights: Record<string, number> = Object.fromEntries(STAGE_REGULARS.map((r, i) => [r.id, 70 + i * 10]));
  private current: string | null = null;
  /** Goes up every turn, so timers from an old turn do nothing. */
  private turn = 0;

  constructor(private world: GymWorld) { world.after(1.5, () => this.next()); }

  private set(change: Partial<LineState>) {
    const at = this.order.indexOf('me');
    this.state = { ...this.state, ahead: at < 0 ? 0 : at + (this.current ? 1 : 0), ...change };
    this.onChange(this.state);
  }
  private name = (id: string) => this.world.actors.get(id)?.name ?? '';

  join() {
    if (this.state.phase !== 'out') return;
    // New arrivals go in after the next person, so the wait is short.
    this.order.splice(1, 0, 'me');
    this.set({ phase: 'waiting', note: '' });
    this.board();
  }
  leave() {
    if (this.state.phase === 'lifting') return;
    this.order = this.order.filter((id) => id !== 'me');
    this.set({ phase: 'out', note: '' });
    if (this.current === 'me') this.next(); else this.board();
  }

  private board() {
    const w = this.world.view;
    const kg = this.current === 'me' ? this.state.weight : this.weights[this.current ?? ''];
    w.board = { now: this.current ? `${this.name(this.current)}, ${kg} kg` : 'Stage is free', next: `Next: ${this.name(this.order[0])}` };
    if (kg) w.weights.stage = kg;
  }

  private next() {
    const turn = ++this.turn;
    const live = () => this.turn === turn;
    // Skip anyone who is talking to you or in a duel.
    const free = Math.max(0, this.order.findIndex((x) => !this.world.busy.has(x)));
    const [id] = this.order.splice(free, 1);
    this.current = id;
    this.world.onStage = id;
    this.board();
    if (id === 'me') return this.callPlayer(live);
    this.set({ lifter: { id, name: this.name(id), weight: this.weights[id] }, reacted: null });
    const w = this.world;
    const lifter = w.actors.get(id)!;
    w.callToStage(id, () => {
      if (!live()) return;
      const weight = this.weights[id];
      w.perform(lifter, 'stage', weight, 2.6, () => Math.random() < 0.72 + (this.state.reacted ? PUSH[this.state.reacted] : 0), (ok) => {
        const { reacted } = this.state;
        if (reacted) w.after(1.6, () => w.say(id, ok ? (reacted === 'cheer' ? 'Thank you, dost!' : 'Hila bhi nahi paaye!') : reacted === 'cheer' ? 'Sorry yaar, try kiya' : 'Yeh cheating hai!'));
        this.set({ lifter: null });
        this.weights[id] = ok && weight < 150 ? weight + 10 : 70;
        w.react(ok, id);
        w.after(LIFT_SECONDS + 1, () => { if (live()) { w.wander(lifter); this.done(id); } });
      });
    });
    // Never let one lost regular block the stage.
    w.after(30, () => { if (live() && !lifter.act) { w.wander(lifter); this.done(id); } });
  }
  private done(id: string) {
    this.world.onStage = null;
    this.order.push(id);
    this.current = null;
    this.next();
  }

  private callPlayer(live: () => boolean) {
    this.set({ phase: 'called', ahead: 0, note: '', lifter: null });
    let left = WAIT_SECONDS;
    const check = () => {
      if (!live() || this.state.phase === 'lifting') return;
      const me = this.world.me;
      const here = !me.path.length && !me.act && !me.sunk && Math.hypot(me.x - PLATFORMS.stage.x, me.y - PLATFORMS.stage.y) < 62;
      const phase = here ? 'ready' : 'called';
      if (phase !== this.state.phase) this.set({ phase });
      left -= 0.25;
      if (left <= 0) {
        this.current = null;
        this.set({ phase: 'out', note: 'You took too long, so the line moved on.' });
        return this.next();
      }
      this.world.after(0.25, check);
    };
    check();
  }

  /** Cheer, boo or throw chalk at whoever is on stage. Once per lift. */
  influence(kind: Reaction) {
    const { lifter, reacted } = this.state;
    if (!lifter || reacted) return;
    const a = this.world.actors.get(lifter.id)!;
    this.set({ reacted: kind });
    this.world.pop(kind, a);
    this.onReaction(lifter.id, kind);
  }

  // The player's own lift, driven by LiftControl.
  hold(seconds: number) {
    this.set({ phase: 'lifting' });
    this.world.locked = true;
    this.world.hold(this.world.me, 'stage', this.state.weight, seconds);
  }
  abort() { this.stepBack(); this.set({ phase: 'called' }); this.callPlayer(((t) => () => this.turn === t)(++this.turn)); }
  finish(ok: boolean) {
    const w = this.world;
    const turn = this.turn;
    const lifted = this.state.weight;
    w.finish(w.me, ok);
    w.react(ok, 'me');
    w.after(LIFT_SECONDS + 0.2, () => {
      this.stepBack();
      if (this.turn !== turn) return;
      this.order.push('me');
      this.current = null;
      this.set({ phase: 'waiting', weight: ok ? lifted + 10 : lifted, note: ok ? `${lifted} kg locked out.` : `${lifted} kg won this time.` });
      this.next();
    });
  }
  /** Back behind the bar, where walking works. */
  private stepBack() {
    const me = this.world.me;
    stand(me);
    Object.assign(me, liftSpot('stage'));
    this.world.locked = false;
  }
}
