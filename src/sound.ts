import { KINDS, type Find } from './finds';

const FILES = import.meta.glob<string>('./recordings/*.mp3', { eager: true, query: '?url', import: 'default' });
/** Where a loop turns, in seconds. The files run a little past each end, because MP3 adds silence there. */
const TURN = { sea: 9.5, water: 9, sand: 9, rain: 9.5, wind: 9.5 };
/** Fetched only when they are needed. */
const LATER = /(rain|wind|thunder\d|call\d)\.mp3$/;
type Loop = keyof typeof TURN;

/** The recording of a find, and how much faster or slower to play it. */
function voiceOf({ kind, voice, seed }: Find) {
  const { tuned, plain } = KINDS[kind];
  if (!tuned) return { name: plain![voice], rate: 0.92 + (seed % 1) * 0.16 };
  const note = tuned.notes[voice];
  const near = tuned.hits.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a));
  return { name: `${tuned.name}-${near}`, rate: 2 ** ((note - near) / 12) };
}

/** Plays the recordings. Browsers allow sound only after a touch, so wake() is called from one. */
export class Sound {
  private at?: AudioContext;
  private out?: GainNode;
  private last?: AudioNode;
  private readonly clips = new Map<string, Promise<AudioBuffer>>();
  private readonly loops = new Map<Loop, { gain: GainNode; source: AudioBufferSourceNode }>();
  private readonly asked = new Set<Loop>();
  private quiet = false;

  get muted() {
    return this.quiet;
  }
  set muted(to: boolean) {
    this.quiet = to;
    if (this.at) this.out!.gain.setTargetAtTime(to ? 0 : 1, this.at.currentTime, 0.03);
  }
  get awake() {
    return this.at?.state === 'running';
  }

  /** Fetch everything before the first touch, so that the first find answers at once. */
  async prepare() {
    await Promise.allSettled(Object.keys(FILES).filter((file) => !LATER.test(file)).map((file) => this.clip(file.slice(13, -4))));
  }

  wake() {
    if (this.at) {
      if (this.at.state !== 'running') void this.at.resume();
      return;
    }
    const at = (this.at = new AudioContext());
    this.out = new GainNode(at, { gain: this.quiet ? 0 : 1 });
    // Open air: no room around the sound, only a faint far answer.
    const limit = new DynamicsCompressorNode(at, { threshold: -12, ratio: 6 });
    this.out.connect(limit).connect(at.destination);
    this.last = limit;
    const back = new DelayNode(at, { delayTime: 0.31 });
    this.out.connect(back).connect(new BiquadFilterNode(at, { type: 'lowpass', frequency: 1800 })).connect(new GainNode(at, { gain: 0.09 })).connect(limit);
    for (const name of ['sea', 'water', 'sand'] as const) void this.run(name);
  }

  /** Everything that is heard, for a film. */
  get stream(): MediaStream {
    this.wake();
    const to = new MediaStreamAudioDestinationNode(this.at!);
    this.last!.connect(to);
    return to.stream;
  }

  rest(yes: boolean) {
    void (yes ? this.at?.suspend() : this.at?.resume());
  }

  private clip(name: string): Promise<AudioBuffer> {
    let clip = this.clips.get(name);
    if (!clip) {
      clip = fetch(FILES[`./recordings/${name}.mp3`]).then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b));
      clip.catch(() => this.clips.delete(name)); // try again next time
      this.clips.set(name, clip);
    }
    return clip;
  }

  private async run(name: Loop) {
    if (this.asked.has(name)) return;
    this.asked.add(name);
    const buffer = await this.clip(name).catch(() => undefined);
    if (!buffer) return void this.asked.delete(name);
    const gain = new GainNode(this.at!, { gain: 0 });
    const source = new AudioBufferSourceNode(this.at!, { buffer, loop: true, loopStart: 0.15, loopEnd: 0.15 + TURN[name] });
    source.connect(gain).connect(this.out!);
    source.start(0, 0.15);
    this.loops.set(name, { gain, source });
  }

  /** How loud a loop is, and how fast it turns. */
  level(name: Loop, volume: number, speed = 1) {
    const loop = this.loops.get(name);
    if (!loop) {
      if (this.at && volume > 0.01) void this.run(name);
      return;
    }
    loop.gain.gain.setTargetAtTime(volume, this.at!.currentTime, 0.09);
    loop.source.playbackRate.setTargetAtTime(speed, this.at!.currentTime, 0.12);
  }

  private async play(name: string, volume: number, { rate = 1, pan = 0, late = 0.8 } = {}) {
    if (!this.at) return;
    const asked = this.at.currentTime;
    const buffer = await this.clip(name).catch(() => undefined);
    if (!buffer || this.at.currentTime - asked > late) return; // too late to answer the touch
    const source = new AudioBufferSourceNode(this.at, { buffer, playbackRate: rate });
    source.connect(new GainNode(this.at, { gain: volume })).connect(new StereoPannerNode(this.at, { pan })).connect(this.out!);
    source.start();
  }

  ring(find: Find, power = 1) {
    const { name, rate } = voiceOf(find);
    void this.play(name, KINDS[find.kind].volume * power, { rate, pan: find.x * 1.4 - 0.7 });
  }

  thunder(loud: number) {
    void this.play(`thunder${Math.floor(Math.random() * 3)}`, loud * 0.8, { rate: 0.9 + Math.random() * 0.15, pan: Math.random() - 0.5, late: 9 });
  }

  /** An oystercatcher calls. */
  call(across: number) {
    void this.play(`call${Math.floor(Math.random() * 3)}`, 0.16, { rate: 0.95 + Math.random() * 0.1, pan: across * 1.4 - 0.7, late: 3 });
  }

  /** One wave runs up the sand. */
  wave(number: number, volume: number) {
    void this.play(`wave${((number % 3) + 3) % 3}`, volume, { rate: 0.94 + Math.random() * 0.12, pan: -0.25 });
  }
}
