import type { Bar } from '../data/bars';
import { CHALKS, type Look } from '../data/cosmetics';
import type { ChaosKind } from '../game/lift';
import * as sfx from '../audio/sfx';
import { drawScene, type Particle, type Scene } from './draw';
import { restingFigure, type Figure } from './lifter';

/**
 * Runs the animation. It knows nothing about rules or scores: the caller says "hold", then
 * "finish like this", and gets a promise back when the movement is over. That is what lets the
 * waiting room replay another player's lift with the same code.
 */
const FPS = 20;
const REPLAY_FRAMES = FPS * 3;

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const copy = (s: Scene): Scene => ({
  ...s, figure: { ...s.figure }, particles: s.particles.map((p) => ({ ...p })), chaos: s.chaos && { ...s.chaos },
  ghost: s.ghost && { ...s.ghost, figure: { ...s.ghost.figure } },
});

export const makeScene = (look: Look, bar: Bar, weight: number): Scene => ({
  t: 0, figure: restingFigure(), look, weight, drop: 0, held: false, tilt: 0, bend: 0, ghost: null, crowd: [],
  particles: [], shake: 0, zoom: 1, glow: 0, chaos: null, barName: bar.name, accent: bar.accent, wet: Boolean(bar.slippery),
});

export class Stage {
  readonly scene: Scene;
  private ctx: CanvasRenderingContext2D;
  private frame = 0;
  private last = 0;
  /** Below 1 is slow motion. */
  private speed = 1;
  private tweens = new Set<{ t: number; ms: number; run: (k: number) => void; done: () => void }>();
  private observer: ResizeObserver;
  private recording: Scene[] = [];
  private sinceShot = 0;
  /** Bumped whenever a new movement starts, so an interrupted one stops touching the scene. */
  private move = 0;

  constructor(private canvas: HTMLCanvasElement, look: Look, bar: Bar, weight: number, public calm: boolean) {
    this.ctx = canvas.getContext('2d')!;
    this.scene = makeScene(look, bar, weight);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.tweens.clear();
  }

