// keys that are converted, once
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
let n = 0;
const key = { toString() { n++; return 'a'; } }, any = JSON.parse('{"a":1}'), list = [ { a: 1, b: 2 }, any, { b: 1 }, JSON.parse('{"b":1}') ];
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), hasOwn = (o, k) => Object.hasOwn(o, k);
for (const o of list) say(has(o, key), hasOwn(o, key), n);
const s = Symbol('q'), withS = { a: 1, [s]: 2 }, more = JSON.parse('{"a":1}'); more[s] = 3;
const hs = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
for (const o of [ withS, more, { a: 1 } ]) say(hs(o, s), hs(o, 'a'), hs(o, Symbol('q')));
const tags = [ { [Symbol.toStringTag]: 'Mine' }, any, new (class Q { get [Symbol.toStringTag]() { return 'Q'; } })(), {}, [], new Error('x'), Promise.resolve(1) ];
for (const o of tags) say(Object.prototype.toString.call(o), String(o).length > 0);

const want = [
  'true true 2',
  'true true 4',
  'false false 6',
  'false false 8',
  'true true false',
  'true true false',
  'false true false',
  '[object Mine] true',
  '[object Object] true',
  '[object Q] true',
  '[object Object] true',
  '[object Array] false',
  '[object Error] true',
  '[object Promise] true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
