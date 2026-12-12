import { advance, coach, rings, spawn, courses } from './flight.ts';

// Each section is reached through normal physics. The practice clock, wind,
// momentum and previous gates all refer to the same tick as the input prefix.
export function section(course, index) {
  if (
    !Number.isInteger(course) ||
    !courses[course] ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= courses[course].count
  ) {
    throw RangeError('Unknown gate');
  }
  const route = rings(course),
    p = spawn(),
    marks = [];
  let keys = '';
  while (p.passed < index && !p.end) {
    const input = coach(p, course, route);
    keys += input.toString(16);
    const count = p.passed;
    advance(p, input, course, route);
    if (p.passed !== count) marks.push(p.last);
  }
  if (p.end) throw Error('Could not reach this gate');
  return { p, route, marks, keys };
}

export function tip(p, gate, course) {
  const x = gate.x - p.x - 0.28 * p.xSpeed;
  const y = gate.y - p.y - 0.28 * p.climb;
  const max = Math.min(7, gate.r * 0.36);
  return {
    x: Math.abs(x) > max ? Math.sign(x) : 0,
    y: Math.abs(y) > max ? Math.sign(y) : 0,
    metres: Math.max(0, Math.ceil(gate.d - p.d)),
    thermal: p.passed % 3 === 2 && gate.d - p.d < 55,
    target: Math.ceil(courses[course].count * 0.7),
  };
}
