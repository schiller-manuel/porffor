// time where it can't be known
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const now = Date.now();
const year = new Date(now).getFullYear();
const text = 'at ' + now;
const id = now.toString(36);
const big = now * 2, half = now / 2, odd = now % 2;
const table = { [now]: 'x' };
const max = Math.max(now, 5);
const ordered = [ 3, now, 1 ].sort((a, b) => a - b);
class Clock { constructor() { this.start = Date.now(); this.laps = 0; } lap() { this.laps++; return Date.now() - this.start; } }
const clock = new Clock();
const cache = new Map([ [ 'start', now ] ]);
let last = Date.now();
export function tick() { const t = Date.now(), d = t - last; last = t; return d; }
const lapse = tick();
say(year > 2020, text.length, id.length > 6, big / 2 === now, half * 2 === now, odd === 0 || odd === 1);
say(Object.keys(table).length, max === now, ordered[2] === now, ordered[0]);
say(clock.lap() >= 0, clock.lap() < 5000, clock.laps, cache.get('start') === now, lapse >= 0 && lapse < 5000, tick() >= 0);

const want = [
  'true 16 true true true true',
  '1 true true 1',
  'true true 2 true true true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
