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
  /** How often the sea brings one. */
  often: number;
  /** What the collection says about it. */
  about: string;
  walks?: boolean;
  floats?: boolean;
}

// The shader knows these by number, and so does a saved beach. Only ever add to the end.
export const KINDS: readonly Kind[] = [
  { name: 'Scallop shell', sounds: 'It shimmers.', half: 0.06, plain: ['shell0', 'shell1', 'shell2'], volume: 0.5, often: 10, about: 'Scallops swim by clapping their two halves together.' },
  { name: 'Whelk', sounds: 'It sounds like a horn.', half: 0.072, tuned: { name: 'conch', hits: [58, 63], notes: [55, 57, 60, 62, 64] }, volume: 0.34, often: 8, about: 'A whelk adds to its house as it grows, always turning the same way.' },
  { name: 'Sea glass', sounds: 'It rings.', half: 0.05, tuned: { name: 'glass', hits: [81, 96], notes: [76, 79, 81, 84, 86, 88, 91, 93, 96] }, volume: 0.42, often: 10, about: 'A broken bottle, after some thirty years of being rolled about.' },
  { name: 'Driftwood', sounds: 'It knocks.', half: 0.082, tuned: { name: 'wood', hits: [62, 70], notes: [55, 57, 60, 62, 64, 67, 69, 72] }, volume: 0.75, often: 8, about: 'It may have floated for years before it came to rest here.' },
  { name: 'Beach stone', sounds: 'It clacks.', half: 0.05, plain: ['stone0', 'stone1', 'stone2'], volume: 0.5, often: 9, about: 'Every white line was once a crack that filled with quartz.' },
  { name: 'Crab', sounds: 'It clicks its claws, and it may borrow your shells.', half: 0.07, plain: ['claw0', 'claw1'], volume: 0.5, often: 4, about: 'It walks sideways because its knees bend that way.', walks: true },
  { name: 'Bell buoy', sounds: 'It tolls. Let it float, and every wave will ring it.', half: 0.062, tuned: { name: 'bell', hits: [94], notes: [77, 79, 82, 84, 86] }, volume: 0.42, often: 3, about: 'Its bell needs nobody. The sea does the ringing.', floats: true },
  { name: 'Starfish', sounds: 'It sings, thin and high.', half: 0.066, tuned: { name: 'cymbal', hits: [107], notes: [91, 93, 96, 98, 100, 103] }, volume: 0.16, often: 7, about: 'If it loses an arm, it grows a new one.' },
  { name: 'Bottle', sounds: 'It hums.', half: 0.085, tuned: { name: 'bottle', hits: [56], notes: [50, 52, 55, 57, 60, 62] }, volume: 0.5, often: 5, about: 'The wind plays it the way you would, across the top.' },
  { name: 'Sand dollar', sounds: 'It chimes.', half: 0.056, plain: ['chime'], volume: 0.3, often: 1, about: 'A flat sea urchin. The flower on its back is where it breathed.' },
  { name: 'Ammonite', sounds: 'It rings for a long time.', half: 0.064, plain: ['triangle'], volume: 0.34, often: 0.8, about: 'It has been stone since the time of the dinosaurs.' },
  { name: 'Oyster with a pearl', sounds: 'It drips.', half: 0.062, plain: ['drop0', 'drop1'], volume: 0.6, often: 0.6, about: 'Very few wild oysters have one.' },
  { name: 'Letter in a bottle', sounds: 'It hums.', half: 0.085, tuned: { name: 'bottle', hits: [56], notes: [48, 53] }, volume: 0.5, often: 0, about: 'Somebody sent you this.' },
];
export const LETTER = 12;
/** Letters in one letter. */
const WORDS = 280;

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
  /** What somebody wrote, if it is a letter. */
  note?: string;
}

/** How many sounds a kind has to choose from. */
const voices = ({ tuned, plain }: Kind) => (tuned?.notes ?? plain!).length;

/** Something new from the sea. Not the same as what came last, and only one crab and one buoy at a time. */
export function washUp(x: number, y: number, lying: readonly Find[] = []): Find {
  const others = KINDS.map((_, i) => i).filter((i) => i !== lying.at(-1)?.kind && !((KINDS[i].walks || KINDS[i].floats) && lying.some((f) => f.kind === i)));
  let luck = Math.random() * others.reduce((sum, i) => sum + KINDS[i].often, 0);
  const kind = others.find((i) => (luck -= KINDS[i].often) < 0) ?? 0;
  const lies = KINDS[kind].name === 'Driftwood' || KINDS[kind].walks ? (Math.random() - 0.5) * 0.9 : Math.random() * Math.PI * 2;
  return { kind, seed: Math.random() * 40, turn: lies, voice: Math.floor(Math.random() * voices(KINDS[kind])), x, y };
}

/** Large ones sound low and small ones high. */
export function sizeOf({ kind, voice }: Find): number {
  const { half, tuned } = KINDS[kind];
  return tuned ? half * (1.18 - (0.36 * voice) / (tuned.notes.length - 1)) : half * (0.94 + voice * 0.06);
}

/** Read a find that was saved earlier, or nothing if it is damaged. */
export function readFind(from: unknown): Find | undefined {
  if (typeof from !== 'object' || from === null) return;
  const { kind, seed, turn, voice, x, y, note } = from as Record<keyof Find, unknown>;
  const within = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && v >= lo && v <= hi;
  const place = (v: unknown, count: number): v is number => within(v, 0, count - 1) && Number.isInteger(v);
  if (!place(kind, KINDS.length) || !place(voice, voices(KINDS[kind]))) return;
  if (!within(seed, 0, 40) || !within(turn, -7, 7) || !within(x, 0, 1) || !within(y, 0, 1)) return;
  if (kind !== LETTER) return { kind, seed, turn, voice, x, y };
  return typeof note === 'string' && note && note.length <= WORDS ? { kind, seed, turn, voice, x, y, note } : undefined;
}
