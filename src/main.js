import { $, ready, read, store, t, listenKeys, toast, download, sound } from './ui.js';
import { engine } from './scene.js';
import { advance, coach, spawn, rings, courses, replay, DT, wind } from './flight.ts';
import { section, tip } from './lesson.js';
import './style.css';
const audio = sound();
const icons = {
  sail: 'M1 7 11 4l11 3-9 1-1 6 3 2v1H9v-1l2-2-1-6Z',
  sound: 'M3 9h4l5-4v14l-5-4H3Zm13 0q3 3 0 6m3-9q6 6 0 12',
  silent: 'M3 9h4l5-4v14l-5-4H3Zm13 0 6 6m-6 0 6-6',
  steady: 'M3 12h6m6 0h6M5 6l3 2m8 0 3-2M6 17h12m-5-5a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',
  plane: 'm4 10 5 1L11 3l2 0 2 8 6 0v2l-7 2-1 5 2 1H9l2-1-1-5-7-2Z',
  play: 'M7 4 20 12 7 20Z',
  pause: 'M8 5v14m8-14v14',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  wind: 'M3 8h11c4 0 4-6 0-5q-1 0-2 1m-9 8h16q4-1 2-4m-18 8h11q5 1 2 5h-3',
  climb: 'M3 17 9 10l5 4 7-8m-6 0h6v6',
  ok: 'm4 12 6 6 10-12',
};
const svg = (name) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  icons[name] +
  '"/></svg>';
const serial = (i) => String(i + 1).padStart(2, '0');
const turnButtons = ['left', 'right', 'up', 'down'];
const names = [t('Vľavo', 'Left'), t('Vpravo', 'Right'), t('Stúpaj', 'Climb'), t('Klesaj', 'Dive')];
const soundLabel = t('Zvuk', 'Audio'),
  cameraLabel = t('Pevný horizont', 'Level horizon');