  private resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
    drawScene(this.ctx, this.canvas.width, this.canvas.height, this.scene);
  }

  private tick = (now: number) => {
    const real = Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    const dt = real * this.speed;
    const s = this.scene;
    s.t += dt;
    for (const tween of this.tweens) {
      tween.t += dt * 1000;
      const k = Math.min(1, tween.t / tween.ms);
      tween.run(k);
      if (k === 1) { this.tweens.delete(tween); tween.done(); }
    }
    for (const p of s.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'star' ? 260 : p.kind === 'dust' ? 30 : -8) * dt;
      p.vx *= 1 - 1.6 * dt;
    }
    s.particles = s.particles.filter((p) => p.life > 0);
    s.shake *= Math.exp(-7 * dt);
    drawScene(this.ctx, this.canvas.width, this.canvas.height, s);

    this.sinceShot += real;
    if (this.sinceShot >= 1 / FPS) {
      this.sinceShot %= 1 / FPS;
      this.recording.push(copy(s));
      if (this.recording.length > REPLAY_FRAMES) this.recording.shift();
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  /** `alongside` is for side shows (ghost, cat) that keep going when the lifter starts a new movement. */
  private tween(ms: number, run: (k: number) => void, alongside = false): Promise<void> {
    const move = this.move;
    return new Promise((done) => this.tweens.add({ t: 0, ms, run: (k) => { if (alongside || move === this.move) run(k); }, done }));
  }

  private burst(n: number, x: number, y: number, power: number, kind: Particle['kind'], colour: string) {
    if (this.calm) n = Math.ceil(n / 5);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = Math.random() * power;
      const max = 0.5 + Math.random() * 0.9;
      this.scene.particles.push({
        x: x + (Math.random() - 0.5) * 16, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - power * 0.25,
        life: max, max, size: kind === 'dust' ? 3 + Math.random() * 7 : 3 + Math.random() * 4, colour, kind,
      });
    }
    this.scene.particles.splice(0, Math.max(0, this.scene.particles.length - 140));
  }

  private get chalk() { return CHALKS[this.scene.look.chalk].hex; }

  /** The last three seconds, oldest first. */
  replay(): Scene[] { return [...this.recording]; }

  setWeight(weight: number) { this.scene.weight = weight; }
  setLook(look: Look) { this.scene.look = look; }
  setCrowd(looks: Look[]) { this.scene.crowd = looks; }
  setGhost(ghost: { look: Look; name: string } | null) {
    this.scene.ghost = ghost && { ...ghost, weight: this.scene.weight, figure: restingFigure() };
  }

  /** Grab the bar and start straining. `seconds` is how long a full meter takes. */
  hold(chaos: ChaosKind | null, seconds: number) {
    this.move++;
    const s = this.scene;
    const from = s.figure.stand;
    this.burst(6, 36, -24, 40, 'dust', this.chalk);
    this.burst(6, -36, -24, 40, 'dust', this.chalk);
    s.held = false;
    s.figure.face = 'strain';
    void this.tween(130, (k) => {
      s.figure.stand = from * (1 - ease(k));
      s.figure.pose = 0;
      if (k === 1) s.held = true;
    });
    void this.tween(seconds * 1000, (k) => {
      s.figure.strain = k;
      s.bend = k * this.maxBend() * 0.5;
      if (!this.calm) s.shake = Math.max(s.shake, k * 0.9);
    });
    if (chaos) {
      sfx.chaos(chaos);
      void this.tween(chaos === 'cat' ? 1900 : 1300, (k) => { s.chaos = k === 1 ? null : { kind: chaos, k }; }, true);
    }
  }

  /** Let go without lifting, for example when the window loses focus. */
  async cancel() {
    this.move++;
    const s = this.scene;
    s.held = false;
    s.bend = 0;
    Object.assign(s.figure, { strain: 0, face: 'calm', fall: 0 });
    const stand = s.figure.stand;
    await this.tween(200, (k) => { s.figure.stand = stand + (1 - stand) * k; });
  }

  private maxBend() { return Math.max(0, Math.min(22, (this.scene.weight - 60) * 0.12)); }

  /** Ghost lifts alongside you, and crashes once the weight passes their score. */
  ghostLift(ok: boolean) {
    const g = this.scene.ghost;
    if (!g) return;
    g.weight = this.scene.weight;
    const f: Figure = g.figure;
    void this.tween(ok ? 1500 : 1900, (k) => {
      const up = ok ? Math.sin(Math.min(1, k * 1.15) * Math.PI) : 0;
      Object.assign(f, {
        stand: k < 0.12 ? 1 - k / 0.12 : k > 0.92 ? (k - 0.92) / 0.08 : 0,
        pose: Math.min(1, up * 1.6),
        fall: ok ? 0 : Math.min(1, Math.max(0, (k - 0.2) * 4)) * (k > 0.92 ? 1 - (k - 0.92) / 0.08 : 1),
        face: k === 1 ? 'calm' : ok ? (up > 0.6 ? 'win' : 'strain') : k > 0.3 ? 'dizzy' : 'strain',
      });
    }, true);
  }

  async lift(perfect: boolean): Promise<void> {
    const move = ++this.move;
    const s = this.scene;
    const f = s.figure;
    s.held = true;
    f.stand = 0;
    const bend = Math.max(2, this.maxBend());
    if (perfect && !this.calm) this.speed = 0.42;
    sfx.whoosh();
    await this.tween(perfect ? 480 : 620, (k) => {
      f.pose = ease(k);
      s.bend = bend * (1 - k * 0.45);
      s.zoom = this.calm ? 1 : 1 + ease(k) * (perfect ? 0.1 : 0.04);
      s.glow = k;
    });
    this.speed = 1;
    if (move !== this.move) return;
    Object.assign(f, { face: 'win', strain: 0 });
    sfx.success(perfect);
    this.burst(perfect ? 26 : 10, 0, -150, perfect ? 230 : 130, 'star', s.accent);
    this.burst(12, 0, -80, 90, 'dust', this.chalk);
    if (!this.calm) s.shake = perfect ? 3.5 : 2;
    await this.tween(perfect ? 900 : 650, (k) => { s.bend = bend * (0.55 + Math.sin(k * 26) * 0.35 * (1 - k)); });
    if (move !== this.move) return;
    await this.tween(230, (k) => { f.pose = 1 - k * k; s.zoom += (1 - s.zoom) * k; s.glow = 1 - k; s.bend = bend * 0.5 * (1 - k); });
    if (move !== this.move) return;
    s.held = false;
    s.drop = 0;
    sfx.clank(s.weight, 0.6);
    this.burst(8, 90, 0, 80, 'dust', '#8a7a6c');
    this.burst(8, -90, 0, 80, 'dust', '#8a7a6c');
    if (!this.calm) s.shake = 2.5;
    await this.tween(260, (k) => { f.stand = ease(k); });
    if (move === this.move) f.face = 'calm';
  }

  /** `late` crashes pop up before failing. Early ones barely leave the floor. */
  async crash(late: boolean): Promise<void> {
    const move = ++this.move;
    const s = this.scene;
    const f = s.figure;
    const top = late ? 0.55 : 0.22;
    const lean = Math.random() < 0.5 ? 1 : -1;
    s.held = true;
    f.stand = 0;
    await this.tween(late ? 380 : 300, (k) => { f.pose = top * ease(k); s.tilt = lean * k * k * 0.07; });
    if (move !== this.move) return;
    const height = f.pose * 42;
    Object.assign(f, { face: 'dizzy', strain: 0 });
    s.held = false;
    s.bend = 0;
    sfx.crash(s.weight);
    let bounced = false;
    void this.tween(900, (k) => {
      // Fall, then two shrinking bounces.
      const y = k < 0.2 ? height * (1 - (k / 0.2) ** 2) : Math.abs(Math.sin((k - 0.2) * 7.85)) * 20 * (1 - k) ** 1.5;
      s.drop = Math.max(0, y);
      s.tilt = lean * 0.07 * (1 - k) * Math.cos(k * 12);
      if (k >= 0.2 && !bounced) {
        bounced = true;
        for (const x of [-95, 0, 95]) this.burst(18, x, -4, 190, 'dust', this.chalk);
        if (!this.calm) s.shake = 9;
      }
    });
    await this.tween(330, (k) => { f.fall = ease(k); });
    await this.tween(1250, () => {});
    if (move === this.move) s.tilt = s.drop = 0;
  }

  async getUp() {
    this.move++;
    const s = this.scene;
    const f = s.figure;
    const { fall, stand } = f;
    Object.assign(s, { held: false, tilt: 0, drop: 0, bend: 0, zoom: 1 });
    await this.tween(380, (k) => { f.fall = fall * (1 - ease(k)); f.stand = stand + (1 - stand) * ease(k); f.pose *= 1 - k; });
    f.face = 'calm';
  }

  async sip() {
    this.move++;
    const s = this.scene;
    const f = s.figure;
    f.stand = 1;
    sfx.sip();
    await this.tween(260, (k) => { f.sip = ease(k); });
    this.burst(8, 12, -160, 24, 'steam', '#fff4e0');
    await this.tween(420, () => {});
    f.face = 'awake';
    s.glow = this.calm ? 0 : 0.8;
    await this.tween(460, (k) => { f.sip = 1 - ease(k); s.glow *= 1 - k * 0.2; });
    s.glow = 0;
    await this.tween(300, () => {});
    f.face = 'calm';
  }

  /** Reactions thrown by people watching. */
  react(kind: 'chalk' | 'heart' | 'ooh') {
    if (kind === 'heart') this.burst(8, 0, -170, 110, 'heart', '#ff7d9c');
    else if (kind === 'chalk') { this.burst(16, (Math.random() - 0.5) * 60, -130, 130, 'dust', '#f4efe6'); sfx.poof(); }
    else sfx.crowd(0.5);
  }
}
