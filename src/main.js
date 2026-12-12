import { $, ready, read, store, t, listenKeys, toast, download, sound } from './ui.js';
import { engine } from './scene.js';
import { advance, coach, spawn, rings, courses, replay, DT, wind } from './flight.ts';
import './style.css';
const audio = sound();
$('#app').innerHTML = `
<section class="viewport">
 <canvas aria-label="${t('Vetroň nad zálivom', 'Glider above the bay')}"></canvas>
 <div class="top row"><select id="track" aria-label="${t('Trať', 'Course')}">${courses.map((c, i) => '<option value="' + i + '">' + t(...c.name) + '</option>').join('')}</select><span id="counter"></span><span id="points" class="push"></span><button id="sfx">${t('Zvuk', 'Sound')}</button></div>
 <div id="target"></div>
 <div class="instruments"><div><span>${t('Výška', 'Altitude')}</span><strong id="height"></strong></div><div><span>${t('Rýchlosť', 'Airspeed')}</span><strong id="v"></strong></div><div><span>${t('Vietor', 'Crosswind')}</span><strong id="wind"></strong></div></div>
 <div id="splash" hidden><div><h1></h1><p id="earned"></p><div id="proof" role="status"></div><button class="primary" id="continue"></button></div></div>
 <span id="announce" role="status"></span>
</section>
<div class="below"><div class="row"><button id="launch" class="primary"></button><button id="ai">${t('Ukážkový let', 'Pilot demo')}</button><button id="reset">${t('Reštart', 'Reset')}</button><span id="personal" class="push"></span><button id="record" hidden>↓ JSON</button><button id="load">↑ ${t('Záznam', 'Replay')}</button><input id="file" type="file" hidden accept=".json,application/json"></div>
<div class="pad row"><button data-key="left">← ${t('Vľavo', 'Left')}</button><button data-key="right">${t('Vpravo', 'Right')} →</button><button data-key="up">↑ ${t('Stúpaj', 'Climb')}</button><button data-key="down">↓ ${t('Klesaj', 'Dive')}</button></div>
<p>${t('Ovládaj vetroň šípkami alebo WASD. Preleť aspoň 70 % brán. Zásah stredom a séria bez chyby pridávajú body. Tyrkysové šípky pod bránou označujú stúpavý prúd. P pozastaví let.', 'Steer with arrows or WASD. Clear at least 70% of the rings. Aim for the centre and chain hits for bonus points. Teal arrows below a ring indicate thermal lift. P pauses the flight.')}</p></div>`;
const keys = listenKeys({
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
});
let p,
  route,
  course = 0,
  mode = 'idle',
  paused = false,
  history = '',
  source = '',
  session = 0,
  lastCredit = 0,
  air,
  completed;