$('#app').innerHTML = `
<header class="station">
  <h1 aria-label="Skyweave"><svg aria-hidden="true" viewBox="0 0 60 30"><path fill="currentColor" d="M1 5 28 9 56 1 47 10 28 15 11 13ZM14 17 28 19 43 15 29 28Z"/></svg><span>Skyweave</span></h1>
  <div class="select"><select id="track" aria-label="${t('Letová trať', 'Flight course')}">${courses.map((c, i) => '<option value="' + i + '">' + serial(i) + '  /  ' + t(...c.name) + '</option>').join('')}</select>${svg('down')}</div>
  <button id="steady" title="${cameraLabel}" aria-label="${cameraLabel}" aria-pressed="false">${svg('steady')}<span>${cameraLabel}</span></button>
  <button id="sfx" aria-label="${soundLabel}" title="${soundLabel}" aria-pressed="false">${svg('silent')}</button>
</header>
<section class="viewport">
  <canvas aria-label="${t('Vetroň nad zálivom', 'Glider above the bay')}" tabindex="0"></canvas>
  <div id="briefing">
    <div class="briefInner">
     <strong class="plate"><i></i><span id="level"></span><span class="division">/</span><span id="routeLength"></span></strong>
     <h2 id="courseName"></h2>
     <p id="objective"></p>
     <div class="actions">
      <button id="launch" class="primary">${svg('play')}${t('Vzlietnuť', 'Take off')}</button>
      <button id="ai">${t('Ukážkový let', 'Pilot demo')}</button>
     </div>
    </div>
    <aside class="profile"><div class="profile-title"><strong>${t('Profil trate', 'Flight profile')}</strong><span id="personal"></span></div>
      <div id="profile"></div>
      <div class="routeActions"><button id="prev" aria-label="${t('Predošlá trať', 'Previous course')}">${svg('left')}</button>
        <span id="page"></span>
        <button id="next" aria-label="${t('Ďalšia trať', 'Next course')}">${svg('right')}</button></div>
    </aside>
  </div>
  <div id="hud" hidden>
    <div class="statusline">
       <div class="progress"><div><span id="counter"></span><strong id="points"></strong></div><div id="steps"></div></div>
       <button id="pause" aria-label="${t('Pozastaviť let', 'Pause flight')}">${svg('pause')}<span>${t('Pauza', 'Pause')}</span></button>
    </div>
    <div id="notice"><b id="flightMode"></b><button id="take" hidden></button></div>
    <div class="instruments">
      <div><span>${t('Výška', 'Altitude')}</span><strong id="height"></strong></div>
      <div><span>${t('Rýchlosť', 'Airspeed')}</span><strong id="v"></strong></div>
      <div><span>${t('Vietor', 'Crosswind')}</span><strong id="wind"></strong></div>
    </div>
    <div id="target"><span></span><strong></strong><b></b></div>
    <div id="announce" role="status"></div>
  </div>
  <div id="splash" hidden>
    <section>
      <p class="plate"><i></i><span id="callSign"></span></p>
      <h2 id="result"></h2>
      <p id="earned"></p>
      <div id="proof" role="status"></div>
      <div id="analysis" hidden></div>
      <div class="actions"><button class="primary" id="continue"></button><button id="reset">${t('Výber trate', 'Courses')}</button></div>
      <button id="record" hidden>↓ ${t('Uložiť let', 'Save flight')} · JSON</button>
    </section>
  </div>
</section>
<div class="pad" hidden>${turnButtons.map((key, i) => '<button data-key="' + key + '" aria-label="' + names[i] + '">' + svg(key) + '<span>' + names[i] + '</span></button>').join('')}</div>
<div class="strip">
  <div><kbd>A</kbd><kbd>D</kbd>${t('Náklon', 'Bank')}</div>
  <div><kbd>W</kbd><kbd>S</kbd>${t('Výška', 'Pitch')}</div>
  <div><kbd>P</kbd>${t('Pauza', 'Pause')}</div>
  <p>${t('Šípkami môžeš ovládať celý let.', 'Arrow keys work throughout the flight.')}</p>
</div>
<details id="training">
<summary>${t('Letecká škola', 'Flight school')}<span>${t('Tréning od ľubovoľnej brány', 'Practise from any gate')}</span></summary>
<div class="lesson">
  <div>
   <h3>${t('Ako letieť', 'Flying the course')}</h3>
   <p>${t('Mier do stredu oranžovej brány. Zatáčaj krátkymi dotykmi a náklon vyrovnaj ešte pred stredom. Tyrkysové šípky pod bránou označujú stúpavý prúd.', 'Aim through the orange ring. Bank in short taps, releasing the turn early. Turquoise arrows below a ring mark rising air.')}</p>
   <p>${t('Šípky v navigácii ukazujú, ktorým smerom korigovať let. Prelet stredom a séria bez chyby pridávajú body.', 'Follow the guidance arrows to adjust your course. Centre hits and consecutive gates score extra points.')}</p>
  </div>
  <div><h3>${t('Tréning', 'Practice')}</h3>
   <p>${t('Vyber bránu. Inštruktor ťa privedie na začiatok úseku. Kedykoľvek si môžete vymeniť riadenie. Tréning sa nepočíta do rekordov.', 'Choose a gate. The instructor brings you to the start of that section. Swap control at any time. Practice cannot set a personal best.')}</p>
   <div class="practice"><select id="lesson" aria-label="${t('Brána', 'Gate')}"></select><button id="train">${t('Trénovať', 'Practise')}</button></div>
  </div>
  <div><h3>${t('Denník letov', 'Flight log')}</h3>
    <p>${t('Po dokončení trate si ulož záznam. Tu ho prehráš alebo počas neho prevezmeš riadenie do vlastných rúk.', 'Save a recording after a completed flight. Load it here to watch or take the controls yourself.')}</p>
    <button id="load">↑ ${t('Načítať záznam', 'Load replay')}</button><input id="file" type="file" hidden accept=".json,application/json">
  </div>
</div></details>`;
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
  c.tabIndex = 0;
  c.setAttribute('aria-label', t('Záložné zobrazenie trate', 'Instrument view'));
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
let marks = [];
let steady = read('sky.steady', matchMedia('(prefers-reduced-motion: reduce)').matches) === true;
const difficulty = [
  [t('Pokojný vzduch', 'Calm air'), '01'],
  [t('Horský vietor', 'Mountain air'), '02'],
  [t('Silný vietor', 'Strong winds'), '03'],
];
function profile() {
  const routeName = t(...courses[course].name);
  $('#courseName').textContent = routeName;
  $('#callSign').textContent = serial(course) + '  /  ' + routeName;
  $('#level').textContent = difficulty[course][0];
  $('#page').textContent = serial(course) + ' / 03';
  $('#routeLength').textContent =
    (route.at(-1).d / 1000).toLocaleString(t('sk', 'en'), {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' km';
  const need = Math.ceil(route.length * 0.7);
  $('#objective').textContent = t(
    'Preleť aspoň ' + need + ' z ' + route.length + ' brán.',
    'Fly through at least ' + need + ' of ' + route.length + ' gates.'
  );
  const best = read('sky.best.' + course, 0);
  $('#personal').textContent = best
    ? t('Rekord ', 'Best ') + best
    : route.length + t(' brán', ' gates');
  $('#lesson').innerHTML = route
    .map(
      (g, i) =>
        '<option value="' +
        i +
        '">' +
        t('Brána ', 'Gate ') +
        serial(i) +
        ' / ' +
        route.length +
        '</option>'
    )
    .join('');
  const coords = route.map((g) => [
    Math.round((g.d / route.at(-1).d) * 245) + 6,
    Math.round((90 - g.y) * 0.71) + 6,
  ]);
  const points = coords.map((c) => c.join(',')).join(' ');
  $('#profile').innerHTML =
    '<svg viewBox="0 0 258 72" aria-hidden="true"><path stroke="#bce2ef55" stroke-dasharray="3 5" d="M1 12h256M1 34h256M1 56h256"/><polygon points="0,72 0,24 ' +
    points +
    ' 251,72" fill="#61d6d733"/><polyline fill="none" stroke="#adf1e4" stroke-width="2" points="0,24 ' +
    points +
    '"/>' +
    coords
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (i % 3 === 2 ? 4 : 3) +
          '" fill="' +
          (i % 3 === 2 ? '#54ffea' : '#ffc278') +
          '" stroke="#123b44"/>'
      )
      .join('') +
    '</svg>';
}
function label() {
  const idle = mode === 'idle',
    stage = idle ? 'idle' : p.end ? 'end' : paused ? 'pause' : mode;
  $('#app').dataset.state = stage;
  $('#briefing').hidden = !idle;
  $('#hud').hidden = idle || paused || !!p.end;
  $('.pad').hidden = idle || paused || !!p.end;
  $('#splash').hidden = idle || (!paused && !p.end);
  $('#track').disabled = !idle;
  $('#training').hidden = !idle;
  $('#steady').setAttribute('aria-pressed', String(steady));
  $('#take').hidden = mode === 'manual';
  $('#take').textContent =
    mode === 'practice' ? t('Zapnúť pilota', 'Pilot on') : t('Prevziať riadenie', 'Take control');
  $('#flightMode').textContent =
    {
      pilot: t('Inštruktor', 'Instructor'),
      replay: t('Záznam', 'Replay'),
      practice: t('Tréning', 'Practice'),
    }[mode] || '';
  $('#notice').hidden = mode === 'manual';
}
function focusFlight() {
  $('#training').open = false;
  const canvas = $('canvas');
  canvas.focus({ preventScroll: true });
  const box = canvas.getBoundingClientRect();
  if (box.top < 0 || box.bottom > innerHeight + 8) canvas.scrollIntoView({ block: 'nearest' });
}
function restart(next = 'idle', input = '', offset = 0) {
  session++;
  mode = next;
  paused = false;
  source = input;
  const start = section(course, offset);
  p = start.p;
  route = start.route;
  marks = start.marks;
  history = start.keys;
  lag = 0;
  lastCredit = -100;
  completed = null;
  $('#track').value = course;
  $('#record').hidden = true;
  $('#analysis').hidden = true;
  $('#proof').textContent = '';
  $('#steps').innerHTML = route.map(() => '<i></i>').join('');
  $('#announce').textContent = '';
  if (next === 'idle') profile();
  label();
  hud();
  if (next !== 'idle') focusFlight();
}
function pause() {
  if (mode === 'idle' || p.end) return;
  paused = !paused;
  if (paused) {
    $('#result').textContent = t('Let pozastavený', 'Flight paused');
    $('#earned').textContent = t('Brána ', 'Gate ') + serial(p.passed) + ' / ' + route.length;
    $('#continue').textContent = t('Pokračovať', 'Resume');
  } else focusFlight();
  label();
  if (paused) $('#continue').focus({ preventScroll: true });
}
function hud() {
  const g = route[p.passed],
    w = wind(p, course);
  $('#height').textContent = Math.round(p.y) + ' m';
  $('#v').textContent = Math.round(p.speed * 3.6) + ' km/h';
  $('#wind').textContent =
    (Math.abs(w) < 0.05 ? '' : w > 0 ? '→ ' : '← ') + Math.abs(w).toFixed(1) + ' m/s';
  $('#counter').textContent = t('Brány ', 'Gates ') + p.hit + ' / ' + route.length;
  $('#points').textContent = p.score + ' ' + t('b', 'pts');
  $('#steps')
    .querySelectorAll('i')
    .forEach((el, i) => {
      const next =
        marks[i] === undefined ? (i === p.passed ? 'now' : '') : marks[i] ? 'hit' : 'miss';
      if (el.className !== next) el.className = next;
    });
  if (g && !p.end) {
    const n = tip(p, g, course),
      x = n.x > 0 ? 'right' : n.x < 0 ? 'left' : '',
      y = n.y > 0 ? 'up' : n.y < 0 ? 'down' : '';
    $('#target span').textContent = n.thermal
      ? t('Stúpanie', 'Lift')
      : t('Brána ', 'Gate ') + serial(p.passed);
    $('#target strong').textContent = n.metres + ' m';
    const code = (x || '') + (y || '') || 'ok';
    if ($('#target b').dataset.tip !== code) {
      $('#target b').dataset.tip = code;
      $('#target b').innerHTML =
        (x ? svg(x) : '') + (y ? svg(y) : '') + (!x && !y ? svg('ok') : '');
      $('#target b').setAttribute(
        'aria-label',
        [x, y]
          .filter(Boolean)
          .map((c) => names[turnButtons.indexOf(c)])
          .join(', ') || t('Drž smer', 'On course')
      );
    }
    $('#target').classList.toggle('lift', n.thermal);
  }
  const message =
    p.tick - lastCredit < 58 && !p.end
      ? p.last
        ? '+' + p.last + (p.combo >= 2 ? t('  ·  séria ', '  ·  streak ') + p.combo : '')
        : t('Mimo', 'Missed')
      : '';
  if ($('#announce').textContent !== message) $('#announce').textContent = message;
}
function controlSwap() {
  if (mode === 'idle' || mode === 'manual' || paused || p.end) return;
  mode = mode === 'practice' ? 'pilot' : 'practice';
  label();
  focusFlight();
}
function debrief() {
  const out = $('#analysis');
  out.hidden = false;
  out.innerHTML =
    '<small>' +
    t('Vyber bránu na tréning', 'Choose a gate to practise') +
    '</small><div>' +
    route
      .map((_, i) => {
        const name =
          marks[i] === undefined
            ? t('Nedosiahnutá', 'Not reached')
            : marks[i]
              ? marks[i] + t(' bodov', ' points')
              : t('Minutá', 'Missed');
        const title = t('Brána ', 'Gate ') + serial(i) + ' · ' + name;
        return (
          '<button class="' +
          (marks[i] ? 'pass' : marks[i] === 0 ? 'miss' : '') +
          '" title="' +
          title +
          '" aria-label="' +
          title +
          '" data-section="' +
          i +
          '">' +
          serial(i) +
          '</button>'
        );
      })
      .join('') +
    '</div>';
}
async function finish() {
  const id = session,
    success = p.end === 'finish';
  $('#result').textContent = {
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
  debrief();
  if (success) {
    completed = { course, keys: history };
    $('#record').hidden = false;
    if (mode === 'manual')
      store('sky.best.' + course, Math.max(p.score, read('sky.best.' + course, 0)));
  }
  label();
  hud();
  $('#continue').focus({ preventScroll: true });
  if (mode !== 'manual') {
    $('#proof').textContent = t(
      'Tréning a ukážky nemenia osobný rekord.',
      'Practice and demos do not change your record.'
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
    marks.push(p.last);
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
$('#launch').onclick = () => restart('manual');
$('#ai').onclick = () => restart('pilot');
$('#pause').onclick = pause;
$('#prev').onclick = () => switchTrack((course + 2) % 3);
$('#next').onclick = () => switchTrack((course + 1) % 3);
$('#reset').onclick = () => {
  restart();
  $('#launch').focus({ preventScroll: true });
};
$('#steady').onclick = () => {
  steady = !steady;
  store('sky.steady', steady);
  label();
};
$('#sfx').onclick = () => {
  const on = audio.toggle();
  $('#sfx').setAttribute('aria-pressed', String(on));
  $('#sfx').innerHTML = svg(on ? 'sound' : 'silent');
  if (on) audio.play(435, 0.16, 'sine', 740);
};
$('#analysis').onclick = (e) => {
  const b = e.target.closest('button[data-section]');
  if (b) restart('practice', '', +b.dataset.section);
};
$('#train').onclick = () => restart('practice', '', +$('#lesson').value);
$('#take').onclick = controlSwap;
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
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.repeat ||
    /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
  )
    return;
  if (e.code === 'KeyP' || e.code === 'Escape') pause();
  else if (e.code === 'KeyC') controlSwap();
  else if (e.code === 'KeyR' && mode !== 'idle' && !p.end && !paused) {
    restart(mode === 'manual' ? 'manual' : 'practice');
  }
});
addEventListener('blur', () => {
  if (!paused && mode !== 'idle' && !p.end) pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused && mode !== 'idle' && !p.end) pause();
});
let last = performance.now(),
  lag = 0,
  time = 0;
function frame(ts) {
  const dt = Math.max(0, Math.min(0.2, (ts - last) / 1000));
  last = ts;
  if (!paused && !p.end) {
    time += dt;
    if (mode !== 'idle') {
      lag += dt * (mode === 'practice' ? 0.72 : 1);
      while (lag >= DT && !p.end) {
        fly();
        lag -= DT;
      }
    }
  }
  air.render(p, time, steady, mode === 'idle');
  requestAnimationFrame(frame);
}
switchTrack(0);
air.render(p, 0, steady, true);
ready();
requestAnimationFrame(frame);
