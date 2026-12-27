import { Birds, type Print } from './birds';
import { KINDS, LETTER, readFind, sizeOf, washUp, type Find } from './finds';
import { clamp, ease, mix } from './math';
import { phaseAt } from './moon';
import type { Lying, Point, Renderer, Scene, Touch } from './renderer';
import { bigIsOver, delay, edge, PERIOD, reachOf, rest, restingLevel, type Shore } from './shore';
import type { Parcel } from './pack';
import type { Sound } from './sound';
import { Weather } from './weather';

const KEY = 'tide-beach';
/** The moon rides between these heights. */
const MOON = { low: 0.58, high: 0.82, size: 0.052, across: 0.72 };

interface Item {
  find: Find;
  button: HTMLButtonElement;
  /** A few pictures, if it moves its legs. */
  looks: WebGLTexture[];
  /** When it came out of the sea, or went back, in seconds of this beach. */
  came: number;
  went?: number;
  wet: boolean;
  held: boolean;
  lift: number;
  rock: number;
  /** What a crab is up to. */
  walk?: { to?: Point; rest: number; carries?: Item; stride: number; foot: number };
  /** The last wave that rang it, if it floats. */
  rung?: number;
}

/** How far down the page a floating thing has water under it, below the resting line. */
const AFLOAT = 0.04;

/** The shore, the sea and everything on it. */
export class Beach {
  onFind = (_: Find) => {};
  onChange = () => {};
  /** Something rang, by hand or by a wave. */
  onRing = (_: Find, _power: number) => {};
  onLetter = (_note: string) => {};
  /** While a tune plays, the waves pass without a sound. */
  hush = false;
  /** Keep the size of the picture as it is, for a film. */
  steady = false;
  /** This is somebody else's beach, so leave the visitor's own one as it is saved. */
  guest = false;
  private last?: Scene;
  readonly weather = new Weather();
  readonly birds: Birds;
  /** Where the visitor has put the tide, from 0, far out, to 1. */
  private wanted = 0.35;
  private tide = 0.35;
  private items: Item[] = [];
  private time = 0;
  private bigFrom = -1;
  private wave = 0;
  private hand?: Point;
  private was?: Point;
  private pressed = false;
  private press = 0;
  private drawn = 0;
  private splash?: { x: number; y: number; power: number };
  private fish = { x: 0.4, y: 0.7, way: 0 };
  private owed = 0;
  private wind = 0;
  private width = 1;
  private height = 1;
  private detail = 1;
  private slow = 0.016;
  /** Finds stay above the row of buttons. */
  private bottom = 0.1;
  private readonly canvas: HTMLCanvasElement;
  private readonly layer: HTMLElement;
  private readonly moon: HTMLInputElement;
  private readonly renderer: Renderer;
  private readonly sound: Sound;
  private prints: Print[] = [];
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly phase = phaseAt();

  constructor(canvas: HTMLCanvasElement, layer: HTMLElement, moon: HTMLInputElement, renderer: Renderer, sound: Sound) {
    this.canvas = canvas;
    this.layer = layer;
    this.moon = moon;
    this.renderer = renderer;
    this.sound = sound;
    this.birds = new Birds(renderer);
    this.birds.onCall = (across) => sound.call(across);
    this.weather.onThunder = (loud) => sound.thunder(loud);
    this.fit();
    const saved = this.remembered();
    this.wanted = this.tide = saved?.tide ?? 0.35;
    moon.value = String(Math.round(this.wanted * 100));
    if (saved) for (const find of saved.finds) this.lay(find, -9);
    else for (const across of [0.2, 0.47, 0.76]) this.bring(across, -9);
    this.listen();
    new ResizeObserver(() => this.fit()).observe(canvas);
  }

  get finds(): readonly Find[] {
    return this.items.filter((item) => item.went === undefined).map((item) => item.find);
  }
  private get wide() {
    return this.width / this.height;
  }
  /** Never too small for a finger. */
  private get moonSize() {
    return Math.max(MOON.size, 23 / this.height);
  }
  private get room() {
    return this.wide < 0.8 ? 5 : 8;
  }

