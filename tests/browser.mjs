import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const remote = process.env.QA_BASE?.replace(/\/$/, '');
async function withPage(run, { fast = false, width = 1100, height = 800, touch = false } = {}) {
  const server = remote ? null : await (await import('../scripts/serve.mjs')).listen();
  const base = remote
    ? remote + '/play/skyweave/'
    : 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: 'reduce',
        hasTouch: touch,
      }),
      errors = [];
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => errors.push(e.message));
    if (fast)
      await page.addInitScript(() => {
        // Advance the RAF clock and thin expensive WebGL draws only in this test.
        // Browser input and game physics/replay logic are unchanged.
        let frame = 0,
          t = performance.now();
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (cb) =>
          cb.name.includes('Injected')
            ? raf(cb)
            : setTimeout(() => {
                frame++;
                t += 200;
                cb(t);
              }, 4);
        for (const name of [
          'drawArrays',
          'drawElements',
          'drawArraysInstanced',
          'drawElementsInstanced',
        ]) {
          const fn = WebGL2RenderingContext.prototype[name];
          WebGL2RenderingContext.prototype[name] = function (...args) {
            if (frame < 4 || frame % 24 === 0) return fn.apply(this, args);
          };
        }
      });
    const el = (s) => page.locator(s),
      click = (s) => el(s).click(),
      text = (s) => el(s).innerText();
    const go = async (lang = 'en') => {
      await page.goto(base + '?lang=' + lang, { waitUntil: 'domcontentloaded' });
      await el('body[data-ready=true]').waitFor();
      await page.evaluate(() => document.fonts.ready);
    };
    const file = async (selector) => {
      const [download] = await Promise.all([page.waitForEvent('download'), click(selector)]);
      return { name: download.suggestedFilename(), buffer: await readFile(await download.path()) };
    };
    const check = async () => {
      const result = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
        return [
          document.documentElement.scrollWidth <= innerWidth + 1,
          ids.filter((s, i) => ids.indexOf(s) !== i),
        ];
      });
      assert.deepEqual(result, [true, []]);
    };
    await run({ p: page, el, go, click, text, file, check });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server?.closeAllConnections();
    server?.close();
  }
}

test('All three courses, correct training feedback, export and replay', () =>
  withPage(
    async ({ p, el, go, click, text, file, check }) => {
      await go();
      for (let i = 0; i < 3; i++) {
        await el('#track').selectOption(String(i));
        const size = [10, 13, 15][i];
        assert.equal(await el('#lesson option').count(), size);
        await click('#ai');
        await el('#app[data-state="end"]').waitFor();
        assert.match(await text('#result'), /complete/);
        assert.equal(await el('#analysis button.pass').count(), size);
        assert.equal(await p.evaluate((n) => localStorage.getItem('ib.sky.best.' + n), i), null);
        await check();
        const dl = await file('#record'),
          record = JSON.parse(dl.buffer);
        assert.equal(record.course, i);
        assert.match(record.keys, /^[a-f0-9]+$/);
        if (i === 1) {
          await click('#reset');
          await click('summary');
          await el('#file').setInputFiles({
            name: 'flight.json',
            mimeType: 'application/json',
            buffer: dl.buffer,
          });
          await el('#app[data-state="end"]').waitFor();
          assert.equal(await el('#analysis button.pass').count(), size);
          assert.match(await text('#proof'), /Practice/);
        }
        await click('#reset');
      }
    },
    { fast: true }
  ));
test('A complete solo flight verifies on the server and is replayable', () =>
  withPage(
    async ({ p, el, go, click, text, file }) => {
      await go();
      await click('#launch');
      await el('#app[data-state="end"]').waitFor();
      await p.waitForFunction(() =>
        document.querySelector('#proof').textContent.includes('verified')
      );
      const dl = await file('#record');
      assert.equal(JSON.parse(dl.buffer).course, 0);
      await click('#reset');
      assert.match(await text('#personal'), /Best/);
      await click('summary');
      await el('#file').setInputFiles({
        name: 'bad.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{"course":3,"keys":"ff"}'),
      });
      assert.match(await text('.notice-toast'), /Invalid/);
    },
    { fast: true }
  ));
test('Skip to gate 8, take over, blur, resume and return to courses', () =>
  withPage(async ({ p, el, go, click, text, check }) => {
    await go('sk');
    const mode = () => el('#app').getAttribute('data-state');
    assert.equal(await el('#steady').getAttribute('aria-pressed'), 'true');
    await click('#steady');
    await click('#sfx');
    assert.equal(await el('#steady').getAttribute('aria-pressed'), 'false');
    assert.equal(await el('#sfx').getAttribute('aria-pressed'), 'true');
    await click('#prev');
    assert.equal(await el('#track').inputValue(), '2');
    await click('summary');
    await el('#lesson').selectOption('7');
    await click('#train');
    assert.equal(await mode(), 'practice');
    assert.equal(await el('#steps .hit').count(), 7);
    await click('#take');
    assert.equal(await mode(), 'pilot');
    await p.keyboard.press('c');
    assert.equal(await mode(), 'practice');
    await p.evaluate(() => window.dispatchEvent(new Event('blur')));
    assert.equal(await mode(), 'pause');
    assert.match(await text('#result'), /pozastavený/);
    await click('#continue');
    assert.equal(await mode(), 'practice');
    await p.keyboard.press('p');
    await click('#reset');
    assert.equal(await mode(), 'idle');
    await check();
  }));
test('Touch steering, phone, narrow landscape and focus while paused', () =>
  withPage(
    async ({ p, el, go, click, check }) => {
      await go('sk');
      for (const w of [320, 375, 576, 577, 730, 745, 820, 1024]) {
        await p.setViewportSize({ width: w, height: 820 });
        await check();
        const area = await el('canvas').boundingBox(),
          launch = await el('#launch').boundingBox();
        assert.ok(launch.y + launch.height <= area.y + area.height + 1);
      }
      await p.setViewportSize({ width: 390, height: 790 });
      await el('#launch').tap();
      const client = await p.context().newCDPSession(p);
      const points = await Promise.all(
        ['left', 'up'].map(async (key, id) => {
          const box = await el('[data-key=' + key + ']').boundingBox();
          return { id, x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
        })
      );
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
      await p.waitForFunction(() => parseInt(document.querySelector('#height').textContent) > 68);
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await el('#pause').tap();
      assert.equal(await el('#app').getAttribute('data-state'), 'pause');
      await p.setViewportSize({ width: 844, height: 390 });
      await el('#continue').tap();
      await check();
      const bottom = await el('[data-key=down]').boundingBox();
      assert.ok(bottom.y + bottom.height <= 391);
    },
    { touch: true, width: 390 }
  ));
