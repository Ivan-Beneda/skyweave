/** World axes X east, Y altitude, D distance forward (rendered as -Z). Metres and seconds. */
export const DT = 1 / 60;
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const courses = [
  {
    name: ['Tichá zátoka', 'Stillwater Bay'],
    count: 10,
    radius: 16,
    amplitude: 19,
    wind: 0.65,
    spacing: 114,
  },
  {
    name: ['Horský priesmyk', 'Alpine Pass'],
    count: 13,
    radius: 14,
    amplitude: 34,
    wind: 2.1,
    spacing: 126,
  },
  {
    name: ['Severný vietor', 'North Wind'],
    count: 15,
    radius: 12,
    amplitude: 45,
    wind: 3.2,
    spacing: 134,
  },
] as const;
export type Ring = { x: number; y: number; d: number; r: number };
export function rings(course: number): Ring[] {
  const c = courses[course];
  return Array.from({ length: c.count }, (_, i) => ({
    x: i === 0 ? 0 : c.amplitude * (0.78 * Math.sin(i * 1.1) + 0.22 * Math.sin(i * 1.87)),
    y: 63 - i * 2.35 + (i ? Math.sin(i * 0.94) * (6 + course * 3.1) : 0),
    d: 95 + c.spacing * i,
    r: c.radius,
  }));
}
/** The player and the tessellated landscape use the same height field. */
export function ground(x: number, d: number, course: number): number {
  const edge =
    Math.abs(x - 12 * Math.sin(d * 0.009)) -
    (52 + 9 * Math.sin(d * 0.024 + 0.7 * course) + 12 * Math.cos(d * 0.014));
  const mountain =
    Math.max(0, edge) *
    (0.37 +
      0.17 * Math.sin(d * 0.012 + course + Math.sign(x) * 2.1) +
      0.12 * Math.cos(x * 0.023 - d * 0.016));
  const wave =
    5 * Math.sin(d * 0.03 + x * 0.06) +
    4 * Math.cos(x * 0.085 - d * 0.044) +
    2.5 * Math.cos(x * 0.121 + 0.15 * d);
  return Math.max(
    -12,
    mountain +
      wave -
      5 +
      Math.min(1, Math.max(0, edge / 100)) * 15 * Math.cos(d * 0.013 + x * 0.047)
  );
}
export type Plane = {
  x: number;
  y: number;
  d: number;
  roll: number;
  climb: number;
  xSpeed: number;
  speed: number;
  lift: number;
  tick: number;
  hit: number;
  passed: number;
  score: number;
  combo: number;
  last: number;
  end: 'water' | 'terrain' | 'misses' | 'finish' | 'timeout' | null;
};
export function spawn(): Plane {
  return {
    x: 0,
    y: 66,
    d: 0,
    roll: 0,
    climb: 0,
    xSpeed: 0,
    speed: 30,
    lift: 0,
    tick: 0,
    hit: 0,
    passed: 0,
    score: 0,
    combo: 0,
    last: 0,
    end: null,
  };
}
export const controls = { left: 1, right: 2, up: 4, down: 8 };
export function wind(p: Plane, i: number) {
  return courses[i].wind * (Math.sin(p.d * 0.034 + 0.33 * i) + 0.45 * Math.sin(p.tick * 0.0148));
}
export function thermal(x: number, d: number, r: Ring) {
  const q = ((x - r.x) / 21) ** 2 + ((d - r.d + 21) / 36) ** 2;
  return q < 1 ? 5 * (1 - q) ** 2 : 0;
}
export function advance(p: Plane, bits: number, course: number, gates: Ring[]) {
  if (p.end) return;
  const turn = (bits & 2 ? 1 : 0) - (bits & 1 ? 1 : 0),
    pitch = (bits & 4 ? 1 : 0) - (bits & 8 ? 1 : 0);
  p.roll += (turn * 0.94 - p.roll) * 0.069;
  p.xSpeed += (Math.sin(p.roll) * p.speed * 0.74 - p.xSpeed) * 0.052;
  const target = gates[p.passed];
  p.lift = p.passed % 3 === 2 ? thermal(p.x, p.d, target) : 0;
  const stall = clamp((p.speed - 16) / 8, 0, 1);
  const vertical =
    (pitch > 0 ? 10 * stall * pitch : 12 * pitch) -
    0.72 -
    1.6 * Math.abs(p.roll) +
    p.lift -
    (1 - stall) * 3;
  p.climb += (vertical - p.climb) * 0.059;
  p.speed = clamp(
    p.speed + ((31 - p.speed) * 0.49 - (p.climb + 0.72) * 0.32 - 0.55 * Math.abs(p.roll)) * DT,
    16,
    44
  );
  const prevX = p.x,
    prevY = p.y,
    prevD = p.d;
  p.x += (p.xSpeed + wind(p, course)) * DT;
  p.y = clamp(p.y + p.climb * DT, 0, 145);
  p.d += Math.sqrt(Math.max(144, p.speed * p.speed - p.xSpeed * p.xSpeed - p.climb * p.climb)) * DT;
  p.tick++;
  if (p.y < 1) p.end = 'water';
  else if (p.y < ground(p.x, p.d, course) + 1.2 || Math.abs(p.x) > 175) p.end = 'terrain';
  else if (p.tick > 7200) p.end = 'timeout';
  if (p.end) return;
  if (p.d >= target.d) {
    // Interpolate the actual crossing of the gate plane so one tick cannot skip a ring.
    const f = (target.d - prevD) / (p.d - prevD);
    const miss = Math.hypot(
      prevX + (p.x - prevX) * f - target.x,
      prevY + (p.y - prevY) * f - target.y
    );
    p.last = 0;
    if (miss <= target.r) {
      p.hit++;
      p.combo++;
      p.last = 100 + Math.round(100 * (1 - miss / target.r)) + Math.min(5, p.combo - 1) * 15;
      p.score += p.last;
    } else p.combo = 0;
    p.passed++;
    if (p.passed === gates.length)
      p.end = p.hit >= Math.ceil(gates.length * 0.7) ? 'finish' : 'misses';
  }
}
/** Feedback controller for the exhibition run, independently tested on every course. */
export function coach(p: Plane, i: number, route: Ring[]) {
  const g = route[p.passed],
    seconds = Math.max(0.35, (g.d - p.d) / p.speed);
  const dx = g.x - p.x - 0.24 * p.xSpeed - 0.38 * p.roll - wind(p, i) * Math.min(1.3, seconds);
  const dy = g.y - p.y - 0.23 * p.climb + 0.55 * Math.min(2, seconds);
  return (dx > 1.3 ? 2 : dx < -1.3 ? 1 : 0) | (dy > 1 ? 4 : dy < -1 ? 8 : 0);
}
export function replay(i: number, keys: string): Plane {
  if (
    !Number.isInteger(i) ||
    !courses[i] ||
    typeof keys !== 'string' ||
    keys.length > 7200 ||
    !/^[0-9a-f]+$/.test(keys)
  )
    throw Error('format');
  const p = spawn(),
    route = rings(i);
  for (const key of keys) {
    if (p.end) throw Error('extra');
    advance(p, parseInt(key, 16), i, route);
  }
  if (p.end !== 'finish') throw Error('not finished');
  return p;
}