  private get shore(): Shore {
    // Wind drives the waves further up the sand.
    const push = 1 + 0.4 * this.wind;
    return {
      level: restingLevel(this.tide), time: this.time, phase: this.time / PERIOD - this.wave, reach: reachOf(this.wave) * push, before: reachOf(this.wave - 1) * push,
      big: this.bigFrom < 0 ? -1 : this.time - this.bigFrom, wide: this.wide,
    };
  }

  // Keeping

  private remembered(): { finds: Find[]; tide: number } | undefined {
    try {
      const { finds, tide } = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { finds?: unknown; tide?: unknown };
      if (!Array.isArray(finds)) return;
      return { finds: finds.map(readFind).filter((f) => f !== undefined).slice(0, 14), tide: typeof tide === 'number' ? clamp(tide) : 0.35 };
    } catch {
      return undefined;
    }
  }

  private save() {
    if (this.guest) return this.onChange();
    try {
      localStorage.setItem(KEY, JSON.stringify({ finds: this.finds, tide: this.wanted }));
    } catch {
      // The beach lasts until the page closes.
    }
    this.onChange();
  }

  // Things from the sea

  private lay(find: Find, came: number): Item {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'find';
    button.setAttribute('aria-label', KINDS[find.kind].name);
    const item: Item = { find, button, looks: [], came, wet: true, held: false, lift: 0, rock: 0 };
    const { walks } = KINDS[find.kind];
    if (walks) item.walk = { rest: 4, stride: 0, foot: 1 };
    for (let i = 0; i < (walks ? 4 : 1); i++) item.looks.push(this.renderer.portrait(find.kind, find.seed, find.turn, i / 4));
    this.items.push(item);
    this.layer.append(button);
    this.handle(item);
    return item;
  }

  /** The sea leaves something where its waves reach. */
  private bring(across?: number, came = this.time) {
    if (this.guest || this.finds.length >= this.room) return;
    const { wide, shore } = this;
    const side = 0.09 / wide;
    // Of a few places, take the one with the most room around it.
    let [x, y, most] = [0.5, 0.2, -1];
    for (let i = 0; i < 24 && most < 0.17; i++) {
      const tx = across !== undefined && !i ? across : mix(side, 1 - side, Math.random());
      const ty = Math.max(this.bottom + 0.02, rest({ ...shore, level: restingLevel(this.wanted) }, tx * wide) - mix(0.03, 0.1, Math.random()));
      const room = Math.min(1, ...this.finds.map((f) => Math.hypot((f.x - tx) * wide, f.y - ty)));
      if (room > most) [x, y, most] = [tx, ty, room];
    }
    const find = washUp(x, y, this.finds);
    if (KINDS[find.kind].floats) find.y = Math.min(0.8, rest(shore, x * wide) + 0.16);
    // It arrives with the wave.
    this.lay(find, came < 0 ? came : came + delay(x));
    this.save();
  }

  private ring(item: Item, power = 1) {
    this.sound.ring(item.find, power);
    this.onRing(item.find, power);
    item.rock = 1;
  }

  private giveBack(item: Item) {
    if (item.went !== undefined) return;
    if (document.activeElement === item.button) this.canvas.focus({ preventScroll: true });
    item.went = this.time;
    item.button.remove();
  }

  /** Let the sea have everything. Returns what was there. */
  clear(): Find[] {
    const all = [...this.finds];
    for (const item of this.items) this.giveBack(item);
    this.save();
    return all;
  }

  putBack(finds: readonly Find[]) {
    for (const find of finds) if (this.finds.length < this.room) this.lay(find, -9);
    this.save();
  }

  /** What somebody would see if this were sent to them. */
  get parcel(): Parcel {
    return { finds: this.finds.map((find) => ({ ...find })), tide: this.wanted, sky: this.weather.kind };
  }

  private replace(finds: readonly Find[], tide: number) {
    for (const item of this.items) this.giveBack(item);
    this.wanted = tide;
    this.moon.value = String(Math.round(tide * 100));
    for (const find of finds) this.lay({ ...find, y: Math.max(this.bottom, find.y) }, -9);
  }

