// calls of methods of functions, maps, sets, dates, regular expressions and promises by names only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const functions = [ 'apply', 'bind', 'call', 'toString' ], maps = [ 'clear', 'delete', 'entries', 'forEach', 'get', 'has', 'keys', 'set', 'values' ], sets = [ 'add', 'clear', 'delete', 'entries', 'forEach', 'has', 'keys', 'values' ];
const dates = [ 'getFullYear', 'getTime', 'toISOString', 'valueOf', 'getUTCDay', 'setUTCFullYear', 'toJSON' ], expressions = [ 'exec', 'test', 'toString' ], promises = [ 'then', 'catch', 'finally' ], errors = [ 'toString' ], math = [ 'max', 'min', 'floor', 'abs', 'pow', 'sqrt' ];
for (const x of [ functions, maps, sets, dates, expressions, promises, errors, math ]) if (process.argv.length > 5) x.push(process.argv[5]);
const used = [ (() => 1).apply, (() => 1).bind, (() => 1).call, new Map().clear, new Map().delete, new Map().entries, new Map().forEach, new Map().get, new Map().has, new Map().keys, new Map().set, new Map().values, new Set().add, new Set().clear, new Set().delete, new Set().entries, new Set().forEach, new Set().has, new Set().keys, new Set().values, new Date(0).getFullYear, new Date(0).getTime, new Date(0).toISOString, new Date(0).getUTCDay, new Date(0).setUTCFullYear, new Date(0).toJSON, /a/.exec, /a/.test, Promise.resolve().then, Promise.resolve().catch, Promise.resolve().finally, new Error('').toString, Math.max, Math.min, Math.floor, Math.abs, Math.pow, Math.sqrt ];
const text = (v, d = 0) => {
  if (v === undefined || v === null) return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'function') return 'f' + (d ? '' : ' ' + text(v(1, 2), 1));
  if (typeof v !== 'object') return String(v);
  if (d > 3) return '..';
  if (Array.isArray(v)) return '[' + Array.from(v, x => text(x, d + 1)).join(' ') + ']';
  if (v instanceof Map) return 'm' + text([ ...v ], d + 1);
  if (v instanceof Set) return 's' + text([ ...v ], d + 1);
  if (typeof v.next === 'function') return '<' + Array.from(v, x => text(x, d + 1)).join(' ') + '>';
  if (typeof v.then === 'function') return 'p';
  return '{' + Object.keys(v).map(k => k + ':' + text(v[k], d + 1)).join(' ') + '}';
};
class Item { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
const lines = [];
const run = (kind, names, make, args) => {
  for (const k of names) {
    if (kind === 'function' && k === 'toString') continue;
    const row = [];
    for (const give of args) for (const one of make) {
      const v = one();
      let r;
      try { r = v[k](...give()); } catch (e) { r = e.name; }
      row.push(text(r) + (kind === 'date' ? '' : '|' + text(v, 1)));
    }
    lines.push(kind + ' ' + k + ' ' + row.join('; '));
  }
};
function whole(a, b) { return [ this === undefined || this === globalThis ? 'none' : typeof this === 'object' && this !== null ? text(this, 2) : String(this), a, b, arguments.length ]; }
run('function', functions, [ () => whole, () => (a, b) => [ a, b ], () => whole.bind(new Item(1), 5) ], [ () => [], () => [ new Item(3), [ 'x', 'y' ] ], () => [ null, { length: 2, 0: 'p', 1: 'q' } ], () => [ 'self', 1 ], () => [ undefined, undefined ] ]);
run('map', maps, [ () => new Map([ [ 'a', new Item(1) ], [ 2, 'b' ] ]), () => new Map() ], [ () => [], () => [ 'a' ], () => [ 'a', new Item(9) ], () => [ (v, k, all) => { if (typeof k === 'number') all.set('seen', k); } ] ]);
run('set', sets, [ () => new Set([ 1, 'a', null ]), () => new Set() ], [ () => [], () => [ 'a' ], () => [ new Item(4) ], () => [ (v, k, all) => { if (v === 1) all.delete('a'); } ] ]);
run('date', dates, [ () => new Date(86400000 * 400), () => new Date(NaN) ], [ () => [], () => [ 2001 ] ]);
run('regexp', expressions, [ () => /a(b)?/g, () => /x/ ], [ () => [], () => [ 'cabab' ], () => [ { toString() { return 'ab'; } } ] ]);
run('error', errors, [ () => new TypeError('bad'), () => new Error('') ], [ () => [] ]);
run('math', math, [ () => Math ], [ () => [], () => [ 4 ], () => [ -2.5, '3' ], () => [ { valueOf: () => 16 }, 2 ] ]);
say(lines.join('\n'));
const store = new Map(), put = maps[7], take = maps[4];
store[put]('k', new Item(21));
say(store[take]('k').twice, store[take]('none'));
const all = new Set();
all[sets[0]](new Item(3));
for (const x of all) say(x.twice);
const waits = Promise.resolve(new Item(8));
(async () => {
  for (const k of promises) {
    let seen = 'no';
    const r = await waits[k](v => { seen = v === undefined ? 'nothing' : v.twice; return new Item(5); });
    say(k, seen, r === undefined ? r : r.twice);
  }
  const bad = Promise.reject(new Item(6));
  for (const k of promises) {
    let seen = 'no';
    try { const r = await bad[k](v => { seen = v === undefined ? 'nothing' : v.twice; return new Item(5); }); say(k, seen, r.twice); } catch (e) { say(k, seen, 'thrown', e.twice); }
  }
  say(used.length);
})();

const want = [
  "function apply [\"none\" undefined undefined 0]|f; [undefined undefined]|f; [\"{n:1}\" 5 undefined 1]|f; [\"{n:3}\" \"x\" \"y\" 2]|f; [\"x\" \"y\"]|f; [\"{n:1}\" 5 \"x\" 3]|f; [\"none\" \"p\" \"q\" 2]|f; [\"p\" \"q\"]|f; [\"{n:1}\" 5 \"p\" 3]|f; \"TypeError\"|f; \"TypeError\"|f; \"TypeError\"|f; [\"none\" undefined undefined 0]|f; [undefined undefined]|f; [\"{n:1}\" 5 undefined 1]|f\nfunction bind f [\"none\" 1 2 2]|f; f [1 2]|f; f [\"{n:1}\" 5 1 3]|f; f [\"{n:3}\" [\"x\" \"y\"] 1 3]|f; f [[\"x\" \"y\"] 1]|f; f [\"{n:1}\" 5 [\"x\" \"y\"] 4]|f; f [\"none\" {0:\"p\" 1:\"q\" length:2} 1 3]|f; f [{0:\"p\" 1:\"q\" length:2} 1]|f; f [\"{n:1}\" 5 {0:\"p\" 1:\"q\" length:2} 4]|f; f [\"{0:\\\"s\\\" 1:\\\"e\\\" 2:\\\"l\\\" 3:\\\"f\\\"}\" 1 1 3]|f; f [1 1]|f; f [\"{n:1}\" 5 1 4]|f; f [\"none\" undefined 1 3]|f; f [undefined 1]|f; f [\"{n:1}\" 5 undefined 4]|f\nfunction call [\"none\" undefined undefined 0]|f; [undefined undefined]|f; [\"{n:1}\" 5 undefined 1]|f; [\"{n:3}\" [\"x\" \"y\"] undefined 1]|f; [[\"x\" \"y\"] undefined]|f; [\"{n:1}\" 5 [\"x\" \"y\"] 2]|f; [\"none\" {0:\"p\" 1:\"q\" length:2} undefined 1]|f; [{0:\"p\" 1:\"q\" length:2} undefined]|f; [\"{n:1}\" 5 {0:\"p\" 1:\"q\" length:2} 2]|f; [\"{0:\\\"s\\\" 1:\\\"e\\\" 2:\\\"l\\\" 3:\\\"f\\\"}\" 1 undefined 1]|f; [1 undefined]|f; [\"{n:1}\" 5 1 2]|f; [\"none\" undefined undefined 1]|f; [undefined undefined]|f; [\"{n:1}\" 5 undefined 2]|f\nmap clear undefined|m[]; undefined|m[]; undefined|m[]; undefined|m[]; undefined|m[]; undefined|m[]; undefined|m[]; undefined|m[]\nmap delete false|m[[\"a\" ..] [2 \"b\"]]; false|m[]; true|m[[2 \"b\"]]; false|m[]; true|m[[2 \"b\"]]; false|m[]; false|m[[\"a\" ..] [2 \"b\"]]; false|m[]\nmap entries <[\"a\" {n:1}] [2 \"b\"]>|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <[\"a\" {n:1}] [2 \"b\"]>|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <[\"a\" {n:1}] [2 \"b\"]>|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <[\"a\" {n:1}] [2 \"b\"]>|m[[\"a\" ..] [2 \"b\"]]; <>|m[]\nmap forEach \"TypeError\"|m[[\"a\" ..] [2 \"b\"]]; \"TypeError\"|m[]; \"TypeError\"|m[[\"a\" ..] [2 \"b\"]]; \"TypeError\"|m[]; \"TypeError\"|m[[\"a\" ..] [2 \"b\"]]; \"TypeError\"|m[]; undefined|m[[\"a\" ..] [2 \"b\"] [\"seen\" 2]]; undefined|m[]\nmap get undefined|m[[\"a\" ..] [2 \"b\"]]; undefined|m[]; {n:1}|m[[\"a\" ..] [2 \"b\"]]; undefined|m[]; {n:1}|m[[\"a\" ..] [2 \"b\"]]; undefined|m[]; undefined|m[[\"a\" ..] [2 \"b\"]]; undefined|m[]\nmap has false|m[[\"a\" ..] [2 \"b\"]]; false|m[]; true|m[[\"a\" ..] [2 \"b\"]]; false|m[]; true|m[[\"a\" ..] [2 \"b\"]]; false|m[]; false|m[[\"a\" ..] [2 \"b\"]]; false|m[]\nmap keys <\"a\" 2>|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <\"a\" 2>|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <\"a\" 2>|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <\"a\" 2>|m[[\"a\" ..] [2 \"b\"]]; <>|m[]\nmap set m[[\"a\" {n:1}] [2 \"b\"] [undefined undefined]]|m[[\"a\" ..] [2 \"b\"] [undefined undefined]]; m[[undefined undefined]]|m[[undefined undefined]]; m[[\"a\" undefined] [2 \"b\"]]|m[[\"a\" undefined] [2 \"b\"]]; m[[\"a\" undefined]]|m[[\"a\" undefined]]; m[[\"a\" {n:9}] [2 \"b\"]]|m[[\"a\" ..] [2 \"b\"]]; m[[\"a\" {n:9}]]|m[[\"a\" ..]]; m[[\"a\" {n:1}] [2 \"b\"] [f undefined]]|m[[\"a\" ..] [2 \"b\"] [f undefined]]; m[[f undefined]]|m[[f undefined]]\nmap values <{n:1} \"b\">|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <{n:1} \"b\">|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <{n:1} \"b\">|m[[\"a\" ..] [2 \"b\"]]; <>|m[]; <{n:1} \"b\">|m[[\"a\" ..] [2 \"b\"]]; <>|m[]\nset add s[1 \"a\" null undefined]|s[1 \"a\" null undefined]; s[undefined]|s[undefined]; s[1 \"a\" null]|s[1 \"a\" null]; s[\"a\"]|s[\"a\"]; s[1 \"a\" null {n:4}]|s[1 \"a\" null {n:4}]; s[{n:4}]|s[{n:4}]; s[1 \"a\" null f]|s[1 \"a\" null f]; s[f]|s[f]\nset clear undefined|s[]; undefined|s[]; undefined|s[]; undefined|s[]; undefined|s[]; undefined|s[]; undefined|s[]; undefined|s[]\nset delete false|s[1 \"a\" null]; false|s[]; true|s[1 null]; false|s[]; false|s[1 \"a\" null]; false|s[]; false|s[1 \"a\" null]; false|s[]\nset entries <[1 1] [\"a\" \"a\"] [null null]>|s[1 \"a\" null]; <>|s[]; <[1 1] [\"a\" \"a\"] [null null]>|s[1 \"a\" null]; <>|s[]; <[1 1] [\"a\" \"a\"] [null null]>|s[1 \"a\" null]; <>|s[]; <[1 1] [\"a\" \"a\"] [null null]>|s[1 \"a\" null]; <>|s[]\nset forEach \"TypeError\"|s[1 \"a\" null]; \"TypeError\"|s[]; \"TypeError\"|s[1 \"a\" null]; \"TypeError\"|s[]; \"TypeError\"|s[1 \"a\" null]; \"TypeError\"|s[]; undefined|s[1 null]; undefined|s[]\nset has false|s[1 \"a\" null]; false|s[]; true|s[1 \"a\" null]; false|s[]; false|s[1 \"a\" null]; false|s[]; false|s[1 \"a\" null]; false|s[]\nset keys <1 \"a\" null>|s[1 \"a\" null]; <>|s[]; <1 \"a\" null>|s[1 \"a\" null]; <>|s[]; <1 \"a\" null>|s[1 \"a\" null]; <>|s[]; <1 \"a\" null>|s[1 \"a\" null]; <>|s[]\nset values <1 \"a\" null>|s[1 \"a\" null]; <>|s[]; <1 \"a\" null>|s[1 \"a\" null]; <>|s[]; <1 \"a\" null>|s[1 \"a\" null]; <>|s[]; <1 \"a\" null>|s[1 \"a\" null]; <>|s[]\ndate getFullYear 1971; NaN; 1971; NaN\ndate getTime 34560000000; NaN; 34560000000; NaN\ndate toISOString \"1971-02-05T00:00:00.000Z\"; \"RangeError\"; \"1971-02-05T00:00:00.000Z\"; \"RangeError\"\ndate valueOf 34560000000; NaN; 34560000000; NaN\ndate getUTCDay 5; NaN; 5; NaN\ndate setUTCFullYear NaN; NaN; 981331200000; 978307200000\ndate toJSON \"1971-02-05T00:00:00.000Z\"; null; \"1971-02-05T00:00:00.000Z\"; null\nregexp exec null|{}; null|{}; [\"ab\" \"b\"]|{}; null|{}; [\"ab\" \"b\"]|{}; null|{}\nregexp test false|{}; false|{}; true|{}; false|{}; true|{}; false|{}\nregexp toString \"/a(b)?/g\"|{}; \"/x/\"|{}; \"/a(b)?/g\"|{}; \"/x/\"|{}; \"/a(b)?/g\"|{}; \"/x/\"|{}\nerror toString \"TypeError: bad\"|{}; \"Error\"|{}\nmath max -Infinity|{}; 4|{}; 3|{}; 16|{}\nmath min Infinity|{}; 4|{}; -2.5|{}; 2|{}\nmath floor NaN|{}; 4|{}; -3|{}; 16|{}\nmath abs NaN|{}; 4|{}; 2.5|{}; 16|{}\nmath pow NaN|{}; NaN|{}; -15.625|{}; 256|{}\nmath sqrt NaN|{}; 2|{}; NaN|{}; 4|{}",
  '42 undefined',
  '6',
  'then 16 10',
  'catch no 16',
  'finally nothing 16',
  'then no thrown 12',
  'catch 12 10',
  'finally nothing thrown 12',
  '38'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
