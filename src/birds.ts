import { clamp, mix } from './math';
import type { Lying, Point, Renderer } from './renderer';
import { edge, type Shore } from './shore';

export interface Print extends Point {
  size: number;
}
interface Bird extends Point {
  heading: number;
  speed: number;
  /** How far from the water it likes to be. */
  gap: number;
  /** Seconds until it stops to look for food, or below 0, until it goes on. */
  pause: number;
  stride: number;
  foot: number;
  flies: boolean;
}

const POSES = 4;
const [WALKING, FLYING] = [20, 21];
const turnTo = (from: number, to: number, most: number) => from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);

/** Oystercatchers. They follow the edge of the water, and run from every wave. */
export class Birds {
  onCall = (_across: number) => {};
  private birds: Bird[] = [];
  private looks: WebGLTexture[] = [];
  private way = 1;
  private next = 16;
  private callIn = 3;
  private readonly renderer: Renderer;

  constructor(renderer: Renderer) {
    this.renderer = renderer;
  }

  get here() {
    return this.birds.length;
  }

  /** Come now, not later. */
  hurry() {
    if (!this.birds.length) this.next = 0;
  }

  private land(shore: Shore) {
    this.way = Math.random() < 0.5 ? 1 : -1;
    for (const look of this.looks) this.renderer.forget(look);
    const turn = (-this.way * Math.PI) / 2;
    this.looks = [WALKING, FLYING].flatMap((kind) => Array.from({ length: POSES }, (_, i) => this.renderer.portrait(kind, 1, turn, i / POSES)));
    const count = shore.wide < 0.8 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const x = this.way > 0 ? -0.08 - i * 0.13 : shore.wide + 0.08 + i * 0.13;
      this.birds.push({ x, y: edge(shore, x) - 0.05, heading: this.way > 0 ? 0 : Math.PI, speed: 0, gap: 0.03 + i * 0.014, pause: mix(1, 4, Math.random()), stride: 0, foot: 1, flies: false });
    }
    this.callIn = 2;
  }

  /** Everyone up. */
  scare() {
    if (!this.birds.some((bird) => !bird.flies)) return;
    this.callIn = 0;
    for (const bird of this.birds) bird.flies = true;
  }

  frame(dt: number, shore: Shore, danger?: Point): { lying: Lying[]; prints: Print[] } {
    const { birds, way } = this;
    if (!birds.length && (this.next -= dt) < 0) {
      this.next = mix(40, 80, Math.random());
      this.land(shore);
    }
    if (danger && birds.some((bird) => Math.hypot(bird.x - danger.x, bird.y - danger.y) < 0.13)) this.scare();
    if (birds.length && (this.callIn -= dt) < 0) {
      this.callIn = birds[0].flies ? 0.55 : mix(6, 13, Math.random());
      this.onCall(clamp(birds[0].x / shore.wide));
    }
    const prints: Print[] = [];
    for (const bird of birds) {
      const { x } = bird;
      if (bird.flies) {
        bird.speed = mix(bird.speed, 0.55, 1 - Math.exp(-dt * 3));
        bird.heading = turnTo(bird.heading, way > 0 ? 0.75 : Math.PI - 0.75, dt * 1.6);
        bird.stride += dt * 3.2;
      } else {
        const room = edge(shore, x) - bird.gap - bird.y;
        const flees = room < -0.012;
        bird.pause -= dt;
        if (bird.pause < -1.1) bird.pause = mix(1.5, 5, Math.random());
        const standing = bird.pause < 0 && !flees;
        const along = standing ? 0 : 0.085;
        const across = standing && Math.abs(room) < 0.05 ? 0 : clamp(room * 5, -0.3, 0.12);
        const speed = Math.hypot(along, across);
        bird.speed = mix(bird.speed, speed, 1 - Math.exp(-dt * 12));
        if (speed > 0.01) bird.heading = turnTo(bird.heading, Math.atan2(across, along * way), dt * 9);
        const before = Math.floor(bird.stride * 2);
        bird.stride += bird.speed * dt * 24;
        if (Math.floor(bird.stride * 2) !== before) {
          bird.foot *= -1;
          prints.push({ x: x + Math.sin(bird.heading) * 0.0045 * bird.foot, y: bird.y - Math.cos(bird.heading) * 0.0045 * bird.foot, size: 0.0034 });
        }
      }
      bird.x += Math.cos(bird.heading) * bird.speed * dt;
      bird.y += Math.sin(bird.heading) * bird.speed * dt;
    }
    this.birds = birds.filter(({ x, y }) => (way > 0 ? x < shore.wide + 0.15 : x > -0.15) && y < 1.15 && y > -0.2);

    const lying = this.birds.map((bird): Lying => {
      const pose = Math.floor((((bird.stride % 1) + 1) % 1) * POSES);
      const pecks = !bird.flies && bird.pause < 0 ? Math.max(0, Math.sin(bird.pause * 11)) : 0;
      return {
        look: this.looks[pose + (bird.flies ? POSES : 0)], x: bird.x + Math.cos(bird.heading) * pecks * 0.006, y: bird.y + Math.sin(bird.heading) * pecks * 0.006,
        half: bird.flies ? 0.09 : 0.062 * (1 - pecks * 0.05), lift: bird.flies ? 1.6 : 0, rock: -(bird.heading - Math.PI / 2 + (way * Math.PI) / 2), under: 0, seen: 1,
      };
    });
    return { lying, prints };
  }
}
