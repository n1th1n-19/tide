import beach from './beach.frag.glsl?raw';
import type { Print } from './birds';
import find from './find.frag.glsl?raw';
import noise from './noise.glsl?raw';
import sand from './sand.frag.glsl?raw';
import { SHORE_GLSL, type Shore } from './shore';
import thing from './thing.glsl?raw';
import water from './water.frag.glsl?raw';
import type { Sky } from './weather';

const HEAD = '#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n';
const COVER = `${HEAD}void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const [THING, THING_PAINT] = thing.split('//---');
/** Rows of the moving water, and of the sand, which needs finer lines. */
const WATER = 300;
const SAND = 760;
const SPRITE = 320;

export interface Point {
  x: number;
  y: number;
}
export interface Touch {
  from: Point;
  to: Point;
  /** How hard, from 0 to 1. */
  press: number;
}
/** A find, as it lies on the page. */
export interface Lying {
  look: WebGLTexture;
  x: number;
  y: number;
  /** Half its size. */
  half: number;
  lift: number;
  rock: number;
  under: number;
  seen: number;
}
export interface Scene {
  shore: Shore;
  /** Seconds since the last picture. */
  dt: number;
  /** Turns of the water, 60 to a second. */
  turns: number;
  stir?: Touch;
  draw?: Touch;
  fish: Touch;
  splash?: { x: number; y: number; power: number };
  moon: { x: number; y: number; size: number; phase: number };
  finds: readonly Lying[];
  sky: Readonly<Sky>;
  /** Footprints made since the last picture. Eight at most. */
  prints: readonly Print[];
}

class Program {
  readonly id: WebGLProgram;
  private readonly gl: WebGL2RenderingContext;
  private readonly places = new Map<string, WebGLUniformLocation | null>();

  constructor(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
    this.gl = gl;
    this.id = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      gl.attachShader(this.id, shader);
    }
    gl.linkProgram(this.id);
  }

  use() {
    this.gl.useProgram(this.id);
    return this;
  }

  private place(name: string) {
    if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.id, name));
    return this.places.get(name)!;
  }

  set(name: string, ...v: number[]) {
    const { gl } = this;
    const at = this.place(name);
    if (v.length === 1) gl.uniform1f(at, v[0]);
    else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]);
    else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
    return this;
  }

  /** Up to eight places, and how large each is. */
  places8(name: string, prints: readonly Print[]) {
    this.gl.uniform3fv(this.place(`${name}[0]`), Array.from({ length: 8 }, (_, i) => prints[i]).flatMap((p) => (p ? [p.x, p.y, p.size] : [0, 0, 0])));
    return this;
  }

  setAll(values: Shore) {
    for (const [name, v] of Object.entries(values)) this.set(name, v);
    return this;
  }

  image(name: string, unit: number, texture: WebGLTexture) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(this.place(name), unit);
    return this;
  }
}

/** A picture that is worked out from the one before it. */
interface Pair {
  width: number;
  height: number;
  now: { texture: WebGLTexture; frame: WebGLFramebuffer };
  next: { texture: WebGLTexture; frame: WebGLFramebuffer };
}

const AWAY: Touch = { from: { x: -9, y: -9 }, to: { x: -9, y: -9 }, press: 0 };

export class Renderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly canvas: HTMLCanvasElement;
  private readonly programs: Record<'water' | 'sand' | 'beach' | 'find' | 'thing', Program>;
  private pairs?: { water: Pair; sand: Pair };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) throw new Error('WebGL 2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('No room for the water');
    this.gl = gl;
    const shared = HEAD + noise + SHORE_GLSL;
    this.programs = {
      water: new Program(gl, COVER, shared + water),
      sand: new Program(gl, COVER, shared + sand),
      beach: new Program(gl, COVER, shared + beach),
      find: new Program(gl, COVER, HEAD + noise + find.replace('precision highp float;', '')),
      thing: new Program(gl, HEAD + THING, HEAD + THING_PAINT),
    };
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private texture(width: number, height: number, exact: boolean) {
    const { gl } = this;
    const texture = gl.createTexture();
    const frame = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, exact ? 1 : 5, exact ? gl.RGBA16F : gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, exact ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, frame };
  }

  /** Make the water and the sand anew for a page that is `wide` times as wide as it is high. */
  fit(wide: number) {
    const { gl } = this;
    for (const pair of Object.values(this.pairs ?? {}) as Pair[])
      for (const { texture, frame } of [pair.now, pair.next]) {
        gl.deleteTexture(texture);
        gl.deleteFramebuffer(frame);
      }
    const pair = (height: number): Pair => {
      const width = Math.max(1, Math.round(height * wide));
      return { width, height, now: this.texture(width, height, true), next: this.texture(width, height, true) };
    };
    this.pairs = { water: pair(WATER), sand: pair(SAND) };
  }

  private step(pair: Pair, program: Program) {
    const { gl } = this;
    program.image('was', 0, pair.now.texture).set('size', pair.width, pair.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pair.next.frame);
    gl.viewport(0, 0, pair.width, pair.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [pair.now, pair.next] = [pair.next, pair.now];
  }

  /** Paint a thing from the sea once, to be laid on the beach many times. */
  portrait(kind: number, seed: number, turn: number, pose = 0): WebGLTexture {
    const { gl } = this;
    const { texture, frame } = this.texture(SPRITE, SPRITE, false);
    this.programs.find.use().set('pose', pose).set('kind', kind).set('seed', seed).set('turn', turn).set('size', SPRITE, SPRITE);
    gl.viewport(0, 0, SPRITE, SPRITE);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    return texture;
  }

  /** The same, as a picture for the page. */
  picture(kind: number, seed: number, turn: number, pose = 0): HTMLCanvasElement {
    const { gl } = this;
    const look = this.portrait(kind, seed, turn, pose);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, look, 0);
    const dots = new Uint8Array(SPRITE * SPRITE * 4);
    gl.readPixels(0, 0, SPRITE, SPRITE, gl.RGBA, gl.UNSIGNED_BYTE, dots);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    this.forget(look);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SPRITE;
    const image = new ImageData(SPRITE, SPRITE);
    for (let i = 0; i < dots.length; i += 4) {
      // The first row here is the lowest, and the colours were multiplied by their alpha.
      const to = (SPRITE - 1 - Math.floor(i / 4 / SPRITE)) * SPRITE * 4 + (i % (SPRITE * 4));
      const alpha = dots[i + 3];
      for (let c = 0; c < 3; c++) image.data[to + c] = alpha ? (dots[i + c] * 255) / alpha : 0;
      image.data[to + 3] = alpha;
    }
    canvas.getContext('2d')!.putImageData(image, 0, 0);
    return canvas;
  }

  forget(look: WebGLTexture) {
    this.gl.deleteTexture(look);
  }

  draw({ shore, dt, turns, stir = AWAY, draw = AWAY, fish, splash, moon, finds, sky, prints }: Scene) {
    const { gl, canvas, pairs } = this;
    if (!pairs) return;
    const line = ({ from, to }: Touch) => [from.x, from.y, to.x, to.y] as const;
    const water = this.programs.water.use().setAll(shore).set('hand', ...line(stir)).set('fish', ...line(fish)).set('swim', fish.press);
    for (let i = 0; i < turns; i++) {
      // A touch counts once, however many turns there are.
      water.set('press', i ? 0 : stir.press).set('rain', i ? 0 : sky.rain).set('drop', splash?.x ?? -9, splash?.y ?? -9, i ? 0 : (splash?.power ?? 0));
      this.step(pairs.water, water);
    }
    this.step(pairs.sand, this.programs.sand.use().setAll(shore).set('hand', ...line(draw)).set('press', draw.press).set('dt', dt).set('rain', sky.rain).places8('prints', prints));

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    this.programs.beach.use().setAll(shore).image('water', 0, pairs.water.now.texture).image('sand', 1, pairs.sand.now.texture)
      .set('size', canvas.width, canvas.height).set('moon', moon.x, moon.y, moon.size).set('full', moon.phase).set('rain', sky.rain).set('wind', sky.wind).set('flash', sky.flash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    this.programs.thing.use().set('wide', shore.wide);
    for (const { look, x, y, half, lift, rock, under, seen } of finds) {
      this.programs.thing.image('look', 0, look).set('place', x, y, half, lift).set('rock', rock).set('under', under).set('seen', seen);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
  }
}
