// Shared by the tests. run.sh puts this in front of each one.
const lines = [];
const check = (name, ok, more = '') => lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || more === '' ? '' : ` (${more})`}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const finds = () => [...document.querySelectorAll('.find')];
const saved = () => JSON.parse(localStorage.getItem('tide-beach'));
const middle = (el) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const until = async (is, ms = 9000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(60)) if (is()) return true; return false; };

// Every recording that starts, except the loops.
const played = [];
const start = AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start = function (...a) { if (!this.loop) played.push(this.buffer); return start.apply(this, a); };

// Hands. A made-up pointer cannot be captured, so leave that out.
Element.prototype.setPointerCapture = () => {};
const touch = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, pointerType: 'touch', button: 0, clientX: x, clientY: y }));
const drag = async (el, from, to, steps = 12) => {
  touch(el, 'pointerdown', from.x, from.y);
  for (let i = 1; i <= steps; i++) { touch(el, 'pointermove', from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps); await wait(20); }
  touch(el, 'pointerup', to.x, to.y);
};
const key = (el, k) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

// Look at the picture, right after it is drawn. Places are parts of the page, from the top left.
const look = (x, y, w, h) => new Promise((done) => requestAnimationFrame(() => {
  const from = $('sea'), to = new OffscreenCanvas(60, 60).getContext('2d');
  to.drawImage(from, x * from.width, y * from.height, w * from.width, h * from.height, 0, 0, 60, 60);
  const { data } = to.getImageData(0, 0, 60, 60), dots = [];
  for (let i = 0; i < data.length; i += 4) dots.push([data[i], data[i + 1], data[i + 2]]);
  done(dots);
}));
const mean = (dots, of) => dots.reduce((sum, dot) => sum + of(dot), 0) / dots.length;
const sea = async () => mean(await look(0, 0, 1, 1), ([r, , b]) => (b > r * 1.7 ? 1 : 0));
