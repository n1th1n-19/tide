import { mix } from './math';

// Where the water ends. Everything is measured in screen heights, up from the bottom, with the sea above and the sand below.
// The waves run up the sand from left to right, so that the things lying there ring one after another.

/** Seconds from one wave to the next. */
export const PERIOD = 7;
/** Seconds a wave takes to cross the page. */
const SWEEP = 2.8;
/** Seconds a big wave lasts. */
const BIG = 6;
const TALLEST = 0.2;

/** The numbers that describe the shore at one moment, for the shaders too. */
export interface Shore {
  /** Where the water would rest. */
  level: number;
  /** Seconds, for the slow swaying. */
  time: number;
  /** How far the present wave has come, from 0 to 1, and how high it and the one before reach. */
  phase: number;
  reach: number;
  before: number;
  /** Seconds since a big wave was sent, or -1. */
  big: number;
  wide: number;
}

export const restingLevel = (tide: number) => mix(0.5, 0.2, tide);

/** Every third wave is a large one. */
export function reachOf(wave: number): number {
  const luck = Math.abs(Math.sin(wave * 91.7) * 43758.5) % 1;
  return (((wave % 3) + 3) % 3 === 2 ? 0.125 : 0.06) + luck * 0.03;
}

/** When the wave arrives, in seconds after it reached the left side. `across` goes from 0 to 1. */
export const delay = (across: number) => SWEEP * across + 0.12 * Math.sin(across * 9);

/** Water runs up quickly and drains slowly. */
function run(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return u < 0.26 ? Math.sin((u / 0.26) * Math.PI * 0.5) : Math.cos(((u - 0.26) / 0.74) * Math.PI * 0.5) ** 2;
}

export const rest = ({ level, time }: Shore, x: number) => level + 0.022 * Math.sin(x * 2.1 + 1) + 0.009 * Math.sin(x * 5.3) + 0.006 * Math.sin(time * 0.5 + x * 0.8);

/** Where the water ends at `x`. */
export function edge(shore: Shore, x: number): number {
  const across = x / shore.wide;
  const u = shore.phase - delay(across) / PERIOD;
  const small = u > 0 ? shore.reach * run(u) : shore.before * run(u + 1);
  const large = shore.big < 0 ? 0 : TALLEST * run((shore.big - delay(across)) / BIG);
  return rest(shore, x) - Math.max(small, large);
}

export const bigIsOver = (seconds: number) => seconds > BIG + SWEEP;

/** The same sums for the shaders. */
export const SHORE_GLSL = `
uniform float level, time, phase, reach, before, big, wide;
float run(float u) { return u <= 0. || u >= 1. ? 0. : u < .26 ? sin(u / .26 * 1.5707963) : pow(cos((u - .26) / .74 * 1.5707963), 2.); }
float restAt(float x) { return level + .022 * sin(x * 2.1 + 1.) + .009 * sin(x * 5.3) + .006 * sin(time * .5 + x * .8); }
float edge(float x) {
  float across = x / wide, late = ${SWEEP.toFixed(2)} * across + .12 * sin(across * 9.), u = phase - late / ${PERIOD.toFixed(1)};
  float small = u > 0. ? reach * run(u) : before * run(u + 1.), large = big < 0. ? 0. : ${TALLEST} * run((big - late) / ${BIG.toFixed(1)});
  return restAt(x) - max(small, large);
}`;
