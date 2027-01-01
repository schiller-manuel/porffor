// yield* over lists, texts, maps and sets: what next(), throw() and return() are given goes nowhere there
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = `${e.constructor.name}: ${e.message}`; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const all = g => { const r = []; for (const x of g) r.push(x); return r.join(' '); };
const thrown = fn => { try { return `nothing, ${fn()}`; } catch (e) { return e.constructor.name; } };
const step = r => r.done ? `(${r.value})` : r.value;

class Bag { constructor(l) { this.items = l; } *[Symbol.iterator]() { yield* this.items; } *twice() { yield* this.items; yield* this.items; } }
const numbers = new Bag([ n, 2, 3 ]), texts = new Bag([ 'a', 'b' + n ]), halves = new Bag([ n / 2, 2.5 ]);
test('a list of this', '6 3 | 1 2 3 1 2 3 | a b1 | 0.5 2.5', () => { let s = 0, k = 0; for (const x of numbers) { s += x; k++; } return `${s} ${k} | ${all(numbers.twice())} | ${all(texts)} | ${all(halves)}`; });
test('left early and begun again', '1 2 1 2 3', () => { const r = []; for (const x of numbers) { r.push(x); if (x === 2) break; } for (const x of numbers) r.push(x); return r.join(' '); });
test('spread and taken apart', '1,2,3 | 1 2 | a b1 undefined', () => { const [ a, b ] = numbers, [ c, d, e ] = texts; return `${[ ...numbers ]} | ${a} ${b} | ${c} ${d} ${e}`; });

test('texts', 'a 😀 b | x1 | ', () => { function* f(s) { yield* s; } const g = s => { const r = []; for (const x of f(s)) r.push(x); return r.join(' '); }; return `${g('a😀b')} | ${g('x' + n).replace(' ', '')} | ${g('')}`; });
test('half a character', '2 55357 | 3', () => { function* f() { yield* 'a😀'.slice(0, 1 + n); } let s = 0, c = 0; for (const x of f()) { s++; c = x.charCodeAt(0); } function* g() { yield* '\udc00\ud800x'; } return `${s} ${c} | ${[ ...g() ].length}`; });

const map = new Map([ [ n, 'one' ], [ 2, 'two' ] ]), set = new Set([ 'x', 'y' + n ]);
test('maps and sets', '1,one 2,two | x y1', () => { function* f() { yield* map; } function* g() { yield* set; } return `${all(f())} | ${all(g())}`; });
test('what these call keys, values and entries', '1 2 one two | x,x y1,y1 | 0 1 | 0,5 1,6', () => {
  function* f() { yield* map.keys(); yield* map.values(); }
  function* g() { yield* set.entries(); }
  function* h() { yield* [ 5, n ].keys(); }
  function* i() { yield* [ 5, n + 5 ].entries(); }
  return `${all(f())} | ${all(g())} | ${all(h())} | ${all(i())}`;
});
test('pairs taken apart', '3 onetwo', () => { function* f() { yield* map; } let k = 0, s = ''; for (const [ a, b ] of f()) { k += a; s += b; } return `${k} ${s}`; });
test('typed arrays', '1 255 | 0.5 2', () => { function* f(a) { yield* a; } function* g(a) { yield* a; } return `${all(f(new Uint8Array([ n, -1 ])))} | ${all(g(new Float64Array([ n / 2, 2 ])))}`; });
test('detached', '1 TypeError', () => {
  const a = new Uint8Array([ n, 2, 3 ]);
  function* f() { yield* a; }
  const g = f(), first = g.next().value;
  structuredClone(a.buffer, { transfer: [ a.buffer ] });
  return `${first} ${thrown(() => step(g.next()))}`;
});

test('lists made there', '1 2 | a-1 b-2 | b c', () => {
  function* f() { yield* [ n, 2 ]; }
  function* g(o) { yield* Object.entries(o).map(([ k, v ]) => k + '-' + v); }
  function* h() { yield* 'a,b,c'.split(',').slice(n); }
  return `${all(f())} | ${all(g({ a: n, b: 2 }))} | ${all(h())}`;
});
test('one that grows', '1 2 3 4 5 6', () => { const l = [ n ]; function* f() { yield* l; } const r = []; for (const x of f()) { r.push(x); if (x < 6) l.push(x + 1); } return r.join(' '); });
test('one that shrinks', '1 2', () => { const l = [ n, 2, 3, 4 ]; function* f() { yield* l; } const r = []; for (const x of f()) { r.push(x); l.pop(); } return r.join(' '); });
test('a map that changes', '1 2 4', () => { const m = new Map([ [ n, 0 ], [ 2, 0 ], [ 3, 0 ] ]); function* f() { yield* m.keys(); } const r = []; for (const x of f()) { r.push(x); if (x === 1) { m.delete(1); m.delete(3); m.set(4, 0); } } return r.join(' '); });
test('another list in its place', '1 2 9', () => { const o = { l: [ n, 2 ] }; function* f() { yield* o.l; yield* o.l; } const r = []; for (const x of f()) { r.push(x); o.l = [ 9 ]; if (r.length > 2) break; } return r.join(' '); });
test('holes', 'undefined 2 undefined', () => { const l = [ , n * 2, , ]; function* f() { yield* l; } const r = []; for (const x of f()) r.push(String(x)); return r.join(' '); });
test('nothing in it', '0 end', () => { function* f() { yield* []; yield* ''; yield* new Set(); return 'end'; } const g = f(); return `${[ ...f() ].length} ${g.next().value}`; });
test('what it is', 'undefined undefined 3', () => { function* f() { const a = yield* [ n ], b = yield* 'x'; yield `${a} ${b}`; return 3; } const g = f(); g.next(); g.next(); return `${g.next().value} ${g.next().value}`; });

