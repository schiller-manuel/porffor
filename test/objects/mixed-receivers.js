// each place that uses properties sees all kinds of objects and other values, in any order
'use strict';

const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const attempt = fn => {
  try { return fn(); } catch (e) { return e instanceof TypeError ? 'TypeError' : 'wrong: ' + e; }
};

class Private {
  #p = 7;
  a = 1;
  b = 2;
  static has(o) { return #p in o; }
  static read(o) { return o.#p; }
  static write(o, v) { o.#p = v; return o.#p; }
}
class PrivateGrown extends Private {
  constructor() {
    super();
    for (let i = 0; i < 20; i++) this['g' + i] = i;
  }
}

// [ make, a, own keys, takes new properties, the b it gives after b = 5, #p ]
const kinds = {
  literal: [ () => ({ a: 1, b: 2 }), 1, 'a,b', true, 5 ],
  reversed: [ () => ({ b: 2, a: 1 }), 1, 'b,a', true, 5 ],
  larger: [ () => ({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7 }), 1, 'a,b,c,d,e,f,g', true, 5 ],
  grown: [ () => { const o = {}; for (const k of 'abcdefg') o[k] = k.charCodeAt(0) - 96; return o; }, 1, 'a,b,c,d,e,f,g', true, 5 ],
  'grown far': [ () => { const o = { a: 1, b: 2 }; for (let i = 0; i < 100; i++) o['k' + i] = i; return o; }, 1, 'a,b,' + Array.from({ length: 100 }, (_, i) => 'k' + i), true, 5 ],
  dictionary: [ () => { const o = { x: 0, a: 1, b: 2 }; delete o.x; return o; }, 1, 'a,b', true, 5 ],
  'empty dictionary': [ () => { const o = { x: 0 }; delete o.x; return o; }, undefined, '', true, 5 ],
  empty: [ () => ({}), undefined, '', true, 5 ],
  'without prototype': [ () => Object.create(null), undefined, '', true, 5 ],
  inherits: [ () => Object.create({ a: 1, b: 2 }), 1, '', true, 5 ],
  'inherits from a dictionary': [ () => { const p = { x: 0, a: 1, b: 2 }; delete p.x; return Object.create(p); }, 1, '', true, 5 ],
  accessors: [ () => ({ get a() { return 1; }, set a(v) {}, get b() { return this.kept ?? 2; }, set b(v) { Object.defineProperty(this, 'kept', { value: v, configurable: true }); } }), 1, 'a,b', true, 5 ],
  frozen: [ () => Object.freeze({ a: 1, b: 2 }), 1, 'a,b', false, 'TypeError' ],
  instance: [ () => new Private(), 1, 'a,b', true, 5, 7 ],
  'grown instance': [ () => new PrivateGrown(), 1, 'a,b,' + Array.from({ length: 20 }, (_, i) => 'g' + i), true, 5, 7 ],
  function: [ () => { const f = function () {}; f.a = 1; f.b = 2; return f; }, 1, 'a,b', true, 5 ],
  array: [ () => { const x = []; x.a = 1; x.b = 2; return x; }, 1, 'a,b', true, 5 ],
  number: [ () => 5, undefined, '', false, 'TypeError' ],
  string: [ () => 'text', undefined, '0,1,2,3', false, 'TypeError' ],
  boolean: [ () => true, undefined, '', false, 'TypeError' ],
  null: [ () => null, 'TypeError', 'TypeError', false, 'TypeError' ],
  undefined: [ () => undefined, 'TypeError', 'TypeError', false, 'TypeError' ]
};

const isObject = o => o !== null && (typeof o === 'object' || typeof o === 'function');
const isNothing = o => o === null || o === undefined;
// what primitives do instead of throwing isn't the subject here
const lenient = new Set([ 'write', 'computed write', 'add', 'add two', 'increment', 'in', 'computed in', 'delete' ]);

// each gets an object and what is known of its kind, and returns what it did and what it should have done
const uses = {
  read: (o, [ , a ]) => [ attempt(() => o.a), a ],
  'optional read': (o, [ , a ]) => [ attempt(() => o?.a), isNothing(o) ? undefined : a ],
  'missing read': (o, [ , a ]) => [ attempt(() => o.missing), isNothing(o) ? 'TypeError' : undefined ],
  'computed read': (o, [ , a ]) => { const k = 'a'; return [ attempt(() => o[k]), a ]; },
  destructuring: (o, [ , a ]) => [ attempt(() => { const { a, b } = o; return a; }), a ],
  write: (o, [ , , , , b ]) => [ attempt(() => { o.b = 5; return o.b; }), b ],
  'computed write': (o, [ , , , , b ]) => { const k = 'b'; return [ attempt(() => { o[k] = 5; return o[k]; }), b ]; },
  add: (o, [ , , , adds ]) => [ attempt(() => { o.added = 5; return o.added; }), adds ? 5 : 'TypeError' ],
  'add two': (o, [ , , , adds ]) => [ attempt(() => { o.one = 5; o.two = o.one + 1; return o.one + o.two; }), adds ? 11 : 'TypeError' ],
  increment: (o, [ , , , adds, b ]) => [ attempt(() => { o.b = 5; o.b++; return o.b; }), b === 5 ? 6 : b ],
  in: (o, [ , a ]) => [ attempt(() => 'a' in o), isObject(o) ? a !== undefined : 'TypeError' ],
  'computed in': (o, [ , a ]) => { const k = 'a'; return [ attempt(() => k in o), isObject(o) ? a !== undefined : 'TypeError' ]; },
  own: (o, [ , , keys ]) => [ attempt(() => Object.hasOwn(o, 'a')), isNothing(o) ? 'TypeError' : /\ba\b/.test(keys) ],
  delete: (o, [ , a, keys, adds ]) => [ attempt(() => { delete o.b; return Object.hasOwn(o, 'b'); }), isNothing(o) || !adds && /\bb\b/.test(keys) ? 'TypeError' : false ],
  call: (o, [ , a ]) => [ attempt(() => o.toString === undefined ? 'none' : typeof o.toString()), isNothing(o) ? 'TypeError' : Object.getPrototypeOf(o) === null ? 'none' : 'string' ],
  keys: (o, [ , , keys ]) => [ attempt(() => Object.keys(o).join()), keys ],
  'for in': (o, [ , a, keys ]) => {
    let seen = '';
    for (const k in o) if (isNothing(o) || Object.hasOwn(o, k)) seen += (seen && ',') + k;
    return [ seen, keys === 'TypeError' ? '' : keys ];
  },
  'for in, reading': (o, [ , a, keys ]) => {
    let seen = 0, want = 0;
    for (const k in o) if (o[k] !== undefined) seen++;
    for (const k of keys === 'TypeError' ? [] : keys.split(',')) if (k !== '') want++;
    return [ Math.max(seen, want), a === 1 && keys === '' ? 2 : want ];
  },
  spread: (o, [ , , keys ]) => [ Object.keys({ ...o }).join(), keys === 'TypeError' ? '' : keys ],
  'spread between': (o, [ , , keys ]) => [ Object.keys({ first: 0, ...o, last: 0 }).sort().join(), [ 'first', 'last', ...(keys === 'TypeError' || keys === '' ? [] : keys.split(',')) ].sort().join() ],
  assign: (o, [ , , keys ]) => [ Object.keys(Object.assign({}, o)).join(), keys === 'TypeError' ? '' : keys ],
  'assign to it': (o, [ , , , adds, b ]) => [ attempt(() => Object.assign(o, { b: 5, more: 1 }).b), isObject(o) || isNothing(o) ? b : 5 ],
  rest: (o, [ , a, keys ]) => [ attempt(() => { const { a, ...rest } = o; return Object.keys(rest).join(); }), keys === 'TypeError' ? keys : keys.split(',').filter(k => k !== 'a').join() ],
  json: (o, [ , a, keys ]) => {
    const want = isObject(o) && typeof o !== 'function' && !Array.isArray(o) ? keys === '' ? 0 : keys.split(',').length : 0;
    const back = JSON.parse(JSON.stringify(o) ?? 'null');
    return [ back !== null && typeof back === 'object' ? Object.keys(back).length : 0, want ];
  },
  'private in': (o, kind) => [ attempt(() => Private.has(o)), isObject(o) ? kind[5] !== undefined : 'TypeError' ],
  'private read': (o, kind) => [ attempt(() => Private.read(o)), kind[5] ?? 'TypeError' ],
  'private write': (o, kind) => [ attempt(() => Private.write(o, 8)), kind[5] !== undefined ? 8 : 'TypeError' ],
  prototype: (o, [ , a, , adds ]) => [ attempt(() => { Object.setPrototypeOf(o, { a: 9, z: 26 }); return o.z; }), isNothing(o) || isObject(o) && !adds ? 'TypeError' : isObject(o) ? 26 : undefined ]
};

const names = Object.keys(kinds);
for (const use in uses) {
  const run = uses[use];
  for (const one of names) for (const two of names) for (let i = 0; i < 3; i++) for (const name of [ one, two ]) {
    const kind = kinds[name];
    const o = kind[0]();
    const [ got, want ] = run(o, kind);
    if (isObject(o) || isNothing(o) || !lenient.has(use)) check(`${use}, ${name} between ${one} and ${two}`, got, want);
  }
}