  /** Look at somebody else's beach. */
  visit({ finds, tide }: Parcel) {
    this.guest = true;
    this.replace(finds, tide);
    this.onChange();
  }

  /** Go on with this one, or go back to one's own. */
  settle(keep: boolean) {
    this.guest = false;
    if (keep) return this.save();
    const own = this.remembered();
    this.replace(own?.finds ?? [], own?.tide ?? 0.35);
    this.onChange();
  }

  /** A bottle comes in with a letter. */
  deliver(note: string) {
    if (this.finds.some((find) => find.note === note)) return;
    const x = 0.42;
    this.lay({ kind: LETTER, seed: 3, turn: 0.9, voice: 0, x, y: Math.max(this.bottom + 0.03, restingLevel(this.wanted) - 0.09), note }, this.time + 1.2);
    this.save();
  }

  /** A bottle goes out with one. */
  launch() {
    const item = this.lay({ kind: LETTER, seed: 3, turn: 0.3, voice: 1, x: 0.5, y: restingLevel(this.tide) + 0.04, note: '-' }, -9);
    this.sound.ring(item.find);
    this.splash = { x: item.find.x * this.wide, y: item.find.y, power: 1 };
    this.giveBack(item);
  }

  /** Ring for a tune, and rock the thing that did it if it is still here. */
  echo(find: Find, power: number) {
    this.sound.ring(find, power);
    const item = this.items.find((i) => i.went === undefined && i.find.kind === find.kind && Math.abs(i.find.seed - find.seed) < 0.002);
    this.splash = { x: (item?.find ?? find).x * this.wide, y: (item?.find ?? find).y, power: 0.5 };
    if (item) item.rock = 1;
  }