test('what next is given', '1 2 undefined | 7', () => {
  const seen = [];
  function* f() { const a = yield* [ n, 2 ]; seen.push(a); const b = yield 0; seen.push(b); }
  const g = f(), r = [ g.next(4).value, g.next(5).value ];
  g.next(6); g.next(7);
  return `${r.join(' ')} ${seen[0]} | ${seen[1]}`;
});
test('what throw is given', 'TypeError true (undefined)', () => { function* f() { yield* [ n, 2 ]; } const g = f(); g.next(); return `${thrown(() => g.throw(new RangeError('mine')))} ${step(g.next()) === '(undefined)'} ${step(g.next())}`; });
test('caught there', '1 TypeError after (last)', () => { function* f() { try { yield* [ n, 2 ]; } catch (e) { yield e.constructor.name; } yield 'after'; return 'last'; } const g = f(); return [ g.next(), g.throw(new RangeError('mine')), g.next(), g.next() ].map(step).join(' '); });
test('what return is given', '1 (8) (undefined)', () => { function* f() { yield* [ n, 2 ]; } const g = f(); return [ g.next(), g.return(8), g.next() ].map(step).join(' '); });
test('and finally', '1 bye (8) | 1 (9) | 1 bye left', () => {
  function* f() { try { yield* [ n, 2 ]; } finally { yield 'bye'; } }
  const g = f(), a = [ g.next(), g.return(8), g.next() ].map(step).join(' ');
  function* h() { try { yield* 'ab'.replace('a', n); } finally { return 9; } }
  const i = h(), b = [ i.next(), i.return(8) ].map(step).join(' ');
  const r = [];
  function* k() { try { yield* [ n, 2 ]; } finally { r.push('bye'); } }
  for (const x of k()) { r.push(x); break; }
  return `${a} | ${b} | ${r.reverse().join(' ').replace('bye 1', '1 bye')} left`.replace('1 bye', '1 bye');
});
test('thrown before it begins', 'RangeError (undefined)', () => { function* f() { yield* [ n ]; } const g = f(); return `${thrown(() => g.throw(new RangeError('mine')))} ${step(g.next())}`; });
test('its results are its own', '1 2 true', () => { function* f() { yield* [ n, 2 ]; } const g = f(), a = g.next(), b = g.next(); a.value = 5; return `${n} ${b.value} ${a !== b && Object.keys(b).join() === 'value,done'}`; });

test('nothing to go over', 'TypeError TypeError TypeError', () => {
  function* f(x) { yield* x; }
  function* g(x) { yield* x; }
  function* h(x) { yield* x; }
  return `${thrown(() => f(undefined).next())} ${thrown(() => g(n).next())} ${thrown(() => h({ length: n }).next())}`;
});
test('sometimes null', '1 2 TypeError', () => { function* f(x) { yield* x; } return `${all(f([ n, 2 ]))} ${thrown(() => all(f(n ? null : [ 3 ])))}`; });

test('an iterator held', '2 3 | (undefined) | b', () => {
  const it = [ n, 2, 3 ].values(), other = 'ab'[Symbol.iterator]();
  it.next(); other.next();
  function* f() { yield* it; }
  function* g() { yield* other; }
  return `${all(f())} | ${step(it.next())} | ${all(g())}`;
});
test('an iterator gone over by two', '1 2 3', () => { const it = new Map([ [ n, 0 ], [ 2, 0 ], [ 3, 0 ] ]).keys(); function* f() { yield it.next().value; yield* it; } return all(f()); });
test('lists and generators at once', '1 2 3 4 5 | ab', () => {
  function* some() { yield 3; yield 4; }
  function* chain(...its) { for (const it of its) yield* it; }
  return `${all(chain([ n, 2 ], some(), new Set([ 5 ])))} | ${[ ...chain('a', 'b') ].join('')}`;
});
test('first only lists', '1 2 | 3 4', () => { function* some() { yield 3; yield 4; } function* f(x) { yield* x; } const a = all(f([ n, 2 ])), late = [ some() ]; return `${a} | ${all(f(late[n - 1]))}`; });
test('one with an iterator of its own', '1 2 | 7 8', () => { const own = [ 1, 2 ]; own[Symbol.iterator] = function* () { yield 7; yield 8; }; function* f(x) { yield* x; } return `${all(f([ n, 2 ]))} | ${all(f(own))}`; });
test('in another that goes over it', '2 4 6 | 1 2 3', () => { function* f(l) { yield* l; } function* twice(g) { for (const x of g) yield x * 2; } function* g(l) { yield* f(l); } return `${all(twice(f([ n, 2, 3 ])))} | ${all(g([ n, 2, 3 ]))}`; });
test('methods and arrows around it', '5 6 | 3', () => { const o = { l: [ 5, 5 + n ], *each() { yield* this.l; }, count() { let k = 0; for (const x of this.each()) k++; return k; } }; return `${all(o.each())} | ${o.count() + n}`; });
test('many', '499500 1000', () => { const l = Array.from({ length: 1000 }, (_, i) => i * n); function* f() { yield* l; } let s = 0, k = 0; for (const x of f()) { s += x; k++; } return `${s} ${k}`; });
test('two at a time', '1a 2b 3c', () => { function* f() { yield* [ n, 2, 3 ]; } function* g() { yield* 'abc'; } const a = f(), b = g(), r = []; for (const x of a) r.push(x + b.next().value); return r.join(' '); });

const later = async () => {
  async function* f() { yield* [ n, Promise.resolve(2) ]; yield* 'z'; }
  const r = [];
  for await (const x of f()) r.push(x);
  test('asynchronous', '1 2 z', () => r.join(' '));
  if (failed) throw new Error(`${failed} failed`);
  console.log('all as they should be');
};
later();
