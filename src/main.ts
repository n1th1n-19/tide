import '@fontsource/berkshire-swash/latin.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import { Beach } from './beach';
import { KINDS, type Find } from './finds';
import { clamp } from './math';
import { nameOf, phaseAt } from './moon';
import { Renderer } from './renderer';
import { Sound } from './sound';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const hint = $('hint');
const say = (text: string) => {
  if (hint.textContent !== text) hint.textContent = text;
};

function start() {
  const canvas = $<HTMLCanvasElement>('sea');
  const sound = new Sound();
  const beach = new Beach(canvas, $('finds'), $<HTMLInputElement>('moon'), new Renderer(canvas), sound);
  const [wave, clear, mute] = ['wave', 'clear', 'mute'].map((id) => $<HTMLButtonElement>(id));
  let taken: Find[] | undefined;

  const show = () => {
    clear.textContent = taken ? 'Bring it back' : 'Clear the beach';
    clear.disabled = !taken && !beach.finds.length;
  };
  beach.onChange = show;
  beach.onFind = ({ kind }) => say(`${KINDS[kind].name}. ${KINDS[kind].sounds} Drag it where the waves will play it, or back into the sea.`);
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