try {
  air = engine($('canvas'));
} catch {
  const c = document.createElement('canvas');
  $('canvas').replaceWith(c);
  c.width = 1000;
  c.height = 560;
  // A 2D attitude display keeps the flight model usable on devices without WebGL2.
  const ctx = c.getContext('2d');
  air = {
    build() {},
    render(p) {
      const g = ctx.createLinearGradient(0, 0, 0, 560);
      g.addColorStop(0, '#3789cd');
      g.addColorStop(0.5, '#c4eef4');
      g.addColorStop(0.51, '#489ca7');
      g.addColorStop(1, '#0d526d');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1000, 560);
      for (const ring of route.slice(p.passed).reverse()) {
        const k = 560 / (16 + ring.d - p.d);
        ctx.beginPath();
        ctx.arc(500 + (ring.x - p.x) * k, 300 - (ring.y - p.y) * k, ring.r * k, 0, Math.PI * 2);
        ctx.strokeStyle = '#ff7525';
        ctx.lineWidth = Math.max(2, k * 1.6);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(500, 340);
      ctx.rotate(p.roll);
      ctx.fillStyle = '#ffcf48';
      ctx.fillRect(-120, -5, 240, 12);
      ctx.fillRect(-10, -25, 20, 50);
      ctx.restore();
    },
  };
  toast(
    t(
      'WebGL 2 je nedostupné. Používam náhradné zobrazenie.',
      'WebGL 2 is unavailable. Using the instrument view.'
    )
  );
}
function label() {
  $('#launch').textContent =
    mode === 'idle'
      ? t('Začať let', 'Start flight')
      : p.end
        ? t('Ďalší pokus', 'Fly again')
        : paused
          ? t('Pokračovať', 'Resume')
          : t('Pauza', 'Pause');
  $('#ai').setAttribute('aria-pressed', String(mode === 'pilot'));
  const best = read('sky.best.' + course, 0);
  $('#personal').textContent = best ? t('Osobný rekord ', 'Personal best ') + best : '';
}
function restart(next = 'idle', input = '') {
  session++;
  mode = next;
  paused = false;
  source = input;
  history = '';
  p = spawn();
  route = rings(course);
  lastCredit = -100;
  completed = null;
  $('#track').value = course;
  $('#splash').hidden = true;
  $('#record').hidden = true;
  $('#proof').textContent = '';
  label();
  hud();
}
function pause() {
  if (mode === 'idle' || p.end) return;
  paused = !paused;
  if (paused) {
    $('h1').textContent = t('Pauza', 'Paused');
    $('#earned').textContent = '';
    $('#continue').textContent = t('Pokračovať', 'Resume');
  }
  $('#splash').hidden = !paused;
  label();
}
function hud() {
  const g = route[p.passed];
  $('#height').textContent = Math.round(p.y) + ' m';
  $('#v').textContent = Math.round(p.speed * 3.6) + ' km/h';
  $('#wind').textContent =
    (wind(p, course) > 0 ? '→ ' : '← ') + Math.abs(wind(p, course)).toFixed(1) + ' m/s';
  $('#counter').textContent = '◯ ' + p.hit + ' / ' + route.length;
  $('#points').textContent = p.score + ' ' + t('b', 'pts');
  $('#target').textContent =
    !g || p.end
      ? ''
      : (mode === 'pilot'
          ? t('Autopilot · ', 'Pilot demo · ')
          : mode === 'replay'
            ? t('Záznam · ', 'Replay · ')
            : '') +
        Math.ceil(g.d - p.d) +
        ' m  ' +
        (g.x - p.x > 7 ? ' →' : g.x - p.x < -7 ? ' ←' : '') +
        (g.y - p.y > 6 ? ' ↑' : g.y - p.y < -6 ? ' ↓' : '');
  $('#announce').textContent =
    p.tick - lastCredit < 58 && !p.end ? (p.last ? '+' + p.last : t('Mimo', 'Missed')) : '';
}
async function finish() {
  const id = session,
    success = p.end === 'finish';
  $('h1').textContent = {
    finish: t('Cieľ dosiahnutý', 'Course complete'),
    terrain: t('Mimo letovej trasy', 'Off course'),
    water: t('Pristátie na vode', 'Water landing'),
    misses: t('Príliš veľa minutých brán', 'Too many missed gates'),
    timeout: t('Čas vypršal', 'Out of time'),
  }[p.end];
  $('#earned').textContent =
    p.hit +
    ' / ' +
    route.length +
    ' · ' +
    p.score +
    ' ' +
    t('bodov', 'points') +
    ' · ' +
    (p.tick * DT).toFixed(1) +
    ' s';
  $('#continue').textContent =
    success && course < 2 ? t('Ďalšia trať', 'Next course') : t('Skúsiť znova', 'Try again');
  $('#splash').hidden = false;
  if (success) {
    completed = { course, keys: history };
    $('#record').hidden = false;
    if (mode === 'manual')
      store('sky.best.' + course, Math.max(p.score, read('sky.best.' + course, 0)));
  }
  label();
  hud();
  if (mode !== 'manual') {
    $('#proof').textContent = t(
      'Ukážka bez zápisu osobného rekordu',
      'Exhibition · no personal record'
    );
    return;
  }
  if (!success) return;
  try {
    const path = location.pathname.startsWith('/play/') ? '/api/sky' : '/api/lab';
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(completed),
      signal: AbortSignal.timeout(6000),
    });
    const proof = await res.json();
    if (id !== session) return;
    if (proof.score !== p.score || proof.hit !== p.hit) throw Error();
    $('#proof').textContent = t('✓ Overený let', '✓ Flight verified');
  } catch {
    if (id === session) $('#proof').textContent = t('Miestny výsledok', 'Local result');
  }
}
function fly() {
  const input =
    mode === 'pilot'
      ? coach(p, course, route)
      : mode === 'replay'
        ? parseInt(source[p.tick], 16)
        : (keys('left') ? 1 : 0) |
          (keys('right') ? 2 : 0) |
          (keys('up') ? 4 : 0) |
          (keys('down') ? 8 : 0);
  history += input.toString(16);
  const n = p.passed;
  advance(p, input, course, route);
  if (p.passed !== n) {
    lastCredit = p.tick;
    audio.play(p.last ? 660 : 133, 0.25, 'sine', p.last ? 1120 : 95);
  }
  if (p.end) finish();
  else if (p.tick % 4 === 0) hud();
}
function switchTrack(i) {
  course = i;
  air.build(i, rings(i));
  restart();
}
$('#track').onchange = (e) => switchTrack(+e.target.value);
$('#launch').onclick = () => (mode === 'idle' || p.end ? restart('manual') : pause());
$('#ai').onclick = () => restart('pilot');
$('#reset').onclick = () => restart();
$('#sfx').onclick = () => $('#sfx').setAttribute('aria-pressed', String(audio.toggle()));
$('#continue').onclick = () => {
  if (paused) return pause();
  if (p.end === 'finish' && course < 2) switchTrack(course + 1);
  restart('manual');
};
$('#record').onclick = () => {
  if (completed) download('skyweave-replay.json', JSON.stringify(completed), 'application/json');
};
$('#load').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 16000) throw Error();
    const v = JSON.parse(await file.text());
    replay(v.course, v.keys);
    switchTrack(v.course);
    restart('replay', v.keys);
  } catch {
    toast(t('Neplatný záznam letu.', 'Invalid flight replay.'));
  }
};
addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' && !e.repeat) pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused && mode !== 'idle' && !p.end) pause();
});
switchTrack(0);
let last = performance.now(),
  lag = 0,
  time = 0;
function frame(ts) {
  const dt = Math.max(0, Math.min(0.2, (ts - last) / 1000));
  last = ts;
  if (!paused && !p.end) {
    time += dt;
    if (mode !== 'idle') {
      lag += dt;
      while (lag >= DT && !p.end) {
        fly();
        lag -= DT;
      }
    }
  }
  air.render(p, time);
  requestAnimationFrame(frame);
}
air.render(p, 0);
ready();
requestAnimationFrame(frame);
