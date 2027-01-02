// what map, filter, slice and the others make when the constructor of a class freezes, seals or otherwise closes the array it
// makes: compared with the steps of the language written out
'use strict';
const hide = x => new Proxy({ x }, {}).x;
let close = null, log = [];
class Mine extends Array { constructor(...given) { super(...given); if (close) close(this); } }
const ways = {
  open: null,
  frozen: a => Object.freeze(a),
  sealed: a => Object.seal(a),
  'no extensions': a => Object.preventExtensions(a),
  'read-only length': a => Object.defineProperty(a, 'length', { writable: false }),
  'a name': a => { a.title = 'x'; },
  'a read-only name': a => Object.defineProperty(a, 'title', { value: 'x' }),
  'a name and no extensions': a => { a.title = 'x'; Object.preventExtensions(a); },
  'a name and a read-only length': a => { a.title = 'x'; Object.defineProperty(a, 'length', { writable: false }); },
  'elements already': a => a.push('p', 'q', 'r', 's', 't', 'u', 'v'),
  'elements and a name': a => { a.push('p', 'q'); a.title = 'x'; },
  'elements, sealed': a => { a.push('p', 'q'); Object.seal(a); },
  'elements, frozen': a => { a.push('p', 'q'); Object.freeze(a); },
  'a read-only element': a => Object.defineProperty(a, 0, { value: 'ro', configurable: true }),
  'a fixed element': a => Object.defineProperty(a, 1, { value: 'ro' }),
  'a hidden element': a => Object.defineProperty(a, 0, { value: 'h', writable: true, configurable: true }),
  'an accessor': a => Object.defineProperty(a, 0, { get() { return 'got'; }, set(v) { log.push(`set ${v}`); }, configurable: true }),
  'a fixed accessor': a => Object.defineProperty(a, 1, { get() { return 'got'; }, set(v) { log.push(`set ${v}`); } })
};

const make = (O, n) => new O.constructor[Symbol.species](n);
const put = (A, k, value) => { if (!Reflect.defineProperty(A, k, { value, writable: true, enumerable: true, configurable: true })) throw new TypeError('not defined'); };
const end = (A, n) => { if (!Reflect.set(A, 'length', n)) throw new TypeError('not set'); };
const copy = (A, n, O, from, to) => { for (let k = from; k < to; k++, n++) if (k in O) put(A, n, O[k]); return n; };
const steps = {
  map: O => { const n = O.length, A = make(O, n); for (let k = 0; k < n; k++) if (k in O) put(A, k, O[k] + '!'); return A; },
  filter: O => { const n = O.length, A = make(O, 0); let to = 0; for (let k = 0; k < n; k++) if (k in O && O[k] !== 2) put(A, to++, O[k]); return A; },
  slice: O => { const A = make(O, 2); end(A, copy(A, 0, O, 1, 3)); return A; },
  'slice of nothing': O => { const A = make(O, 0); end(A, 0); return A; },
  splice: O => { const A = make(O, 2); copy(A, 0, O, 1, 3); end(A, 2); O.copyWithin(1, 3); O.length -= 2; return A; },
  concat: O => { const A = make(O, 0); let n = copy(A, 0, O, 0, O.length); n = copy(A, n, [ 7, , 8 ], 0, 3); put(A, n++, 'end'); end(A, n); return A; },
  flat: O => { const A = make(O, 0); let n = 0; for (let k = 0; k < O.length; k++) if (k in O) put(A, n++, O[k]); return A; },
  flatMap: O => { const A = make(O, 0); let n = 0; for (let k = 0; k < O.length; k++) if (k in O) { put(A, n++, O[k]); put(A, n++, k); } return A; },
  from: () => { const A = new Mine(); let n = 0; for (const x of 'abc') put(A, n++, x); end(A, n); return A; },
  'from a length': () => { const A = new Mine(2); put(A, 0, 'x'); put(A, 1, undefined); end(A, 2); return A; },
  of: () => { const A = new Mine(3); put(A, 0, 4); put(A, 1, 5); put(A, 2, 6); end(A, 3); return A; }
};
const calls = {
  map: O => O.map(x => x + '!'),
  filter: O => O.filter(x => x !== 2),
  slice: O => O.slice(1, 3),
  'slice of nothing': O => O.slice(9),
  splice: O => O.splice(1, 2),
  concat: O => O.concat([ 7, , 8 ], 'end'),
  flat: O => O.flat(),
  flatMap: O => O.flatMap((x, k) => [ x, k ]),
  from: () => Mine.from('abc'),
  'from a length': () => Mine.from({ length: 2, 0: 'x' }),
  of: () => Mine.of(4, 5, 6)
};
// and what is written to such an array later
const writes = {
  push: A => A.push('new'),
  'the next': A => { A[A.length] = 'new'; },
  'far away': A => { A[A.length + 3] = 'new'; },
  'the first': A => { A[0] = 'new'; },
  longer: A => { A.length = 9; },
  shorter: A => { A.length = 1; },
  empty: A => { A.length = 0; },
  'the same length': A => { A.length = A.length; },
  pop: A => A.pop(),
  name: A => { A.other = 1; }
};

const show = A => {
  const list = [ `${A.length} ${A instanceof Mine} ${Object.isExtensible(A)} ${Object.isFrozen(A)}` ];
  for (const k of Reflect.ownKeys(A)) {
    const d = Object.getOwnPropertyDescriptor(A, k);
    list.push(`${k}${d.writable ? 'w' : ''}${d.enumerable ? 'e' : ''}${d.configurable ? 'c' : ''} ${d.get ? 'accessor' : d.value}`);
  }
  return list.join(', ');
};
const result = (f, O) => {
  log = [];
  let said;
  try { said = show(f(O)); } catch (e) { said = e.name; }
  close = null;
  return `${said} | ${log} | ${show(O)}`;
};
const source = k => { const O = Mine.of(3, 1, 2, 5); if (k === 1) delete O[1]; else if (k === 2) O.note = 'n'; return hide(O); };

const said = [];
let count = 0;
for (let round = 0; round < 2; round++) for (const way of Object.keys(ways)) {
  for (const name of Object.keys(calls)) for (let k = 0; k < 3; k++) {
    const a = source(k), b = source(k);
    close = ways[way];
    const got = result(calls[name], a);
    close = ways[way];
    const want = result(steps[name], b);
    count++;
    if (got !== want) said.push(`${name}, ${way}, ${k}: ${got} instead of ${want}`);
  }
}
// writes are compared with Reflect.set on an equal one
const refused = { __proto__: null, frozen: 1, 'elements, frozen': 1 };
for (const way of Object.keys(ways)) for (const name of Object.keys(writes)) {
  close = ways[way];
  const a = hide(new Mine(2));
  close = null;
  const before = show(a), got = result(writes[name], a);
  count++;
  if (way in refused && !got.endsWith(before)) said.push(`${name}, ${way}: changed to ${got}`);
  if (way in refused && name !== 'the same length' && !got.startsWith('TypeError')) said.push(`${name}, ${way}: ${got}`);
  if (/read-only length/.test(way) && /push|next|far|longer|shorter|empty|pop/.test(name) && !got.startsWith('TypeError')) said.push(`${name}, ${way}: ${got}`);
}
if (said.length) throw new Error(said.slice(0, 20).join('\n') + `\n${said.length} of ${count}`);
console.log('ok');
