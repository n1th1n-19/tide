import { readFind, type Find } from './finds';

/** What rang, and when. */
export interface Tune {
  players: Find[];
  /** Milliseconds from the start, which player, and how loud from 0 to 100. */
  notes: [number, number, number][];
}

const KEY = 'tide-tune';
/** Milliseconds. */
export const LONGEST = 60_000;
const MOST = 800;

export function readTune(from: unknown): Tune | undefined {
  const { players, notes } = (from ?? {}) as Partial<Record<keyof Tune, unknown>>;
  if (!Array.isArray(players) || !Array.isArray(notes) || !notes.length || notes.length > MOST || players.length > 60) return;
  const finds = players.map(readFind);
  if (finds.some((find) => !find)) return;
  let last = 0;
  for (const note of notes as unknown[]) {
    if (!Array.isArray(note) || note.length !== 3 || !note.every((n) => Number.isInteger(n) && n >= 0)) return;
    const [ms, who, loud] = note as Tune['notes'][number];
    if (ms < last || ms > LONGEST || who >= finds.length || loud > 100) return;
    last = ms;
  }
  return { players: finds as Find[], notes: notes as Tune['notes'] };
}

export function savedTune(): Tune | undefined {
  try {
    return readTune(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return undefined;
  }
}
export function saveTune(tune: Tune) {
  try {
    localStorage.setItem(KEY, JSON.stringify(tune));
  } catch {
    // It lasts until the page closes.
  }
}

/** Writes down everything that rings. */
export class Recorder {
  private readonly tune: Tune = { players: [], notes: [] };
  private readonly from = performance.now();

  get seconds() {
    return (performance.now() - this.from) / 1000;
  }
  get full() {
    return this.seconds * 1000 >= LONGEST || this.tune.notes.length >= MOST;
  }

  hear(find: Find, power: number) {
    const { players, notes } = this.tune;
    if (this.full) return;
    // The same thing sounds from another place once it has been moved.
    let who = players.findIndex((p) => p.kind === find.kind && p.seed === find.seed && Math.abs(p.x - find.x) < 0.02);
    if (who < 0) {
      if (players.length >= 60) return;
      who = players.push({ ...find }) - 1;
    }
    notes.push([Math.round(this.seconds * 1000), who, Math.round(Math.min(1, power) * 100)]);
  }

  /** The tune, starting with its first note, or nothing if nothing rang. */
  stop(): Tune | undefined {
    const { players, notes } = this.tune;
    if (!notes.length) return;
    const lead = notes[0][0];
    return { players, notes: notes.map(([ms, who, loud]) => [ms - lead, who, loud]) };
  }
}

/** Plays a tune back. Call frame() for every picture. */
export class Playback {
  private at = 0;
  private readonly from = performance.now() + 250;
  private readonly tune: Tune;
  private readonly ring: (find: Find, power: number) => void;

  constructor(tune: Tune, ring: (find: Find, power: number) => void) {
    this.tune = tune;
    this.ring = ring;
  }

  /** Returns false when it is over. */
  frame(): boolean {
    const { players, notes } = this.tune;
    const now = performance.now() - this.from;
    for (; this.at < notes.length && notes[this.at][0] <= now; this.at++) this.ring(players[notes[this.at][1]], notes[this.at][2] / 100);
    return this.at < notes.length || now < notes[notes.length - 1][0] + 1500;
  }
}
