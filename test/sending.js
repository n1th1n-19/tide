await until(() => finds().length === 8);
const sent = [], own = localStorage.getItem('tide-beach');
Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => void sent.push(text) } });
const files = [];
HTMLAnchorElement.prototype.click = function () { files.push(this.download); fetch(this.href).then((r) => r.blob()).then((b) => files.push(b)); };
const openLink = async (hash) => { location.hash = hash; await wait(400); };
$('mute').click(); $('mute').click();
await wait(1000);
const tap = async (find) => { const { x, y } = middle(find); touch(find, 'pointerdown', x, y); touch(find, 'pointerup', x, y); await wait(260); };
const names = () => finds().map((f) => f.getAttribute('aria-label')).join();

check('without a tune there is nothing to play', $('play').disabled && $('stop').hidden);
$('record').click();
check('recording can be stopped', !$('stop').hidden);
await tap(finds()[2]); await tap(finds()[0]); await tap(finds()[2]);
$('stop').click();
const tune = JSON.parse(localStorage.getItem('tide-tune'));
check('a tune is kept', tune?.notes.length === 3 && tune.players.length === 2 && tune.notes[0][0] === 0, JSON.stringify(tune?.notes));
const heard = played.slice(-3); played.length = 0;
$('play').click();
check('it plays the same things in the same order', await until(() => played.filter((b) => heard.includes(b)).length >= 3, 6000) && played.filter((b) => heard.includes(b)).slice(0, 3).every((b, i) => b === heard[i]));
check('and then it is over', await until(() => $('stop').hidden, 6000));

$('send').click(); await wait(100);
const link = new URL(sent[0]).hash, before = names(), places = finds().map(middle);
check('a link is short enough to send', link.startsWith('#beach=') && sent[0].length < 400, sent[0].length);
$('clear').click(); await wait(100);
localStorage.setItem('tide-beach', own); localStorage.removeItem('tide-tune');
$('moon').value = 90; $('moon').dispatchEvent(new Event('input'));
await openLink(link);
check('the link opens the same beach', names() === before, names());
// The first is the crab, which never stays where it is.
check('with everything in its place', finds().map(middle).every((p, i) => !i || Math.hypot(p.x - places[i].x, p.y - places[i].y) < 3));
check('and its tide', Math.abs($('moon').value - 30) < 2, $('moon').value);
check('and its tune', !$('play').disabled && $('play').textContent === 'Play their tune');
check('the visitor can choose', !$('guest').hidden);
await drag(finds()[0], middle(finds()[0]), { x: 200, y: innerHeight * 0.1 }); 
check('their own beach is not touched', localStorage.getItem('tide-beach') === own);
$('home').click(); await wait(200);
check('they can go home', $('guest').hidden && names() === before && !location.hash && $('play').disabled);
await openLink(link); $('keep').click(); await wait(100);
check('or keep it', $('guest').hidden && !!localStorage.getItem('tide-tune') && saved().finds.length === 8);

for (const bad of ['#beach=', '#beach=AAAA', '#beach=' + link.slice(7, 30), '#beach=!!!', '#letter=AQ', '#letter=Af8HAAAA', '#letter=AQP_AcOC']) {
  await openLink(bad);
  check(`a damaged link does no harm: ${bad.slice(0, 14)}`, $('guest').hidden && $('hint').textContent.includes('damaged') && !location.hash, $('hint').textContent);
}

$('write').click();
check('a letter can be written', $('writing').open);
const words = 'Meet me by the sea?\n<b>Bring</b> ünïcødé 🐚';
$('note').value = words; $('pen').querySelector('[value=send]').click(); await wait(200);
check('it goes out', !$('writing').open && sent.at(-1).includes('#letter='));
await openLink(new URL(sent.at(-1)).hash);
const bottle = () => finds().find((f) => f.getAttribute('aria-label') === 'Letter in a bottle');
check('and washes up', await until(() => bottle() && !bottle().hidden, 6000));
await wait(3000); await tap(bottle());
check('it can be read, exactly as written', $('letter').open && $('words').textContent === words && !$('words').children.length, $('words').textContent);
$('letter').querySelector('button').click();
check('it is saved with the beach', saved().finds.some((f) => f.note === words));
$('send').click(); await wait(100);
const other = await openLink(new URL(sent.at(-1)).hash);
check('it does not travel on with the beach', !bottle());
$('home').click(); await wait(100);

files.length = 0;
$('picture').click();
await until(() => files.length > 1, 8000);
const image = await createImageBitmap(files[1]);
check('a large picture is saved', files[0] === 'tide.jpg' && Math.max(image.width, image.height) === 2560, `${image.width} x ${image.height}`);
const sight = new OffscreenCanvas(40, 28).getContext('2d'); sight.drawImage(image, 0, 0, 40, 28);
const dots = sight.getImageData(0, 0, 40, 28).data;
check('and the sea is in it', dots[4 * 60 + 2] > dots[4 * 60] + 15, dots.slice(240, 243).join());
files.length = 0;
$('film').click(); await wait(500);
check('filming can be stopped', !$('stop').hidden);
await wait(2500); $('stop').click();
await until(() => files.length > 1, 8000);
check('a film is saved', /^tide\.(mp4|webm)$/.test(files[0]) && files[1]?.size > 20000, `${files[0]} ${files[1]?.size}`);
const video = document.createElement('video'); video.src = URL.createObjectURL(files[1]); video.muted = true;
await new Promise((r) => { video.onloadeddata = video.onerror = r; setTimeout(r, 5000); });
check('and it opens', video.videoWidth > 300 && video.videoWidth % 2 === 0, video.videoWidth);
