await until(() => finds().length === 8);
$('mute').click(); $('mute').click();
await wait(1200);
const named = (name) => finds().find((f) => f.getAttribute('aria-label') === name);
const [crab, buoy, star] = ['Crab', 'Bell buoy', 'Starfish'].map(named);
const tap = async (find) => { const { x, y } = middle(find); touch(find, 'pointerdown', x, y); touch(find, 'pointerup', x, y); await wait(150); };

await tap(star);
check('the first of a kind goes into the collection', $('hint').textContent.includes('new in your collection'), $('hint').textContent);
await tap(star);
check('the second does not', !$('hint').textContent.includes('collection'));
played.length = 0; await tap(buoy);
const bell = played[0];
$('shelf').click(); await wait(300);
const items = [...document.querySelectorAll('#album li')];
check('the collection opens and counts', $('collection').open && $('collected').textContent === `2 of ${items.length} found`, $('collected').textContent);
check('what is missing is not named', items.filter((li) => li.dataset.missing === undefined).length === 2 && items[0].querySelector('strong').textContent === 'Not found yet');
const drawn = items.every((li) => { const c = li.querySelector('canvas'); return c.getContext('2d').getImageData(160, 150, 1, 1).data[3] > 0 || c.getContext('2d').getImageData(130, 160, 60, 60).data.some(Boolean); });
check('each has a picture', drawn);
document.querySelector('#collection button').click(); await wait(100);
check('it closes', !$('collection').open);
check('it is saved', JSON.parse(localStorage.getItem('tide-found')).length === 2);

await drag(buoy, middle(buoy), { x: innerWidth * 0.4, y: innerHeight * 0.3 });
played.length = 0;
check('the buoy floats where it is put', buoy.isConnected);
check('and the waves ring its bell', await until(() => played.includes(bell), 16000));

const was = middle(crab);
let far = 0;
check('the crab walks', await until(() => (far = Math.hypot(middle(crab).x - was.x, middle(crab).y - was.y)) > 20, 20000), far);
check('and stays on the sand', middle(crab).y > innerHeight * 0.45 && middle(crab).y < innerHeight - 60, middle(crab).y);
// Their calls are the only recordings of about half a second that nothing else here makes.
check('oystercatchers come by', await until(() => played.some((b) => b.duration > 0.52 && b.duration < 0.62), 30000));

const skies = [...document.querySelectorAll('[name=sky]')], light = async () => mean(await look(0.66, 0.2, 0.12, 0.2), ([r]) => r);
const clear = await light();
check('it starts clear', skies[0].checked && skies.length === 4);
skies[3].click(); await wait(6000);
let dim = 999; for (let i = 0; i < 8; i++) { dim = Math.min(dim, await light()); await wait(150); }
check('rain clouds dim the moon', dim < clear * 0.85, `${clear.toFixed()} to ${dim.toFixed()}`);
check('thunder follows', await until(() => played.some((b) => b.duration > 10), 30000));
