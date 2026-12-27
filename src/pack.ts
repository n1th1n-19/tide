import { LETTER, readFind, type Find } from './finds';
import { readTune, type Tune } from './tune';
import { SKIES } from './weather';

// A beach or a letter, made small enough to travel inside a link. There is no server: the link holds everything.
const VERSION = 1;

/** Everything on a beach that somebody sends. */
export interface Parcel {
  finds: Find[];
  tide: number;
  sky: number;
  tune?: Tune;
}

class Writer {
  private readonly bytes: number[] = [];
  /** A whole number, 0 or more. */
  add(...numbers: number[]) {
    for (let n of numbers) {
      for (; n > 127; n = Math.floor(n / 128)) this.bytes.push((n % 128) + 128);
      this.bytes.push(n);
    }
  }
  get text() {
    return btoa(this.bytes.map((b) => String.fromCharCode(b)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  }
}

class Reader {
  private readonly bytes: string;
  private at = 0;
  constructor(text: string) {
    this.bytes = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  }
  next(): number {
    let n = 0;
    for (let scale = 1; ; scale *= 128) {
      if (this.at >= this.bytes.length || scale > 2 ** 28) throw new Error('This link is cut short');
      const byte = this.bytes.charCodeAt(this.at++);
      n += (byte % 128) * scale;
      if (byte < 128) return n;
    }
  }
  /** Read a list, refusing one that is too long to be real. */
  list<T>(most: number, read: () => T): T[] {
    const n = this.next();
    if (n > most) throw new Error('This link is damaged');
    return Array.from({ length: n }, read);
  }
}

const fine = (v: number) => Math.round(v * 1000);
const ROUND = Math.PI * 2;

function writeFinds(to: Writer, finds: readonly Find[]) {
  // A letter is for whoever got it, so it does not travel on with the beach.
  const open = finds.filter((find) => find.kind !== LETTER);
  to.add(open.length);
  for (const { kind, seed, turn, voice, x, y } of open) to.add(kind, fine(seed), fine(((turn % ROUND) + ROUND) % ROUND), voice, fine(x), fine(y));
}
function takeFinds(from: Reader, most: number): Find[] {
  return from.list(most, () => {
    const [kind, seed, turn, voice, x, y] = Array.from({ length: 6 }, () => from.next());
    const find = readFind({ kind, seed: seed / 1000, turn: turn / 1000, voice, x: x / 1000, y: y / 1000 });
    if (!find || find.kind === LETTER) throw new Error('This link is damaged');
    return find;
  });
}

export function packBeach({ finds, tide, sky, tune }: Parcel): string {
  const to = new Writer();
  to.add(VERSION, Math.round(tide * 100), sky);
  writeFinds(to, finds);
  to.add(tune?.notes.length ?? 0);
  if (tune) {
    let last = 0;
    for (const [ms, who, loud] of tune.notes) {
      to.add(ms - last, who, loud);
      last = ms;
    }
    writeFinds(to, tune.players);
  }
  return to.text;
}

export function packLetter(words: string): string {
  const to = new Writer();
  const bytes = new TextEncoder().encode(words);
  to.add(VERSION, bytes.length, ...bytes);
  return to.text;
}

/** Open the end of a link, `#beach=...` or `#letter=...`. Undefined if it holds neither, 'damaged' if it cannot be read. */
export function unpack(hash: string): { beach: Parcel } | { letter: string } | 'damaged' | undefined {
  const [, kind, text] = /^#(beach|letter)=(.*)$/.exec(hash) ?? [];
  if (!kind) return;
  try {
    const from = new Reader(text);
    if (from.next() !== VERSION) return 'damaged';
    if (kind === 'letter') {
      const words = tidy(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(from.list(MOST_WORDS * 4, () => from.next()))));
      return words ? { letter: words } : 'damaged';
    }
    const [tide, sky] = [from.next() / 100, from.next()];
    if (tide > 1 || sky >= SKIES.length) return 'damaged';
    const finds = takeFinds(from, 12);
    let ms = 0;
    const notes = from.list(800, () => [(ms += from.next()), from.next(), from.next()]);
    const tune = notes.length ? readTune({ notes, players: takeFinds(from, 60) }) : undefined;
    return notes.length && !tune ? 'damaged' : { beach: { finds, tide, sky, tune } };
  } catch {
    return 'damaged';
  }
}

/** How long a letter may be. */
export const MOST_WORDS = 280;
export const tidy = (words: string) => words.replaceAll('\r', '').replace(/\n{3,}/g, '\n\n').trim().slice(0, MOST_WORDS);
