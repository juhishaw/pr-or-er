import * as sfx from '../audio/sfx';
import { beat } from '../audio/music';
import { GOSSIP, HOURS, PRAISE, TRASH, pick } from '../data/captions';
import type { Look } from '../data/cosmetics';
import { CHATTER, NOT_IN, festive, monsoon, partOfDay } from '../game/clock';
import { LIFT_SECONDS, makeActor, sit, speak, stand, stepActor, stride, walkTo, type Actor } from './actors';
import { drawGym, type View } from './draw';
import { CROWD, ENTRANCE, HANGOUTS, PLATFORMS, STATIONS, WORLD, getStation, liftSpot, zoneAt, type Point, type Station, type StationId, type ZoneId } from './layout';
import { canStand, besidePlatform, inTheWay } from './path';
import { BARISTA, PLATFORM_REGULARS, RECEPTION, RUNNER, STAGE_REGULARS, WANDERERS, type Regular } from './regulars';

/**
 * The living gym: owns everybody's position, the camera and the clock. React only hears about
 * moments that matter (you reached something, you changed rooms), never about frames.
 */
const REACH = 58;
/** Platforms work from the side too, so you can wait there while someone lifts. */
const PLATFORM_REACH = 160;

export class GymWorld {
  readonly actors = new Map<string, Actor>();
  readonly me: Actor;
  readonly view: View;
  /** Something full-screen is on top: keep living, stop drawing. */
  covered = false;
  /** The power is out. */
  blackout = false;
  onCat: () => void = () => {};
  /** You are holding a bar, so walking is off. */
  locked = false;
  /** Called when you drag the view away from yourself, and when it comes back. */
  onLook: (away: boolean) => void = () => {};
  onNear: (s: Station | null) => void = () => {};
  onZone: (z: ZoneId) => void = () => {};
  /** Your own movement, for friends in the same gym. */
  onWalk: (to: Point) => void = () => {};
  onStation: (s: Station) => void = () => {};

  private ctx: CanvasRenderingContext2D;
  private frame = 0;
  private last = 0;
  private now = 0;
  private keys = new Set<string>();
  private timers: { at: number; run: () => void }[] = [];
  /** Bumped to cancel whatever a regular had planned. */
  private plans = new Map<string, number>();
  private spots = new Map<string, number>();
  /** Height of the panel over the bottom of the view, in screen pixels. */
  panel = 0;
  /** Talking to you or in a duel, so their normal day is on hold. */
  readonly busy = new Set<string>();
  /** Whoever the stage line has called. */
  onStage: string | null = null;
  /** You tapped someone, or `callout`: they came to find you. */
  onPerson: (id: string, callout: boolean) => void = () => {};
  private away = false;
  private zone: ZoneId = 'desk';
  private observer: ResizeObserver;
  private stopping: (() => void)[] = [];
  private sentAt = 0;

