// writing a property of null or undefined throws, also in sloppy code and where the object is only known when it runs.
// of other primitives sloppy code ignores it
const late = process.argv.length > 0;
const things = [ null, undefined, 5, true, 'text', 5n, Symbol('s'), { x: 1 }, [ 1 ], () => 1, new Proxy({}, {}) ];
const keys = [ 'x', 'other', 1, 70000, -1, .5, Symbol('key'), { toString: () => 'made' } ];

const sloppy = {
  computed(o, k) { o[k] = 1; },
  named(o) { o.x = 1; },
  number(o) { o[3] = 1; },
  added(o, k) { o[k] += 1; },
  counted(o, k) { o[k]++; },
  'when nullish'(o, k) { o[k] ??= 1; },
  'when falsy'(o) { o.absent ||= 1; },
  taken(o, k) { [ o[k] ] = [ 1 ]; },
  'taken by name'(o) { ({ x: o.x } = { x: 1 }); },
  'in a loop'(o, k) { for (o[k] of [ 1 ]); }
};
const strict = {
  computed(o, k) { 'use strict'; o[k] = 1; },
  named(o) { 'use strict'; o.x = 1; },
  number(o) { 'use strict'; o[3] = 1; }
};
const outcome = (f, o, k) => { try { f(late ? o : {}, k); return 'nothing'; } catch (e) { return e instanceof TypeError ? 'TypeError' : String(e); } };

let count = 0;
for (let round = 0; round < 3; round++) for (const [ mode, ways ] of [ [ 'sloppy', sloppy ], [ 'strict', strict ] ]) for (const way in ways) for (const o of things) for (const k of keys) {
  const primitive = o === null || typeof o !== 'object' && typeof o !== 'function';
  // a letter of the text is there, and what isn't undefined isn't written
  const want = o == null || mode === 'strict' && primitive ? 'TypeError' : 'nothing';
  if (typeof k === 'object' && o == null) continue;
  const got = outcome(ways[way], o, k);
  if (got !== want) throw new Error(`${mode}, ${way}, ${typeof o === 'symbol' ? 'symbol' : Array.isArray(o) ? 'array' : o === null ? null : typeof o}, ${String(k)}: ${got} instead of ${want}`);
  count++;
}
if (count !== 3 * 13 * 11 * 8 - 3 * 13 * 2) throw new Error(count);
