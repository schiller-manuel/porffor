// what process.env takes, and that dates stay dates in programs that use it
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: got ${got}, expected ${want}`);
};
const attempt = f => { try { return String(f()); } catch (e) { return e.name; } };
const n = process.argv.length; // 2, only known when it runs
const s = Symbol('s');

check('a symbol as key', attempt(() => { process.env[s] = 'a'; return 'set'; }), 'TypeError');
check('reading a symbol', process.env[s], undefined);
check('a symbol in it', s in process.env, false);
check('deleting a symbol', delete process.env[s], true);
check('a symbol as value', attempt(() => { process.env.KEY_A = s; return 'set'; }), 'TypeError');
check('nothing was set', process.env.KEY_A, undefined);
process.env.KEY_B = n;
check('a number', process.env.KEY_B, '2');
process.env[n] = n;
check('a number as key', process.env[2], '2');
check('it is there', n in process.env, true);
process.env.KEY_C = undefined;
check('undefined', process.env.KEY_C, 'undefined');
check('it is there too', 'KEY_C' in process.env, true);
check('deleted', delete process.env.KEY_C, true);
check('gone', 'KEY_C' in process.env, false);
process.env.KEY_D = { toString: () => 'text ' + n };
check('an object', process.env.KEY_D, 'text 2');
check('its keys', Object.keys(process.env).filter(k => /^(KEY_|2$)/.test(k)).sort().join(), '2,KEY_B,KEY_D');

const make = Symbol.for('make');
const unknown = JSON.parse('{}'); // nothing is known about what is read from it
unknown.date = new Date(n);
const from = (date, value) => {
  if (date && typeof date === 'object' && make in date) return date[make](value);
  if (date instanceof Date) return new date.constructor(value);
  return new Date(value);
};
check('from a date', from(unknown.date, 5) - 1, 4);
check('from a number', from(n, 6) - 1, 5);
class Day extends Date {
  [make](value) { return new Day(value * 10); }
  get kind() { return 'day'; }
}
unknown.day = new Day(n);
check('from its own', from(unknown.day, 7) - 1, 69);
check('of its class', from(unknown.day, 7).kind, 'day');
unknown.date[make] = value => value + 100;
check('put on the date', from(unknown.date, 5), 105);

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
