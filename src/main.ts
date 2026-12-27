import '@fontsource/berkshire-swash/latin.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import { Beach } from './beach';
import { Collection } from './collection';
import { KINDS, type Find } from './finds';
import { clamp } from './math';
import { download, Film, sendLink } from './keep';
import { nameOf, phaseAt } from './moon';
import { packBeach, packLetter, tidy, unpack } from './pack';
import { Renderer } from './renderer';
import { Sound } from './sound';
import { Playback, Recorder, savedTune, saveTune } from './tune';
import { SKIES } from './weather';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const hint = $('hint');
const say = (text: string) => {
  if (hint.textContent !== text) hint.textContent = text;
};

function start() {
  const canvas = $<HTMLCanvasElement>('sea');
  const sound = new Sound();
  const renderer = new Renderer(canvas);
  const beach = new Beach(canvas, $('finds'), $<HTMLInputElement>('moon'), renderer, sound);
  const collection = new Collection(renderer);
  const [wave, clear, mute] = ['wave', 'clear', 'mute'].map((id) => $<HTMLButtonElement>(id));
  let taken: Find[] | undefined;

  // Keeping and sending

  const [record, play, stop, guest, film] = ['record', 'play', 'stop', 'guest', 'film'].map((id) => $<HTMLButtonElement>(id));
  let tune = savedTune();
  let reel: Film | undefined;
  /** A tune that is being recorded or played. */
  let busy: { stop: () => void; frame?: () => void } | undefined;
  const begin = (task: typeof busy) => {
    busy?.stop();
    busy = task;
    $('more').hidePopover();
    show();
  };
  const finish = () => {
    busy = undefined;
    beach.hush = false;
    beach.onRing = () => {};
    show();
  };
  stop.addEventListener('click', () => (busy ?? reel)?.stop());

  record.addEventListener('click', () => {
    sound.wake();
    const recorder = new Recorder();
    const end = () => {
      const made = recorder.stop();
      finish();
      if (made) {
        tune = made;
        if (!beach.guest) saveTune(made);
      }
      show();
      say(made ? 'Your tune is kept. Play it from More, or send it with this beach.' : 'Nothing rang, so there is no tune.');
    };
    begin({ stop: end, frame: () => (recorder.full ? end() : say(`Listening, ${Math.floor(recorder.seconds)} seconds. Tap things, or let the waves play.`)) });
    beach.onRing = (find, power) => recorder.hear(find, power);
  });
  const playTune = () => {
    if (!tune) return;
    sound.wake();
    const playback = new Playback(tune, (find, power) => beach.echo(find, power));
    begin({ stop: finish, frame: () => playback.frame() || (finish(), say('That was the tune.')) });
    beach.hush = true;
    say('The waves are quiet while the tune plays.');
  };
  play.addEventListener('click', playTune);

  $('send').addEventListener('click', async () => {
    const withTune = tune ? ' Your tune goes with it.' : '';
    say(await sendLink(`beach=${packBeach({ ...beach.parcel, tune })}`, 'A beach for you', `The link is copied, and it holds your whole beach.${withTune}`));
  });
  const [writing, letter, note] = [$<HTMLDialogElement>('writing'), $<HTMLDialogElement>('letter'), $<HTMLTextAreaElement>('note')];
  $('write').addEventListener('click', () => {
    $('more').hidePopover();
    writing.returnValue = '';
    writing.showModal();
    note.focus();
  });
  $('pen').addEventListener('submit', (e) => {
    const words = tidy(note.value);
    if ((e.submitter as HTMLButtonElement).value !== 'send' || !words) return;
    sound.wake();
    note.value = '';
    beach.launch();
    void sendLink(`letter=${packLetter(words)}`, 'A message in a bottle', 'The link is copied. Give it to someone, and the bottle washes up on their beach.').then(say);
  });
  beach.onLetter = (words) => {
    $('words').textContent = words;
    letter.showModal();
  };

  $('picture').addEventListener('click', async () => {
    $('more').hidePopover();
    try {
      download(await beach.picture(), 'tide.jpg');
      say('The picture is saved.');
    } catch {
      say('This browser could not make the picture.');
    }
  });
  film.hidden = !Film.works;
  film.addEventListener('click', async () => {
    const seconds = 15;
    $('more').hidePopover();
    try {
      beach.steady = true;
      reel = new Film(canvas, sound.stream, seconds);
      show();
      say(`Filming for ${seconds} seconds. Play something, or play your tune.`);
      const { blob, name } = await reel.done;
      download(blob, name);
      say(name.endsWith('mp4') ? 'The film is saved.' : 'The film is saved as WebM, the only kind this browser can make. Some phones cannot open it.');
    } catch {
      say('This browser could not make the film.');
    }
    reel = undefined;
    beach.steady = false;
    show();
  });

  let ownSky = 0;
  /** A link brought something. */
  const open = () => {
    const parcel = unpack(location.hash);
    if (!parcel) return;
    if (parcel === 'damaged') {
      history.replaceState(null, '', location.pathname);
      say('This link is damaged or cut short, so here is your own beach.');
    } else if ('letter' in parcel) {
      history.replaceState(null, '', location.pathname);
      beach.deliver(parcel.letter);
      say('A bottle is coming in, and there is a letter inside. Tap it when it lands.');
    } else {
      if (!beach.guest) ownSky = beach.weather.kind;
      beach.visit(parcel.beach);
      tune = parcel.beach.tune;
      setSky(parcel.beach.sky);
      say(`Somebody sent you this beach. ${tune ? 'It has a tune, which you can play from More.' : 'Send a wave to hear it.'}`);
      show();
    }
  };
  const settle = (keep: boolean) => {
    busy?.stop();
    history.replaceState(null, '', location.pathname);
    beach.settle(keep);
    if (keep && tune) saveTune(tune);
    else {
      tune = savedTune();
      setSky(ownSky);
    }
    taken = undefined;
    show();
    say(keep ? 'This is your beach now.' : 'Home again.');
  };
  $('keep').addEventListener('click', () => settle(true));
  $('home').addEventListener('click', () => settle(false));
  window.addEventListener('hashchange', open);

  const show = () => {
    stop.hidden = !busy && !reel;
    film.disabled = !!reel;
    guest.hidden = !beach.guest;
    play.disabled = !tune;
    play.textContent = beach.guest ? 'Play their tune' : 'Play your tune';
    clear.textContent = taken ? 'Bring it back' : 'Clear the beach';
    clear.disabled = !taken && !beach.finds.length;
  };
  beach.onChange = show;
  beach.onFind = (find) => {
    const { name, sounds, floats } = KINDS[find.kind];
    const fresh = !beach.guest && collection.add(find);
    const more = find.note ? '' : fresh ? 'It is new in your collection.' : floats ? '' : 'Drag it where the waves will play it, or back into the sea.';
    say(`${name}. ${sounds} ${more}`.trim());
  };
  const setSky = (kind: number) => {
    beach.weather.kind = kind;
    document.querySelectorAll<HTMLInputElement>('[name=sky]')[kind].checked = true;
  };
  SKIES.forEach(({ name, says }, i) => {
    const label = document.createElement('label');
    label.className = 'action choice';
    const input = document.createElement('input');
    Object.assign(input, { type: 'radio', name: 'sky', className: 'sr-only', checked: !i });
    input.addEventListener('change', () => {
      sound.wake();
      beach.weather.kind = i;
      say(says);
    });
    label.append(input, name);
    $('skies').append(label);
  });
  $('shelf').addEventListener('click', () => {
    $('collected').textContent = `${collection.count} of ${KINDS.length} found`;
    collection.show($('album'));
    $('more').hidePopover();
    $<HTMLDialogElement>('collection').showModal();
  });
  $('phase').textContent = nameOf(phaseAt()).toLowerCase();

  wave.addEventListener('click', () => {
    sound.wake();
    taken = undefined;
    beach.sendWave();
    show();
    say('Here it comes. It rings everything it reaches.');
  });
  clear.addEventListener('click', () => {
    sound.wake();
    if (taken) {
      beach.clear();
      beach.putBack(taken);
      taken = undefined;
      say('Everything is back where it lay.');
    } else {
      taken = beach.clear();
      say('The sea took it all. It will bring something new.');
    }
    show();
  });
  $('moon').addEventListener('change', () => say(Number($<HTMLInputElement>('moon').value) > 50 ? 'The tide comes in.' : 'The tide goes out, and there is more sand to draw on.'));
  mute.addEventListener('click', () => {
    sound.muted = !sound.muted;
    mute.textContent = sound.muted ? 'Sound off' : 'Sound on';
    mute.setAttribute('aria-pressed', String(!sound.muted));
    sound.wake();
  });

  show();
  say('Tap a shell to hear it. The waves play whatever they reach, so drag things where you want them.');
  open();
  void sound.prepare();
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    // The first picture can be dated before this script ran.
    busy?.frame?.();
    beach.frame(clamp((now - last) / 1000, 0, 0.1));
    last = now;
  };
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => sound.rest(document.hidden));
}

try {
  start();
} catch (error) {
  console.error(error);
  document.body.dataset.state = 'broken';
  say('Tide needs WebGL 2, and this browser does not have it or has it turned off.');
}
