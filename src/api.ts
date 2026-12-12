import { replay } from './flight.ts';
export function handle(data: unknown) {
  if (
    !data ||
    typeof data !== 'object' ||
    !('course' in data) ||
    !('keys' in data) ||
    typeof data.course !== 'number' ||
    typeof data.keys !== 'string' ||
    Object.keys(data).length !== 2
  )
    throw Error('format');
  const p = replay(data.course, data.keys);
  return { score: p.score, hit: p.hit, ticks: p.tick };
}
