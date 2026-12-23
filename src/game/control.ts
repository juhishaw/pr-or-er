import { duck } from '../audio/music';
import * as sfx from '../audio/sfx';
import { gripLost, judge, powerAt, zoneAt, type Lift, type Verdict } from './lift';

export interface MeterView { power: number; centre: number; width: number; holding: boolean }

/** Turns presses into verdicts. Shared by the solo game and the waiting room. */
export class LiftControl {
  /** The meter component plugs in here and is painted every frame, outside React. */
  paint: ((view: MeterView) => void) | null = null;
  onHold: (lift: Lift) => void = () => {};
  onVerdict: (verdict: Verdict) => void = () => {};
  onAbort: () => void = () => {};

  private view: MeterView = { power: 0, centre: 0.7, width: 0, holding: false };
  private lift: Lift | null = null;
  private armedAt = 0;
  private heldAt: number | null = null;
  private inZone = false;
  private frame = requestAnimationFrame(() => this.tick());

  get holding() { return this.heldAt !== null; }
  get armed() { return this.lift !== null; }
  get current() { return this.view; }

  arm(lift: Lift) {
    this.lift = lift;
    this.armedAt = performance.now();
    this.heldAt = null;
    this.view.power = 0;
  }
  /** Change the lift in place, for example when a power-up is used. Keeps the zone from jumping. */
  swap(lift: Lift) { if (!this.holding) this.lift = lift; }
  disarm() { this.lift = null; this.heldAt = null; sfx.humStop(); duck(false); this.view.holding = false; }

  press() {
    if (!this.lift || this.holding) return;
    this.heldAt = performance.now();
    this.inZone = false;
    sfx.humStart(); duck(true);
    this.onHold(this.lift);
  }
  release() {
    if (!this.lift || this.heldAt === null) return;
    const now = performance.now();
    const lift = this.lift;
    const held = (now - this.heldAt) / 1000;
    const t = (now - this.armedAt) / 1000;
    this.view = { power: powerAt(lift, held), centre: zoneAt(lift, t, held), width: lift.width, holding: false };
    this.disarm();
    this.onVerdict(judge(lift, t, held));
  }
  /** Losing focus mid-hold is not the player's fault, so it is not a crash. */
  abort() {
    if (!this.holding) return;
    this.heldAt = null;
    this.view.power = 0;
    sfx.humStop(); duck(false);
    this.onAbort();
  }
  /** Show someone else's meter. */
  show(view: Omit<MeterView, 'holding'>) { this.view = { ...view, holding: true }; }
  clear() { this.view = { power: 0, centre: 0.7, width: 0, holding: false }; }

  private tick() {
    if (this.lift) {
      const now = performance.now();
      const held = this.heldAt === null ? 0 : (now - this.heldAt) / 1000;
      const power = powerAt(this.lift, held);
      const centre = zoneAt(this.lift, (now - this.armedAt) / 1000, held);
      this.view = { power, centre, width: this.lift.width, holding: this.holding };
      if (this.holding) {
        sfx.humSet(power);
        const inside = Math.abs(power - centre) <= this.lift.width / 2;
        if (inside && !this.inZone) sfx.zoneTick();
        this.inZone = inside;
        if (gripLost(this.lift, held)) this.release();
      }
    }
    this.paint?.(this.view);
    this.frame = requestAnimationFrame(() => this.tick());
  }
  destroy() { cancelAnimationFrame(this.frame); sfx.humStop(); duck(false); this.paint = null; }
}
