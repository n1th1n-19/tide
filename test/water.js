await until(() => finds().length);
await wait(1500);
const moon = $('moon'), tide = async (value) => {
  moon.value = value; moon.dispatchEvent(new Event('input')); moon.dispatchEvent(new Event('change')); await wait(4500);
  let most = 0; for (let i = 0; i < 6; i++) { most += await sea(); await wait(120); } return most / 6;
};
const low = await tide(0), high = await tide(100);
check('raising the moon brings the sea in', high > low + 0.15, `${low.toFixed(2)} to ${high.toFixed(2)}`);
check('the tide is saved', saved().tide === 1);
await tide(20);

const canvas = $('sea'), [w, h] = [innerWidth, innerHeight];
const light = async () => mean(await look(0.1, 0.32, 0.3, 0.08), ([, g, b]) => g + b);
const dark = await light();
for (let i = 0; i < 4; i++) await drag(canvas, { x: w * 0.1, y: h * 0.36 }, { x: w * 0.4, y: h * 0.36 }, 16);
const lit = await light();
check('stirred water glows', lit > dark * 1.25, `${dark.toFixed()} to ${lit.toFixed()}`);

// How much the rows of dots differ. The line goes across, so grains of sand even out.
const rough = async () => {
  const dots = await look(0.32, 0.72, 0.26, 0.1), rows = Array.from({ length: 60 }, (_, i) => mean(dots.slice(i * 60, i * 60 + 60), ([r]) => r));
  const middle = rows.reduce((a, b) => a + b) / 60;
  return Math.sqrt(rows.reduce((sum, row) => sum + (row - middle) ** 2, 0) / 60);
};
const flat = await rough();
await drag(canvas, { x: w * 0.3, y: h * 0.77 }, { x: w * 0.6, y: h * 0.77 }, 30);
await wait(150);
const drawn = await rough();
check('a finger draws in the sand', drawn > flat * 1.5, `${flat.toFixed(1)} to ${drawn.toFixed(1)}`);
await tide(100); $('wave').click(); await wait(6500); await tide(20); await wait(4000);
const smooth = await rough();
check('the sea smooths it away', smooth < flat + (drawn - flat) * 0.4, `${smooth.toFixed(1)}, drawn ${drawn.toFixed(1)}, before ${flat.toFixed(1)}`);

canvas.focus();
const quiet = await look(0.4, 0.38, 0.2, 0.14);
for (let i = 0; i < 24; i++) { key(canvas, i % 12 < 6 ? 'ArrowRight' : 'ArrowLeft'); await wait(40); }
const stirred = await look(0.4, 0.38, 0.2, 0.14);
check('the arrow keys stir the water', mean(stirred, ([, g]) => g) > mean(quiet, ([, g]) => g) + 3);