  /** A large picture of this moment. */
  picture(): Promise<Blob> {
    const { canvas } = this;
    const { width, height } = canvas;
    const larger = 2560 / Math.max(width, height);
    [canvas.width, canvas.height] = [Math.round(width * larger), Math.round(height * larger)];
    this.renderer.draw({ ...this.last!, turns: 0, dt: 0, prints: [], draw: undefined });
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be made'))), 'image/jpeg', 0.93);
      [canvas.width, canvas.height] = [width, height];
      this.renderer.draw({ ...this.last!, turns: 0, dt: 0, prints: [], draw: undefined });
    });
  }

  sendWave() {
    this.bigFrom = this.time;
    this.birds.scare();
    this.sound.wave(this.wave, 0.85);
    this.bring(undefined, this.time);
  }

  private moveTo(item: Item, { x, y }: Point) {
    const half = sizeOf(item.find);
    item.find.x = clamp(x / this.wide, (half * 0.7) / this.wide, 1 - (half * 0.7) / this.wide);
    item.find.y = clamp(y, this.bottom, 0.94);
  }

  /** Whatever is put down in deep water is gone. */
  private putDown(item: Item) {
    item.held = false;
    const { x, y } = item.find;
    const { floats } = KINDS[item.find.kind];
    if (floats) this.splash = { x: x * this.wide, y, power: 0.5 };
    else if (y > rest(this.shore, x * this.wide) + 0.075) {
      this.splash = { x: x * this.wide, y, power: 1 };
      this.giveBack(item);
    }
    item.wet = y > edge(this.shore, x * this.wide);
    this.save();
  }

  // Hands

  private place(e: PointerEvent): Point {
    const { left, top } = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - left) / this.height, y: 1 - (e.clientY - top) / this.height };
  }

  private handle(item: Item) {
    const { button, find } = item;
    let grip: Point | undefined;
    let moved = false;
    button.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      this.sound.wake();
      button.setPointerCapture(e.pointerId);
      const at = this.place(e);
      if (item.walk) item.walk.carries = item.walk.to = undefined;
      grip = { x: find.x * this.wide - at.x, y: find.y - at.y };
      moved = false;
      this.ring(item);
      this.onFind(find);
    });
    button.addEventListener('pointermove', (e) => {
      if (!grip) return;
      const at = this.place(e);
      const to = { x: at.x + grip.x, y: at.y + grip.y };
      if (!moved && Math.hypot(to.x - find.x * this.wide, to.y - find.y) < 6 / this.height) return;
      moved = item.held = true;
      this.moveTo(item, to);
    });
    const drop = () => {
      const held = !!grip;
      grip = undefined;
      if (moved) this.putDown(item);
      else if (find.note && held) this.onLetter(find.note);
      moved = false;
      this.sound.wake(); // some phones allow sound only when the finger lifts
    };
    button.addEventListener('pointerup', drop);
    button.addEventListener('pointercancel', drop);
    button.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (step) {
        this.moveTo(item, { x: find.x * this.wide + step[0] * 0.02, y: find.y + step[1] * 0.02 });
        item.wet = true;
        this.save();
      } else if (e.key === 'Enter' || e.key === ' ') {
        this.sound.wake();
        if (e.repeat) return;
        this.ring(item);
        this.onFind(find);
        if (find.note) this.onLetter(find.note);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        this.giveBack(item);
        this.save();
      } else return;
      e.preventDefault();
    });
  }

  private listen() {
    const { canvas } = this;
    const reach = (at: Point, press: number) => {
      const far = this.hand ? Math.hypot(at.x - this.hand.x, at.y - this.hand.y) : 0;
      this.was ??= this.hand ?? at;
      this.hand = at;
      this.press = Math.max(this.press, press * Math.min(1, 0.15 + far * 26));
      if (this.pressed) this.drawn = Math.min(1, this.drawn + far * 9);
    };
    const leave = () => {
      this.pressed = false;
      this.hand = this.was = undefined;
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      this.sound.wake();
      canvas.setPointerCapture(e.pointerId);
      this.hand = this.was = undefined;
      this.pressed = true;
      reach(this.place(e), 1);
      this.press = 1;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.pressed || e.pointerType === 'mouse') reach(this.place(e), this.pressed ? 1 : 0.55);
    });
    canvas.addEventListener('pointerup', (e) => {
      this.sound.wake();
      if (e.pointerType === 'mouse') this.pressed = false;
      else leave();
    });
    canvas.addEventListener('pointercancel', leave);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('blur', leave);
    canvas.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.sound.wake();
      const from = this.hand ?? { x: this.wide / 2, y: 0.55 };
      this.pressed = true;
      reach({ x: clamp(from.x + step[0] * 0.025, 0, this.wide), y: clamp(from.y + step[1] * 0.025) }, 1);
    });
    canvas.addEventListener('keyup', () => (this.pressed = false));
    this.moon.addEventListener('input', () => {
      this.sound.wake();
      this.wanted = Number(this.moon.value) / 100;
    });
    this.moon.addEventListener('change', () => this.save());
  }

  // Drawing

  private fit() {
    const { canvas } = this;
    const [width, height] = [canvas.clientWidth || 1, canvas.clientHeight || 1];
    const scale = Math.min(1.5, devicePixelRatio) * this.detail;
    // Even numbers, because films need them.
    canvas.width = Math.max(2, Math.round((width * scale) / 2) * 2);
    canvas.height = Math.max(2, Math.round((height * scale) / 2) * 2);
    if (width === this.width && height === this.height) return;
    [this.width, this.height] = [width, height];
    this.bottom = 84 / height;
    this.renderer.fit(this.wide);
    const { style } = this.moon;
    const size = 2 * this.moonSize * height;
    style.setProperty('--moon', `${size}px`);
    style.left = `${MOON.across * width - size / 2}px`;
    style.top = `${(1 - MOON.high) * height - size / 2}px`;
    style.height = `${(MOON.high - MOON.low) * height + size}px`;
  }

  private swim(dt: number): Touch {
    const { fish, time, wide } = this;
    const from = { x: fish.x, y: fish.y };
    const [low, high] = [restingLevel(this.tide) + 0.14, 0.88];
    fish.way += (Math.sin(time * 0.7) * 1.3 + Math.sin(time * 1.9) * 0.9) * dt;
    if (fish.x < 0.1 || fish.x > wide - 0.1 || fish.y < low || fish.y > high) fish.way += Math.sin(Math.atan2((low + high) / 2 - fish.y, wide / 2 - fish.x) - fish.way) * dt * 4;
    fish.x += Math.cos(fish.way) * dt * 0.11;
    fish.y += Math.sin(fish.way) * dt * 0.11;
    return { from, to: { x: fish.x, y: fish.y }, press: 0.3 + 0.3 * Math.sin(time * 0.9) };
  }

  /** A crab wanders. Now and then it takes something with it. */
  private wander(item: Item, shore: Shore, dt: number) {
    const { find, walk } = item;
    if (!walk || item.held || item.went !== undefined || this.time - item.came < 4) return;
    const { wide } = this;
    const at = { x: find.x * wide, y: find.y };
    const keep = (to: Point): Point => ({ x: clamp(to.x, 0.1, wide - 0.1), y: clamp(to.y, this.bottom + 0.02, rest(shore, to.x) - 0.05) });
    if (!walk.to) {
      if ((walk.rest -= dt) > 0) return;
      const near = this.items.filter((other) => other !== item && !other.held && other.went === undefined && !KINDS[other.find.kind].floats && !KINDS[other.find.kind].walks)
        .find((other) => Math.hypot(other.find.x * wide - at.x, other.find.y - at.y) < 0.1);
      if (near && Math.random() < 0.6) walk.carries = near;
      const far = (Math.random() < 0.5 ? -1 : 1) * mix(0.12, 0.34, Math.random());
      walk.to = keep({ x: at.x + (at.x + far < 0.1 || at.x + far > wide - 0.1 ? -far : far), y: at.y + mix(-0.05, 0.05, Math.random()) });
    }
    const [dx, dy] = [walk.to.x - at.x, walk.to.y - at.y];
    const left = Math.hypot(dx, dy);
    const { carries } = walk;
    if (left < 0.006 || carries?.held || carries?.went !== undefined) {
      if (carries && !carries.held) this.putDown(carries);
      walk.to = walk.carries = undefined;
      walk.rest = mix(3, 11, Math.random());
      this.save();
      return;
    }
    const step = Math.min(left, dt * (carries ? 0.045 : 0.075));
    const move = { x: (dx / left) * step, y: (dy / left) * step };
    find.x += move.x / wide;
    find.y += move.y;
    if (carries) {
      carries.find.x += move.x / wide;
      carries.find.y += move.y;
    }
    const before = Math.floor(walk.stride * 2);
    walk.stride += step * 22;
    if (Math.floor(walk.stride * 2) !== before) {
      walk.foot *= -1;
      this.prints.push({ x: at.x, y: at.y + walk.foot * 0.028, size: 0.0026 });
    }
  }

  private lying(item: Item, shore: Shore, dt: number): Lying | undefined {
    const { find, button } = item;
    const { x, y } = find;
    const came = this.time - item.came;
    if (came < 0) {
      button.hidden = true;
      return;
    }
    button.hidden = false;
    const water = edge(shore, x * this.wide);
    const wet = y > water + (item.wet ? -0.004 : 0.004);
    const floats = KINDS[find.kind].floats && y > water + AFLOAT;
    if (floats && !item.held && shore.phase > delay(x) / PERIOD && item.rung !== this.wave) {
      if (item.rung !== undefined && !this.hush) this.ring(item, 0.55);
      item.rung = this.wave;
    }
    // The water reaches it, and it rings.
    if (wet && !item.wet && !floats && !this.hush && !item.held && item.went === undefined && came > 3) {
      this.ring(item, clamp(0.45 + (y - rest(shore, x * this.wide)) * -4, 0.45, 1));
      this.splash = { x: x * this.wide, y, power: 0.55 };
    }
    item.wet = wet;
    const arriving = 1 - ease(0, 2.6, came);
    const leaving = item.went === undefined ? 0 : ease(0, 2.4, this.time - item.went);
    item.lift += ((item.held ? 1 : 0) - item.lift) * Math.min(1, dt * 14);
    item.rock *= Math.exp(-dt * 4.5);
    const half = sizeOf(find) * clamp(620 / this.height, 0.75, 1.15);
    const at = y + arriving * 0.16 + leaving * 0.16;
    const px = Math.max(44, half * 1.7 * this.height);
    button.style.width = button.style.height = `${px}px`;
    button.style.translate = `${x * this.width - px / 2}px ${(1 - at) * this.height - px / 2}px`;
    return {
      look: item.looks[Math.floor((item.walk?.stride ?? 0) * 4) % item.looks.length], x: x * this.wide, y: at, half: half * (1 + item.lift * 0.12), lift: item.lift,
      rock: (floats && !this.calm.matches ? 0.09 * Math.sin(this.time * 1.7 + x * 9) : 0) + arriving * 1.8 + leaving * 1.3 + (this.calm.matches ? 0 : Math.sin(this.time * 32) * item.rock * 0.11),
      under: floats ? 0 : (1 - item.lift) * clamp((at - water) * 16), seen: (1 - leaving) * ease(0, 0.5, came),
    };
  }

  frame(dt: number) {
    const { sound } = this;
    const pace = this.calm.matches ? 0.45 : 1;
    this.time += dt * pace;
    const sky = this.weather.frame(dt, this.calm.matches);
    this.wind = sky.wind;
    this.tide += (this.wanted - this.tide) * Math.min(1, dt * 1.1);
    const wave = Math.floor(this.time / PERIOD);
    if (wave !== this.wave) {
      this.wave = wave;
      sound.wave(wave, reachOf(wave) * 4.6);
      if (wave % 2) this.bring();
    }
    if (this.bigFrom >= 0 && bigIsOver(this.time - this.bigFrom)) this.bigFrom = -1;
    const { shore } = this;

    this.prints = [];
    for (const item of this.items) this.wander(item, shore, dt);
    const { hand } = this;
    const flock = this.birds.frame(dt * pace, shore, hand);
    const finds = this.items.map((item) => this.lying(item, shore, dt)).filter((f) => f !== undefined);
    this.items = this.items.filter((item) => {
      const over = item.went !== undefined && this.time - item.went > 2.4;
      if (over) item.looks.forEach((look) => this.renderer.forget(look));
      return !over;
    });

    this.owed = Math.min(5, this.owed + dt * 60 * pace);
    const turns = Math.floor(this.owed);
    this.owed -= turns;
    const touch = hand && { from: this.was ?? hand, to: hand };
    const inWater = !!hand && hand.y > edge(shore, hand.x);
    this.last = {
      shore, dt, turns,
      stir: touch && { ...touch, press: this.press },
      draw: touch && this.pressed ? { ...touch, press: 1 } : undefined,
      fish: this.swim(turns / 60), splash: this.splash, finds: [...finds, ...flock.lying], sky, prints: [...flock.prints, ...this.prints],
      moon: { x: MOON.across * this.wide, y: mix(MOON.low, MOON.high, this.wanted), size: this.moonSize, phase: this.phase },
    };
    this.renderer.draw(this.last);
    sound.level('sea', 0.5 + 0.25 * sky.wind);
    sound.level('rain', sky.rain * 0.55);
    sound.level('wind', sky.wind * 0.42);
    sound.level('water', inWater ? this.press * 1.1 : 0, 0.85 + this.press * 0.3);
    sound.level('sand', !inWater ? this.drawn * 0.9 : 0, 0.9 + this.drawn * 0.25);
    if (turns) {
      this.was = hand;
      this.splash = undefined;
      this.press *= Math.exp(-turns / 7);
    }
    this.drawn *= Math.exp(-dt * 9);

    // Draw fewer dots when pictures come slowly.
    this.slow = mix(this.slow, dt, 0.06);
    if (this.slow > 0.03 && this.detail > 0.4 && !this.steady) {
      this.detail *= 0.8;
      this.slow = 0.016;
      this.fit();
    }
  }
}
