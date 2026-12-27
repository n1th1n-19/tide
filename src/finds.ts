export interface Kind {
  name: string;
  /** What it does to the ear. */
  sounds: string;
  /** Half its size, in screen heights. */
  half: number;
  /** Recordings with a note, by MIDI number. The nearest one is shifted to the note that is wanted. */
  tuned?: { name: string; hits: readonly number[]; notes: readonly number[] };
  /** Recordings without one. */
  plain?: readonly string[];
  volume: number;
}

// The shader knows these by number, and so does a saved beach. Only ever add to the end.
export const KINDS: readonly Kind[] = [
  { name: 'Scallop shell', sounds: 'It shimmers.', half: 0.06, plain: ['shell0', 'shell1', 'shell2'], volume: 0.5 },
  { name: 'Whelk', sounds: 'It sounds like a horn.', half: 0.072, tuned: { name: 'conch', hits: [58, 63], notes: [55, 57, 60, 62, 64] }, volume: 0.34 },
  { name: 'Sea glass', sounds: 'It rings.', half: 0.05, tuned: { name: 'glass', hits: [81, 96], notes: [76, 79, 81, 84, 86, 88, 91, 93, 96] }, volume: 0.42 },
  { name: 'Driftwood', sounds: 'It knocks.', half: 0.082, tuned: { name: 'wood', hits: [62, 70], notes: [55, 57, 60, 62, 64, 67, 69, 72] }, volume: 0.75 },
  { name: 'Beach stone', sounds: 'It clacks.', half: 0.05, plain: ['stone0', 'stone1', 'stone2'], volume: 0.5 },
];

export interface Find {
  kind: number;
  /** Decides its shape and colours, from 0 to 40. */
  seed: number;
  turn: number;
  /** Which of its kind's notes or recordings it has. */
  voice: number;
  /** Across the page, from 0 to 1. */
  x: number;
  /** Up the page, from 0 to 1. */
  y: number;
}

/** How many sounds a kind has to choose from. */
const voices = ({ tuned, plain }: Kind) => (tuned?.notes ?? plain!).length;

/** Something new from the sea, not the same as what came last. */
export function washUp(x: number, y: number, last?: number): Find {
  const others = KINDS.map((_, i) => i).filter((i) => i !== last);
  const kind = others[Math.floor(Math.random() * others.length)];
  return { kind, seed: Math.random() * 40, turn: KINDS[kind].name === 'Driftwood' ? (Math.random() - 0.5) * 0.9 : Math.random() * Math.PI * 2, voice: Math.floor(Math.random() * voices(KINDS[kind])), x, y };
}

/** Large ones sound low and small ones high. */
export function sizeOf({ kind, voice }: Find): number {
  const { half, tuned } = KINDS[kind];
  return tuned ? half * (1.18 - (0.36 * voice) / (tuned.notes.length - 1)) : half * (0.94 + voice * 0.06);
}

/** Read a find that was saved earlier, or nothing if it is damaged. */
export function readFind(from: unknown): Find | undefined {
  if (typeof from !== 'object' || from === null) return;
  const { kind, seed, turn, voice, x, y } = from as Record<keyof Find, unknown>;
  const within = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && v >= lo && v <= hi;
  const place = (v: unknown, count: number): v is number => within(v, 0, count - 1) && Number.isInteger(v);
  if (!place(kind, KINDS.length) || !place(voice, voices(KINDS[kind]))) return;
  if (!within(seed, 0, 40) || !within(turn, -7, 7) || !within(x, 0, 1) || !within(y, 0, 1)) return;
  return { kind, seed, turn, voice, x, y };
}
