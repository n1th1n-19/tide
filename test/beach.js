await until(() => finds().length);
check('a saved beach comes back, without its damaged finds', finds().length === 8, finds().length);
check('each find has a name', finds().slice(0, 4).map((f) => f.getAttribute('aria-label')).join() === 'Beach stone,Driftwood,Scallop shell,Whelk');
$('mute').click(); $('mute').click(); // wakes the sound
await wait(1500);

const own = [];
let moved = false;
for (const find of finds().slice(0, 3)) {
  const { x, y } = middle(find), before = played.length, still = find.style.translate;
  touch(find, 'pointerdown', x, y); touch(find, 'pointerup', x, y);
  await wait(120);
  own.push(played[before]);
  moved ||= find.style.translate !== still;
}
check('a tap rings each one with its own recording', new Set(own).size === 3 && own.every(Boolean));
check('a tap does not move it', !moved);
check('the hint tells what was tapped', $('hint').textContent.startsWith('Scallop shell.'), $('hint').textContent);

played.length = 0;
$('wave').click();
// The end of an ordinary wave may come first.
const order = () => played.map((b) => own.indexOf(b)).filter((n, i, all) => n >= 0 && n !== all[i - 1]).join();
check('a wave rings the finds from left to right', await until(() => order().includes('0,1,2'), 20000), order());
check('the wave itself is heard', played.some((b) => b.duration > 4));

const [stone, wood, shell] = finds();
const from = middle(stone), to = { x: from.x + 90, y: from.y + 60 };
await drag(stone, from, to);
await wait(200);
const now = middle(stone);
check('dragging moves a find', Math.hypot(now.x - to.x, now.y - to.y) < 4, `${now.x - to.x} ${now.y - to.y}`);
check('its new place is saved', Math.abs(saved().finds[0].x * innerWidth - to.x) < 4);
await drag(stone, now, { x: 30, y: innerHeight + 60 });
await wait(200);
check('a find stays above the buttons', middle(stone).y < $('wave').getBoundingClientRect().top, middle(stone).y);

const at = saved().finds[1].x;
key(wood, 'ArrowRight');
check('arrow keys move a find', saved().finds[1].x > at);
played.length = 0; key(wood, 'Enter'); await wait(120);
check('Enter rings it', played.includes(own[1]));
await drag(shell, middle(shell), { x: innerWidth * 0.3, y: innerHeight * 0.2 });
check('a find dropped in the sea is gone', !shell.isConnected && !saved().finds.some((f) => f.kind === 0));
key(wood, 'Delete');
check('Delete gives one back to the sea', !wood.isConnected && !saved().finds.some((f) => f.kind === 3));

const was = JSON.stringify(saved().finds);
$('clear').click();
check('the beach can be cleared', !finds().length && !saved().finds.length);
check('and the button offers it back', $('clear').textContent === 'Bring it back' && !$('clear').disabled);
$('clear').click();
check('everything comes back where it lay', JSON.stringify(saved().finds) === was);

$('mute').click(); check('the sound can be turned off', $('mute').textContent === 'Sound off' && $('mute').getAttribute('aria-pressed') === 'false');
