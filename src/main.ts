import '@fontsource/berkshire-swash/latin.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import { Beach } from './beach';
import { Collection } from './collection';
import { KINDS, type Find } from './finds';
import { clamp } from './math';
import { nameOf, phaseAt } from './moon';
import { Renderer } from './renderer';
import { Sound } from './sound';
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

  const show = () => {
    clear.textContent = taken ? 'Bring it back' : 'Clear the beach';
    clear.disabled = !taken && !beach.finds.length;
  };
  beach.onChange = show;
  beach.onFind = (find) => {
    const { name, sounds, floats } = KINDS[find.kind];
    const more = collection.add(find) ? 'It is new in your collection.' : floats ? '' : 'Drag it where the waves will play it, or back into the sea.';
    say(`${name}. ${sounds} ${more}`.trim());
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
  void sound.prepare();
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    // The first picture can be dated before this script ran.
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
