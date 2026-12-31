// what a function finds in the properties of its argument tells which objects it can be
const n = process.argv.length > 5 ? 2 : 1, name = [ '', 'then', 'kind' ][n];
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const isFunction = v => typeof v === 'function';

test('one property', 'a1 b2,3 a1 b2,3 ', () => {
  class A { constructor(x) { this.kind = 'a'; this.x = x; } }
  class B { constructor(y) { this.kind = 'b'; this.y = y; } }
  const isA = o => o.kind === 'a', list = [ new A(n), new B([ 2, 3 ]) ];
  let r = '';
  for (let i = 0; i < 4; i++) { const o = list[i & 1]; r += isA(o) ? 'a' + o.x + ' ' : 'b' + o.y.join() + ' '; }
  return r;
});
test('what else is given', 'false true true false', () => {
  class A { constructor() { this.a = n; } }
  class B { constructor() { this.b = [ n ]; } }
  const has = (o, second) => second ? o.b !== undefined : o.a !== undefined, r = [];
  for (const o of [ new A(), new B() ]) for (const second of [ true, false ]) if (has(o, second)) r.push(true); else r.push(false);
  return r.join(' ');
});
test('another value later', 'a b,b b,', () => {
  class A { constructor() { this.kind = 'a'; } }
  class B { constructor() { this.kind = 'b'; } }
  const isB = o => o.kind === 'b', l = [ new A(), new B() ];
  let r = '';
  for (let k = 0; k < 2; k++) { for (const o of l) r += isB(o) ? (o instanceof A ? 'changed ' : 'b,') : 'a '; l[0].kind = 'b'; }
  return r.replace('changed ', 'b ');
});
test('added under a name only known later', 'value called', () => {
  class A { constructor(x) { this.x = x; } }
  class B { constructor(x) { this.x = x; this.then = () => 'called'; } }
  const isThenable = o => isFunction(o.then), a = new A('value'), f = o => isThenable(o) ? o.then() : o.x, r = [ f(a), f(new B(1)) ];
  a[name] = () => 'added';
  return n === 1 && f(a) !== 'added' ? 'not seen' : r.join(' ');
});
test('added to the prototype later', 'plain called,late called', () => {
  class A { constructor(x) { this.x = x; } }
  class B { constructor(x) { this.x = x; } run() { return 'called'; } }
  const runs = o => typeof o.run === 'function', f = o => runs(o) ? o.run() : o.x, l = [ new A('plain'), new B(1) ];
  const before = l.map(f).join(' ');
  if (n === 1) A.prototype.run = function () { return 'late'; };
  return [ before, l.map(f).join(' ') ];
});
test('on another prototype later', 'x called,called called', () => {
  class A { constructor(x) { this.x = x; } }
  class B { constructor(x) { this.x = x; } walk() { return 'called'; } }
  const walks = o => !!o.walk, f = o => walks(o) ? o.walk() : o.x, l = [ new A('x'), new B(1) ];
  const before = l.map(f).join(' ');
  if (n === 1) Object.setPrototypeOf(l[0], B.prototype);
  return [ before, l.map(f).join(' ') ];
});
test('given by others', '1 2 3 4,f f f f', () => {
  const make = x => ({ x, y: 0 }), like = o => isFunction(o.send) ? 'f' : o.x, l = [ make(1), make(2), make(3), make(4) ], f = () => 1;
  const before = l.map(o => like(o)).join(' ');
  if (n === 1) { Object.assign(l[0], { send: f }); Reflect.set(l[1], 'send', f); Object.defineProperty(l[2], 'send', { get: () => f }); Object.defineProperties(l[3], { send: { value: f } }); }
  return [ before, l.map(o => like(o)).join(' ') ];
});
test('taken away', 'a rest', () => {
  class A { constructor() { this.tag = 'a'; } }
  class B { constructor() { this.rest = 'rest'; } }
  const tagged = o => o.tag !== undefined, f = o => tagged(o) ? o.tag : o.rest ?? 'rest', a = new A(), r = [ f(a) ];
  delete a.tag;
  return r.concat(f(a)).join(' ');
});
test('a getter with a state', 'no no yes yes', () => {
  let asked = 0;
  class A { get ready() { return ++asked > 2; } }
  class B { constructor() { this.ready = false; } }
  const isReady = o => o.ready, a = new A(), b = new B(), f = o => isReady(o) ? 'yes' : 'no';
  return n === 1 ? [ f(a), f(b), (f(a), f(a)), f(a) ].join(' ') : f(b);
});
test('it changes what it looks at', 'had had not not', () => {
  class A { constructor() { this.v = [ n ]; } }
  class B { constructor() { this.v = [ 'x' ]; this.w = 1; } }
  const take = o => { const had = o.v !== null; o.v = null; return had; }, l = [ new A(), new B() ], r = [];
  for (let k = 0; k < 4; k++) if (take(l[k & 1])) r.push('had'); else r.push('not');
  return r.join(' ');
});
test('a variable from outside', 'a other,other b', () => {
  let want = 'a';
  class A { constructor() { this.kind = 'a'; this.a = 'a'; } }
  class B { constructor() { this.kind = 'b'; this.b = 'b'; } }
  const wanted = o => o.kind === want, f = o => wanted(o) ? o.a ?? o.b : 'other', l = [ new A(), new B() ], r = [ l.map(f).join(' ') ];
  if (n) want = 'b';
  return r.concat(l.map(f).join(' '));
});
test('it throws', 'yes no TypeError', () => {
  class A { constructor(x) { this.inner = { name: x }; } }
  class B { constructor() { this.inner = null; } }
  const named = o => o.inner.name === 'x';
  return [ new A('x'), new A('y'), new B() ].map(o => { try { return named(o) ? 'yes' : 'no'; } catch (e) { return e.constructor.name; } }).join(' ');
});
test('compared', 'a b2 other b2 a1 - x', () => {
  class A { constructor() { this.t = 1; this.a = 'a1'; } }
  class B { constructor() { this.t = 2; this.b = 'b2'; } }
  class C { constructor() { this.t = 'c'; this.c = 'x'; } }
  const typeOf = o => o.t, l = [ new A(), new B(), new C() ];
  const f = o => { if (typeOf(o) === 1) return 'a'; if (typeOf(o) !== 2) return 'other'; return o.b; };
  const g = o => { switch (typeOf(o)) { case 2: return o.b; case 1: return o.a; default: return '- ' + o.c; } };
  return [ ...l.map(f), g(l[1]), g(l[0]), g(l[2]) ].join(' ');
});
test('one after another', 'ab a b none', () => {
  const l = [ { a: 1, b: 2 }, { a: n, c: 1 }, { d: 1, b: [ n ] }, { e: 1 } ];
  const hasA = o => o.a !== undefined, hasB = o => o.b !== undefined, both = o => hasA(o) && hasB(o), none = o => !hasA(o) && !hasB(o);
  return l.map(o => both(o) ? 'ab' : none(o) ? 'none' : hasA(o) ? 'a' : 'b').join(' ');
});
test('it calls itself', 'end end open', () => {
  const last = o => o.next ? last(o.next) : o.end === 1;
  const l = [ { next: { next: null, end: n }, end: 0 }, { next: null, end: n }, { next: { next: null, end: 0 }, end: 1 } ];
  return l.map(o => last(o) ? 'end' : 'open').join(' ');
});
test('bound', 'x y', () => {
  class A { constructor() { this.x = 'x'; } }
  class B { constructor() { this.y = 'y'; } }
  const has = function (k, o) { return o[this.key + k] !== undefined; }, hasX = has.bind({ key: '' }, 'x');
  return [ new A(), new B() ].map(o => hasX(o) ? o.x : o.y).join(' ');
});
test('as a method', 'x y', () => {
  class A { constructor() { this.x = 'x'; } is(k) { return k === 'a'; } }
  class B { constructor() { this.y = 'y'; } is(k) { return k === 'b'; } }
  const kinds = { hasX(o) { return o.is(this.what); }, what: 'a' };
  return [ new A(), new B() ].map(o => kinds.hasX(o) ? o.x : o.y).join(' ');
});
test('like a list', 'list text other list other other', () => {
  const isLike = x => x && typeof x.length === 'number' && typeof x !== 'function';
  const f = x => isLike(x) ? (typeof x === 'string' ? 'text' : 'list') : 'other';
  return [ [ n ], 'text', () => 1, { length: 1 }, { size: 1 }, null ].map(f).join(' ');
});
test('not only objects', 'list 1,text 4,number 2.0,thing 7,nothing,true', () => {
  const sized = x => x?.length !== undefined, f = x => {
    if (sized(x)) return typeof x === 'string' ? 'text ' + x.length : 'list ' + x.length;
    if (typeof x === 'number') return 'number ' + x.toFixed(1);
    return typeof x === 'object' && x ? 'thing ' + x.v : x === undefined ? 'nothing' : x;
  };
  return [ [ n ], 'text', 2, { v: 7 }, undefined, true ].map(f);
});
test('inherited', 'base own none', () => {
  const base = { kind: 'k', get size() { return this.n; } }, a = Object.create(base), b = Object.create({ other: 1 });
  a.n = n; b.n = 'n'; b.kind = 'k';
  const isK = o => o.kind === 'k', f = o => isK(o) ? (o.size === undefined ? 'own' : 'base') : 'none';
  return [ a, b, Object.create({ kind: 'l' }) ].map(f).join(' ');
});
test('given to unknown code', 'x1 y,late y', () => {
  class A { constructor() { this.x = 'x1'; } }
  class B { constructor() { this.y = 'y'; } }
  const hasY = o => o.y !== undefined, f = o => hasY(o) ? o.y : o.x, a = new A(), b = new B(), r = [ [ f(a), f(b) ].join(' ') ];
  JSON.stringify(n === 1 ? a : null, function (k, v) { if (k === '' && v) v['yz'[0]] = 'late'; return v; });
  return r.concat([ f(a), f(b) ].join(' '));
});
test('two at once', 'same other', () => {
  class A { constructor() { this.id = n; } }
  class B { constructor() { this.id = 'b'; this.b = 1; } }
  const same = (x, y) => x.id === y.id, a = new A(), b = new B();
  const f = (x, y) => same(x, y) ? 'same' : 'other';
  return [ f(a, a), f(a, b) ].join(' ');
});
test('characters of texts', 'A1 2 other,list 1 2 list', () => {
  const startsWithA = x => x['0'] === 'a', f = v => startsWithA(v) ? (typeof v === 'string' ? v.toUpperCase() : 'list') : typeof v === 'string' ? v.length : 'other';
  const second = x => x?.['1'] !== undefined, g = v => second(v) ? (typeof v === 'string' ? v.length - 1 : 'list') : 'none';
  return [ [ 'a' + n, 'b' + n, n ].map(f).join(' '), [ [ 'a' ], 'b', 'bc' + n, [ n, 2 ] ].map(v => startsWithA(v) ? 'list' : g(v)).join(' ').replace('none', 1) ];
});
test('how long texts are', '2 empty 1 other,x1 1', () => {
  const some = x => x.length > 0, counted = x => typeof x.length !== 'number';
  const f = v => some(v) ? (typeof v === 'string' ? v.length : v.length.length - 1) : typeof v === 'string' ? 'empty' : 'other';
  return [ [ 'a' + n, 'a'.slice(n), { length: [ n, 2 ] }, n ].map(v => typeof v === 'object' ? 1 : f(v)).join(' '), [ { length: 'x' + n }, 'a' ].map(v => counted(v) ? v.length : v.length).join(' ') ];
});
test('methods of texts and numbers', 'text number none', () => {
  const pads = x => typeof x?.padEnd === 'function', fixes = x => typeof x?.toFixed === 'function';
  return [ 'a' + n, n, null ].map(v => pads(v) ? v.padEnd(2, '-') && 'text' : fixes(v) ? v.toFixed() && 'number' : 'none').join(' ');
});
test('what this is', 'a1 {"n":1},{"big":"a1"} {"n":1}', () => {
  // functions without strict get an object
  function given() { return this !== undefined; }
  function kind() { return typeof this; }
  const isBig = x => given() && typeof x.big === 'string', isSmall = x => kind.call('a') === 'object' ? typeof x.big === 'string' : typeof x.n === 'number';
  const l = [ { big: 'a' + n }, { n } ];
  return [ l.map(v => isBig(v) ? v.big : JSON.stringify(v)).join(' '), l.map(v => isSmall(v) ? JSON.stringify({ big: v.big }) : JSON.stringify({ n: v.n })).join(' ') ];
});
test('strict or not', 'x1 y', () => {
  function strictly() { 'use strict'; return this === undefined; }
  const hasX = o => strictly() && o.x !== undefined;
  return [ { x: 'x' + n }, { y: 'y' } ].map(o => hasX(o) ? o.x : o.y).join(' ');
});
process.exit(failed ? 1 : 0);
