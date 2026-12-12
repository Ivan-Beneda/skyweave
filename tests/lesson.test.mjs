import test from 'node:test';
import assert from 'node:assert/strict';
import { section, tip } from '../src/lesson.js';
import { advance, coach, spawn, courses, rings, replay } from '../src/flight.ts';

test('each of the 38 practice starts is reproduced by its input prefix', () => {
  let checked = 0;
  courses.forEach((c, i) => {
    const simulation = spawn(),
      route = rings(i);
    for (let n = 0; n < c.count; n++) {
      const before = section(i, n);
      assert.deepEqual(before.p, simulation);
      assert.equal(before.keys.length, simulation.tick);
      assert.equal(before.marks.length, n);
      assert.equal(
        before.marks.reduce((a, b) => a + b, 0),
        simulation.score
      );
      assert.equal(before.route[n].d > simulation.d, true);
      while (simulation.passed === n && !simulation.end)
        advance(simulation, coach(simulation, i, route), i, route);
      assert.ok(simulation.last > 0);
      checked++;
    }
    const last = section(i, c.count - 1);
    while (!last.p.end) {
      const input = coach(last.p, i, last.route);
      last.keys += input.toString(16);
      advance(last.p, input, i, last.route);
    }
    assert.deepEqual(replay(i, last.keys), simulation);
  });
  assert.equal(checked, 38);
});
test('practice input cannot select a bogus or out of course checkpoint', () => {
  for (const pair of [
    [0, 10],
    [-1, 4],
    [12, 0],
    [1, -1],
    [2, 1.3],
    [1, '1'],
    [1, NaN],
  ])
    assert.throws(() => section(...pair), RangeError);
});
test('course cues have a centre dead zone, anticipate velocity and flag lift', () => {
  const p = spawn(),
    g = rings(0)[0];
  assert.deepEqual(tip(p, g, 0), { x: 0, y: 0, metres: 95, thermal: false, target: 7 });
  assert.equal(tip({ ...p, x: 8 }, g, 0).x, -1);
  assert.equal(tip({ ...p, x: 8, xSpeed: -15 }, g, 0).x, 0);
  assert.equal(tip({ ...p, y: 40 }, g, 0).y, 1);
  const { p: mid, route } = section(2, 2);
  assert.equal(tip({ ...mid, d: route[2].d - 54 }, route[2], 2).thermal, true);
});
