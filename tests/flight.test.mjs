import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, rings, courses, advance, coach, ground, replay } from '../src/flight.ts';
import { handle } from '../src/api.ts';
for (let i = 0; i < courses.length; i++)
  test('course ' + i + ' can be flown without missing a gate', () => {
    const route = rings(i),
      p = spawn();
    let keys = '';
    while (!p.end) {
      const input = coach(p, i, route);
      keys += input.toString(16);
      advance(p, input, i, route);
    }
    assert.equal(p.hit, route.length);
    assert.equal(p.end, 'finish');
    assert.deepEqual(replay(i, keys), p);
    assert.equal(handle({ keys, course: i }).score, p.score);
    assert.throws(() => replay(i, keys + '0'));
    assert.throws(() => handle({ course: i, keys, score: 1 }));
    for (const g of route) assert.ok(g.y > ground(g.x, g.d, i) + g.r);
  });
test('a dive ends in water and terminal states are immutable', () => {
  const p = spawn(),
    route = rings(0);
  while (!p.end) advance(p, 8, 0, route);
  assert.equal(p.end, 'water');
  const saved = { ...p };
  advance(p, 1, 0, route);
  assert.deepEqual(p, saved);
});
test('banking right moves east, spending speed on a climb reduces airspeed', () => {
  const a = spawn(),
    b = spawn(),
    route = rings(0);
  for (let n = 0; n < 100; n++) {
    advance(a, 6, 0, route);
    advance(b, 0, 0, route);
  }
  assert.ok(a.x > b.x && a.y > b.y && a.speed < b.speed);
});
test('reject incomplete and non-hex replays', () => {
  for (const x of ['', '0000', 'abc!', 'f'.repeat(7300)]) assert.throws(() => replay(0, x));
});