  constructor(private canvas: HTMLCanvasElement, name: string, look: Look) {
    this.ctx = canvas.getContext('2d')!;
    this.me = makeActor('me', name || 'You', look, ENTRANCE, 235);
    this.actors.set('me', this.me);
    this.view = {
      t: 0, actors: [], me: 'me', camera: { ...ENTRANCE, zoom: 1 }, now: 0, near: null, weights: { focus: 60, stage: 60, speed: 120, heavy: 190, season: 60 },
      flags: [], names: {}, accents: {}, board: { now: 'Stage is free', next: 'Join the line' }, pops: [], moods: {}, making: null, calm: false, target: null,
      part: partOfDay(new Date().getHours()), lights: false, rain: false, dark: 0, beat: null, cat: null,
    };
    this.readClock();
    this.populate();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    this.snapCamera();
    this.frame = requestAnimationFrame(this.tick);
  }
  destroy() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.stopping.forEach((stop) => stop());
  }

  /** The light outside changes while you are here. Who is in is decided when you walk in. */
  private readClock() {
    const now = new Date();
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    Object.assign(this.view, { part: partOfDay(now.getHours()), lights: festive(day), rain: monsoon(day) });
    this.after(30, () => this.readClock());
  }

  // --- People -------------------------------------------------------------------------------

  private add(r: Regular, at: Point, speed?: number): Actor {
    const a = makeActor(r.id, r.name, r.look, at, speed);
    this.actors.set(r.id, a);
    return a;
  }
  private populate() {
    this.add(BARISTA, { x: 1180, y: 196 });
    this.add(RECEPTION, { x: 740, y: 890 });
    const out = NOT_IN[this.view.part];
    if (!out.includes(RUNNER.id)) this.add(RUNNER, { x: 518, y: 694 }).act = { kind: 'run', at: 0 };
    [...STAGE_REGULARS, ...WANDERERS].forEach((r, i) => {
      if (out.includes(r.id)) return;
      const spot = HANGOUTS[[0, 3, 6, 11, 14][i]];
      this.settle(this.add(r, spot), HANGOUTS.indexOf(spot));
    });
    for (const r of PLATFORM_REGULARS) {
      const a = this.add(r, liftSpot(r.platform));
      this.train(a, r.platform, r.weight);
    }
    this.chatter();
  }
  /** Friends whose challenge links you opened hang out here too. */
  invite(friends: Regular[]) {
    friends.forEach((f, i) => {
      if (this.actors.has(f.id)) return;
      const a = this.add(f, { x: ENTRANCE.x + 40 * (i + 1), y: ENTRANCE.y - 10 });
      this.wander(a);
    });
  }
  removeActor(id: string) { this.actors.delete(id); this.spots.delete(id); }
  say(id: string, text: string, ms?: number) { const a = this.actors.get(id); if (a) speak(a, text, this.now, ms); }

  get time() { return this.now; }
  after(seconds: number, run: () => void) { this.timers.push({ at: this.now + seconds * 1000, run }); }
  private plan(a: Actor): () => boolean {
    const n = (this.plans.get(a.id) ?? 0) + 1;
    this.plans.set(a.id, n);
    return () => this.plans.get(a.id) === n && this.actors.has(a.id);
  }

  private settle(a: Actor, spot: number) {
    const still = this.plan(a);
    const h = HANGOUTS[spot];
    this.spots.set(a.id, spot);
    if (h.sit) sit(a, h); else stand(a);
    this.after(9 + Math.random() * 14, () => { if (still()) this.wander(a); });
  }
  /** Pick a free seat somewhere and go there. */
  wander(a: Actor) {
    const still = this.plan(a);
    const taken = new Set(this.spots.values());
    const open = HANGOUTS.map((_, i) => i).filter((i) => !taken.has(i));
    const spot = pick(open);
    this.spots.set(a.id, spot);
    walkTo(a, HANGOUTS[spot], () => { if (still()) this.settle(a, spot); });
  }
  private chatter() {
    const { part } = this.view;
    this.after(CHATTER[part] * (1 + Math.random()), () => {
      const people = [...STAGE_REGULARS, ...WANDERERS, RECEPTION, BARISTA].map((r) => this.actors.get(r.id)).filter((a): a is Actor => Boolean(a && !a.path.length && !a.act && !a.bubble));
      if (people.length) { const a = pick(people); speak(a, pick(Math.random() < 0.35 ? HOURS[part] : GOSSIP[zoneAt(a).id]), this.now); }
      this.chatter();
    });
  }

  /** Lift, rest, repeat, and get out of the way when the player walks up. */
  private train(a: Actor, platform: string, weight: number) {
    const spot = liftSpot(platform);
    const aside = { x: spot.x + (platform === 'heavy' ? 130 : -20), y: spot.y + (platform === 'heavy' ? -40 : 150) };
    const wanted = () => Math.hypot(this.me.x - PLATFORMS[platform].x, this.me.y - PLATFORMS[platform].y) < 175;
    const loop = () => {
      if (a.act || this.busy.has(a.id)) return this.after(0.5, loop);
      if (wanted()) {
        if (Math.hypot(a.x - spot.x, a.y - spot.y) < 30) { speak(a, 'Aa jao, platform tera', this.now); walkTo(a, aside); }
        return this.after(2.5, loop);
      }
      if (Math.hypot(a.x - spot.x, a.y - spot.y) > 8) { walkTo(a, spot); return this.after(2.5, loop); }
      this.perform(a, platform, weight, 1, () => Math.random() < 0.85, () => {});
      this.after(1 + LIFT_SECONDS + 2 + Math.random() * 3, loop);
    };
    this.after(Math.random() * 2, loop);
  }

  // --- Lifting in the world -------------------------------------------------------------------

  hold(a: Actor, platform: string, weight: number, seconds: number) {
    stand(a);
    a.path = [];
    Object.assign(a, liftSpot(platform));
    a.y += 22;
    a.lifting = { platform, weight, bend: 0 };
    a.act = { kind: 'hold', at: this.now, seconds };
  }
  finish(a: Actor, ok: boolean) {
    a.act = { kind: 'lift', at: this.now, ok };
    if (a.lifting && Math.hypot(a.x - this.me.x, a.y - this.me.y) < 420 && !this.covered) {
      if (ok) sfx.whoosh(); else sfx.poof();
      const weight = a.lifting.weight;
      this.after(ok ? 1.8 : 0.35, () => { if (!this.covered) sfx.clank(weight, 0.35); });
    }
  }
  perform(a: Actor, platform: string, weight: number, seconds: number, chance: () => boolean, done: (ok: boolean) => void) {
    this.hold(a, platform, weight, seconds);
    this.after(seconds, () => { if (a.act?.kind !== 'hold') return; const ok = chance(); this.finish(a, ok); done(ok); });
  }

  /** Bring someone to the stage and gather a crowd. Returns a cancel function. */
  callToStage(id: string, ready: () => void): () => void {
    const a = this.actors.get(id);
    if (!a) return () => {};
    const still = this.plan(a);
    this.spots.delete(id);
    walkTo(a, liftSpot('stage'), () => { if (still()) ready(); });
    this.gather(PLATFORMS.stage, id);
    return () => { if (still()) { this.plan(a); if (id !== 'me' && id.startsWith('bot')) this.wander(a); } };
  }
  /** Bring some onlookers to a platform. */
  gather(at: Point, except: string) {
    const places = CROWD.map((c) => ({ x: c.x + at.x - PLATFORMS.stage.x, y: c.y + at.y - PLATFORMS.stage.y }))
      .filter((c) => ![...this.actors.values()].some((a) => { const end = a.path.at(-1) ?? a; return Math.hypot(end.x - c.x, end.y - c.y) < 45; }));
    for (const r of WANDERERS) {
      const fan = this.actors.get(r.id);
      if (!fan || r.id === except || this.busy.has(r.id) || Math.random() < 0.35) continue;
      const place = places.shift();
      if (!place) return;
      const here = this.plan(fan);
      this.spots.delete(fan.id);
      walkTo(fan, place, () => { fan.figure.back = true; });
      this.after(16, () => { if (here()) this.wander(fan); });
    }
  }

  // --- Meeting people -------------------------------------------------------------------------

  /** Walk up to someone. They stop what they are doing and wait for you. */
  meet(id: string) {
    const a = this.actors.get(id);
    if (!a || this.locked) return;
    if (id === BARISTA.id || id === RECEPTION.id) {
      speak(a, id === BARISTA.id ? 'Kya loge?' : 'Boliye, kya help chahiye?', this.now);
      return this.goToStation(id === BARISTA.id ? 'counter' : 'desk');
    }
    if (id === this.onStage) return speak(a, 'Abhi nahi, meri baari hai!', this.now);
    this.stop(a);
    this.goTo(this.nextTo(a, this.me));
    this.onPerson(id, false);
  }
  /** Someone who has had enough comes to you. */
  callOut(id: string, words: string) {
    const a = this.actors.get(id);
    if (!a || this.busy.has(id) || id === this.onStage) return;
    this.stop(a);
    walkTo(a, this.nextTo(this.me, a), () => {
      if (this.busy.has(id)) { speak(a, words, this.now, 5000); this.onPerson(id, true); }
    });
  }
  /** A free spot beside someone, on the side you are coming from if there is room. */
  private nextTo(who: Actor, from: Point): Point {
    const side = from.x < who.x ? -1 : 1;
    const spots = [[52 * side, 8], [-52 * side, 8], [40 * side, 45], [-40 * side, 45], [0, 60]].map(([x, y]) => ({ x: who.x + x, y: who.y + y }));
    return spots.find((p) => canStand(p.x, p.y)) ?? spots[0];
  }
  private stop(a: Actor) {
    this.busy.add(a.id);
    this.plan(a);
    this.spots.delete(a.id);
    a.path = [];
    a.arrive = null;
    if (a.act?.kind === 'run') { stand(a); Object.assign(a, { x: 518, y: 735 }); }
    if (!a.act && !a.figure.sit) { a.figure.step = 0; a.figure.back = false; }
  }
  /** Back to whatever they normally do. */
  release(id: string) {
    const a = this.actors.get(id);
    if (!a || !this.busy.delete(id)) return;
    if (id === RUNNER.id) walkTo(a, { x: 518, y: 735 }, () => { if (!this.busy.has(id)) { Object.assign(a, { x: 518, y: 694 }); a.act = { kind: 'run', at: this.now }; } });
    else if (!PLATFORM_REGULARS.some((r) => r.id === id)) this.wander(a);
  }
  /** Hand someone a coffee. */
  treat(id: string) {
    const a = this.actors.get(id);
    if (!a) return;
    a.figure.drink = { colour: '#7a4a28' };
    a.figure.sip = 1;
    this.after(3, () => { a.figure.drink = undefined; a.figure.sip = 0; });
    this.pop('cheer', a);
  }
  pop(kind: 'cheer' | 'boo' | 'chalk', at: Point) {
    this.view.pops.push({ kind, x: at.x, y: at.y, at: this.now });
    if (this.covered) return;
    if (kind === 'cheer') sfx.crowd(0.5); else sfx.poof();
  }

  /** Say your own words out loud. */
  talk(words: string) { speak(this.me, words, this.now, 5000); }
  /** Who answers: anyone nearby you mention by name, otherwise the closest person. */
  listener(words: string): string | null {
    const far = (a: Actor) => Math.hypot(a.x - this.me.x, a.y - this.me.y);
    const close = [...this.actors.values()].filter((a) => a !== this.me && !a.lifting && far(a) < 340).sort((a, b) => far(a) - far(b));
    const said = words.toLowerCase();
    const named = close.find((a) => a.name.toLowerCase().split(' ').some((part) => part.length > 3 && said.includes(part)));
    return (named ?? close[0])?.id ?? null;
  }
  /** Everyone close to the stage has an opinion. */
  react(ok: boolean, except: string, platform = 'stage') {
    const near = [...this.actors.values()].filter((a) => a.id !== 'me' && a.id !== except && a.id.startsWith('bot') && Math.hypot(a.x - PLATFORMS[platform].x, a.y - PLATFORMS[platform].y) < 330);
    near.slice(0, 3).forEach((a, i) => this.after(0.6 + i * 0.7, () => speak(a, pick(ok && Math.random() < 0.7 ? PRAISE : TRASH), this.now)));
  }

  /** Someone else is lifting here, or is on their way up. */
  private taken(platform: string) {
    if (platform === 'stage' && this.onStage && this.onStage !== 'me') return true;
    return [...this.actors.values()].some((a) => a !== this.me && a.lifting?.platform === platform);
  }
  private beside(platform: string) {
    return besidePlatform(platform, this.me, [...this.actors.values()].filter((a) => a !== this.me).flatMap((a) => [a, a.path.at(-1) ?? a]));
  }
  /** Never stand on a platform while someone else needs it. */
  private giveSpace() {
    const { me } = this;
    if (this.locked || me.act || me.path.length || me.sunk || this.keys.size) return;
    const platform = Object.keys(PLATFORMS).find((id) => inTheWay(id, me) && this.taken(id));
    if (!platform) return;
    this.plan(me);
    walkTo(me, this.beside(platform));
    this.onWalk(me.path.at(-1) ?? me);
  }

  // --- You -----------------------------------------------------------------------------------

  goTo(to: Point, arrive: (() => void) | null = null) {
    if (this.locked) return;
    const busy = Object.keys(PLATFORMS).find((id) => inTheWay(id, to) && this.taken(id));
    if (busy) to = this.beside(busy);
    this.lookBack();
    this.plan(this.me);
    walkTo(this.me, to, () => { this.view.target = null; arrive?.(); });
    this.view.target = this.me.path.at(-1) ?? null;
    this.onWalk(this.me.path.at(-1) ?? this.me);
  }
  goToStation(id: StationId, use = false) {
    const s = getStation(id);
    this.goTo(s, () => { if (use) this.onStation(s); });
  }
  /** Use the ice bath, sauna or treadmill for a few seconds. Walking off cancels it. */
  rest(id: 'ice' | 'sauna' | 'treadmill', seconds: number, done: () => void) {
    const still = this.plan(this.me);
    const me = this.me;
    stand(me);
    me.path = [];
    if (id === 'ice') { Object.assign(me, { x: 1085, y: 850, sunk: 40 }); me.figure.face = 'awake'; speak(me, 'Th-th-thanda!', this.now); }
    if (id === 'sauna') { sit(me, { x: 1410, y: 757 }); me.figure.face = 'win'; speak(me, 'Aaaah', this.now); }
    if (id === 'treadmill') { Object.assign(me, { x: 398, y: 694 }); me.act = { kind: 'run', at: this.now }; }
    this.after(seconds, () => {
      if (!still()) return;
      stand(me);
      Object.assign(me, { x: getStation(id).x, y: getStation(id).y });
      done();
    });
  }

  key(code: string, down: boolean) {
    const dir = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[code];
    if (!dir) return false;
    if (down) this.keys.add(dir); else this.keys.delete(dir);
    return true;
  }
  releaseKeys() { this.keys.clear(); }

  tap(clientX: number, clientY: number) {
    const box = this.canvas.getBoundingClientRect();
    const ratio = this.canvas.width / box.width;
    const { x: cx, y: cy, zoom } = this.view.camera;
    const p = { x: cx + ((clientX - box.left) * ratio - this.canvas.width / 2) / zoom, y: cy + ((clientY - box.top) * ratio - this.canvas.height / 2) / zoom };
    const person = [...this.actors.values()].filter((a) => a !== this.me && Math.abs(a.x - p.x) < 24 && p.y < a.y + 12 && p.y > a.y - 92).sort((a, b) => b.y - a.y)[0];
    if (person) { this.meet(person.id); return person.name; }
    const { cat } = this.view;
    if (cat && Math.abs(cat.x - p.x) < 34 && Math.abs(cat.y - 14 - p.y) < 30) { this.onCat(); return null; }
    const station = STATIONS.map((s) => ({ s, d: Math.min(Math.hypot(s.x - p.x, s.y - p.y), Math.hypot(s.x - p.x, s.y - 45 - p.y)) })).sort((a, b) => a.d - b.d)[0];
    if (station.d < 48) this.goToStation(station.s.id); else this.goTo(p);
    return null;
  }

  private walkWithKeys(dt: number) {
    const dx = Number(this.keys.has('r')) - Number(this.keys.has('l'));
    const dy = Number(this.keys.has('d')) - Number(this.keys.has('u'));
    if (!dx && !dy) { if (!this.me.path.length && !this.me.act) { this.me.figure.step = 0; this.me.figure.back = false; } return; }
    this.lookBack();
    const me = this.me;
    if (me.path.length || me.act || me.sunk || me.figure.sit) {
      // Climb out of the bath or off the seat before walking.
      const free = !canStand(me.x, me.y);
      this.plan(me);
      stand(me);
      me.path = [];
      this.view.target = null;
      if (free) Object.assign(me, this.view.near ?? ENTRANCE);
    }
    const n = Math.hypot(dx, dy);
    const mx = (dx / n) * me.speed * dt;
    const my = (dy / n) * me.speed * dt;
    // Slide along walls instead of sticking to them.
    if (canStand(me.x + mx, me.y)) me.x += mx;
    if (canStand(me.x, me.y + my)) me.y += my;
    stride(me, dx / n, dy / n, dt);
    if (this.now - this.sentAt > 350) { this.sentAt = this.now; this.onWalk(me); }
  }

  // --- Frame ---------------------------------------------------------------------------------

  private resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
    // Show about four people's width on a phone and a whole room on a laptop.
    this.view.camera.zoom = ratio * Math.min(1.35, Math.max(0.82, Math.min(this.canvas.clientWidth / 760, this.canvas.clientHeight / 560)));
    this.snapCamera();
  }
  /** Drag the view, in screen pixels. You stay where you are. */
  look(dx: number, dy: number) {
    const cam = this.view.camera;
    const scale = this.pixel();
    Object.assign(cam, this.keepInside({ x: cam.x - dx * scale, y: cam.y - dy * scale }));
    if (!this.away) { this.away = true; this.onLook(true); }
  }
  /** Follow yourself again. */
  lookBack() { if (this.away) { this.away = false; this.onLook(false); } }

  private pixel() { return this.canvas.width / Math.max(1, this.canvas.clientWidth) / this.view.camera.zoom; }
  /** Keep yourself in the middle of what the panel leaves free. */
  private cameraGoal(): Point { return this.keepInside({ x: this.me.x, y: this.me.y - 40 + (this.panel / 2 - 31) * this.pixel() }); }
  private keepInside(p: Point): Point {
    const { zoom } = this.view.camera;
    const hw = this.canvas.width / 2 / zoom;
    const hh = this.canvas.height / 2 / zoom;
    const keep = (v: number, half: number, size: number) => (half * 2 >= size ? size / 2 : Math.min(size - half, Math.max(half, v)));
    // Leave space at the top for the room buttons and at the bottom for the panel.
    const top = 62 * this.pixel();
    const bottom = Math.max(110, this.panel * this.pixel());
    return { x: keep(p.x, hw, WORLD.w), y: keep(p.y + top, hh, WORLD.h + bottom + top) - top };
  }
  private snapCamera() { Object.assign(this.view.camera, this.away ? this.keepInside(this.view.camera) : this.cameraGoal()); }

  private moveCat(dt: number) {
    const { cat } = this.view;
    const to = cat?.path[0];
    if (!cat || !to) return;
    const far = Math.hypot(to.x - cat.x, to.y - cat.y);
    const move = 150 * dt;
    if (Math.abs(to.x - cat.x) > 2) cat.left = to.x < cat.x;
    if (far <= move) { Object.assign(cat, { x: to.x, y: to.y }); cat.path.shift(); return; }
    cat.x += ((to.x - cat.x) / far) * move;
    cat.y += ((to.y - cat.y) / far) * move;
  }

  private tick = (time: number) => {
    const dt = Math.min(0.05, (time - this.last) / 1000 || 0);
    this.last = time;
    this.now += dt * 1000;
    const due = this.timers.filter((t) => t.at <= this.now);
    if (due.length) { this.timers = this.timers.filter((t) => t.at > this.now); due.forEach((t) => t.run()); }
    if (!this.covered && !this.locked) this.walkWithKeys(dt);
    for (const a of this.actors.values()) if (a !== this.me || a.path.length || a.act || a.bubble) stepActor(a, dt, this.now);

    this.giveSpace();
    this.moveCat(dt);
    this.view.dark += (Number(this.blackout) - this.view.dark) * Math.min(1, dt * 7);
    if (!this.covered) {
      const me = this.me;
      const near = me.path.length ? null : STATIONS.map((s) => ({ s, d: Math.hypot(s.x - me.x, s.y - me.y) })).filter((x) => x.d < (x.s.id in PLATFORMS ? PLATFORM_REACH : REACH)).sort((a, b) => a.d - b.d)[0]?.s ?? null;
      if (!me.path.length && !me.act && !me.sunk && !me.figure.sit && near?.id !== this.view.near?.id) { this.view.near = near; this.onNear(near); }
      else if (me.path.length && this.view.near) { this.view.near = null; this.onNear(null); }
      const zone = zoneAt(me).id;
      if (zone !== this.zone) { this.zone = zone; this.onZone(zone); }
      const goal = this.away ? this.view.camera : this.cameraGoal();
      const k = this.view.calm ? 1 : 1 - Math.exp(-6 * dt);
      this.view.camera.x += (goal.x - this.view.camera.x) * k;
      this.view.camera.y += (goal.y - this.view.camera.y) * k;
      this.view.t += this.view.calm ? 0 : dt;
      this.view.now = this.now;
      this.view.beat = this.view.calm ? null : beat();
      this.view.pops = this.view.pops.filter((p) => this.now - p.at < 1500);
      this.view.actors = [...this.actors.values()];
      drawGym(this.ctx, this.canvas.width, this.canvas.height, this.view);
    }
    this.frame = requestAnimationFrame(this.tick);
  };
}
