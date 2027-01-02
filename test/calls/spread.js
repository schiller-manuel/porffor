// f(a, ...b) hands the values over in a list, without an array for each call
'use strict';
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = 'threw ' + e.constructor.name + ' ' + e.message; }
  if (got !== want) throw new Error(name + ': got ' + got + ', want ' + want);
};
const name = x => typeof x === 'bigint' ? x + 'n ' : Object.is(x, -0) ? '-0 ' : (typeof x === 'string' ? JSON.stringify(x) : String(x)) + ' ';
const text = list => { let s = list.length + ': '; for (let i = 0; i < list.length; i++) s += name(list[i]); return s; };

function named(a, b, c) { return name(a) + name(b) + name(c); }
function all(...args) { return text(args); }
function reads(...args) { let s = args.length + ': '; for (let i = 0; i < args.length; i++) s += name(args[i]); return s; }
function first(...args) { return args.length + name(args[0]) + name(args[3]); }
function after(a, b, ...rest) { return name(a) + name(b) + reads(...rest); }
function afterFew(a, ...rest) { return name(a) + first(...rest) + reads('r', ...rest); }
function argsOf(a) { return name(a) + reads.apply(null, arguments) + named(...arguments) + reads(1, ...arguments); }
const wants = {
  named: l => name(l[0]) + name(l[1]) + name(l[2]),
  all: text,
  reads: text,
  first: l => l.length + name(l[0]) + name(l[3]),
  after: l => name(l[0]) + name(l[1]) + text(l.slice(2)),
  afterFew: l => name(l[0]) + wants.first(l.slice(1)) + text([ 'r' ].concat(l.slice(1))),
  argsOf: l => name(l[0]) + text(l) + wants.named(l) + text([ 1 ].concat(l))
};
const direct = {
  named: [ s => named(...s), s => named('a', ...s), s => named('a', 0, ...s), s => named('a', 0, -0, ...s), s => named('a', 0, -0, null, ...s), s => named('a', 0, -0, null, 1n, ...s) ],
  all: [ s => all(...s), s => all('a', ...s), s => all('a', 0, ...s), s => all('a', 0, -0, ...s), s => all('a', 0, -0, null, ...s), s => all('a', 0, -0, null, 1n, ...s) ],
  reads: [ s => reads(...s), s => reads('a', ...s), s => reads('a', 0, ...s), s => reads('a', 0, -0, ...s), s => reads('a', 0, -0, null, ...s), s => reads('a', 0, -0, null, 1n, ...s) ],
  first: [ s => first(...s), s => first('a', ...s), s => first('a', 0, ...s), s => first('a', 0, -0, ...s), s => first('a', 0, -0, null, ...s), s => first('a', 0, -0, null, 1n, ...s) ],
  after: [ s => after(...s), s => after('a', ...s), s => after('a', 0, ...s), s => after('a', 0, -0, ...s), s => after('a', 0, -0, null, ...s), s => after('a', 0, -0, null, 1n, ...s) ],
  afterFew: [ s => afterFew(...s), s => afterFew('a', ...s), s => afterFew('a', 0, ...s), s => afterFew('a', 0, -0, ...s), s => afterFew('a', 0, -0, null, ...s), s => afterFew('a', 0, -0, null, 1n, ...s) ],
  argsOf: [ s => argsOf(...s), s => argsOf('a', ...s), s => argsOf('a', 0, ...s), s => argsOf('a', 0, -0, ...s), s => argsOf('a', 0, -0, null, ...s), s => argsOf('a', 0, -0, null, 1n, ...s) ]
};
const lead = [ 'a', 0, -0, null, 1n ];
const dynamic = f => [ s => f(...s), s => f('a', ...s), s => f('a', 0, ...s), s => f('a', 0, -0, ...s), s => f('a', 0, -0, null, ...s), s => f('a', 0, -0, null, 1n, ...s) ];
const called = f => [ s => f.call(1, ...s), s => f.call(1, 'a', ...s), s => f.call(1, 'a', 0, ...s), s => f.call(1, 'a', 0, -0, ...s), s => f.call(1, 'a', 0, -0, null, ...s), s => f.call(1, 'a', 0, -0, null, 1n, ...s) ];
// arguments and rest params as they come, and with something in front
const handed = f => [ function () { return f(...arguments); }, (...r) => f('a', ...r), function () { return f('a', 0, ...arguments); }, (...r) => f('a', 0, -0, ...r), function () { return f('a', 0, -0, null, ...arguments); }, (...r) => f('a', 0, -0, null, 1n, ...r) ];

const count = n => Array.from({ length: n }, (_, i) => i);
const sources = {
  empty: [ [], () => [] ],
  one: [ [ -0 ], () => [ -0 ] ],
  array: [ [ 1, 0, 'x' ], () => [ 1, 0, 'x' ] ],
  four: [ [ 1, 2, 3, 4 ], () => [ 1, 2, 3, 4 ] ],
  five: [ [ 1, 2, 3, 4, 5 ], () => [ 1, 2, 3, 4, 5 ] ],
  eight: [ count(8), () => count(8) ],
  many: [ count(300), () => count(300) ],
  holes: [ [ undefined, 1, undefined ], () => [ , 1, , ] ],
  length: [ [ 1, undefined, undefined ], () => { const a = [ 1 ]; a.length = 3; return a; } ],
  long: [ [ 1 ].concat(Array.from({ length: 20 }, () => undefined)), () => { const a = [ 1 ]; a.length = 21; return a; } ],
  set: [ [ 1, 'b' ], () => new Set([ 1, 'b' ]) ],
  map: [ [ 'k,1' , 'l,2' ], () => [ ...new Map([ [ 'k', 1 ], [ 'l', 2 ] ]) ].map(String) ],
  string: [ [ 'h', 'i' ], () => 'hi' ],
  points: [ [ '\u{1f600}', 'y' ], () => '\u{1f600}y' ],
  typed: [ [ 1, 255 ], () => new Uint8Array([ 1, 255 ]) ],
  generator: [ [ 1, undefined, 3 ], () => (function* () { yield 1; yield; yield 3; })() ],
  iterable: [ [ 7, 8 ], () => ({ [Symbol.iterator]() { let i = 7; return { next: () => ({ value: i, done: i++ === 9 }) }; } }) ],
  values: [ [ 4, 5, 6 ], () => [ 4, 5, 6 ].values() ],
  numbers: [ [ 0, 1.5, NaN, -Infinity ], () => [ 0, 1.5, NaN, -Infinity ] ]
};
for (const [ from, [ list, make ] ] of Object.entries(sources)) {
  for (const [ to, f ] of Object.entries({ named, all, reads, first, after, afterFew, argsOf })) {
    const ways = { direct: direct[to], dynamic: dynamic(f), called: called(f), bound: dynamic(f.bind(null)), proxy: dynamic(new Proxy(f, {})) };
    for (const [ way, fs ] of Object.entries(ways)) fs.forEach((g, i) => test(from + ' ' + to + ' ' + way + i, wants[to](lead.slice(0, i).concat(list)), () => g(make())));
    handed(f).forEach((g, i) => test(from + ' ' + to + ' handed' + i, wants[to](lead.slice(0, i).concat(list)), () => g(...make())));
  }
}

// new and super
{
  class Base { constructor(a, ...rest) { this.text = name(a) + reads(...rest); this.target = new.target.name; } }
  class Derived extends Base {}
  class Middle extends Base { constructor(...args) { super(...args); } }
  class Added extends Base { constructor(x, ...args) { super('s', x, ...args); } }
  class Args extends Base { constructor() { super(...arguments); } }
  function Old(a, b) { this.text = name(a) + name(b) + reads(...arguments); }
  const want = l => name(l[0]) + text(l.slice(1));
  for (const [ list, make ] of Object.values(sources)) {
    test('new', want(list) + 'Base', () => { const x = new Base(...make()); return x.text + x.target; });
    test('new lead', want([ 9 ].concat(list)) + 'Base', () => { const x = new Base(9, ...make()); return x.text + x.target; });
    for (const C of [ Base, Derived, Middle, Args ]) test('new ' + C.name, want([ 'q' ].concat(list)) + C.name, () => { const x = new C('q', ...make()); return x.text + x.target + (x instanceof C ? '' : '!'); });
    test('new Added', want([ 's', 'q' ].concat(list)), () => new Added('q', ...make()).text);
    test('new Old', name(list[0]) + name(list[1]) + text(list), () => new Old(...make()).text);
    for (const C of [ Old ]) test('new unknown', name(5) + name(list[0]) + text([ 5 ].concat(list)), () => new C(5, ...make()).text);
  }
  test('new returns', '1', () => { function F(...a) { return { n: a.length }; } return new F(...[ 3 ]).n; });
  test('new not a constructor', 'threw TypeError', () => { const f = (...a) => a; try { return new f(...[ 1 ]); } catch (e) { return 'threw ' + e.constructor.name; } });
  test('new Array', '3:3', () => { const a = [ 3 ]; return new Array(...a).length + ':' + new Array(1, ...[ 2, 3 ]).length; });
  test('new Date', '2020', () => new Date(...[ 2020, 5, 1 ]).getFullYear());
  class List extends Array {}
  test('new List', '1,2:2', () => { const l = new List(...[ 1, 2 ]); return l.join() + ':' + l.length; });
}

// builtins
test('max', '9:-Infinity:NaN:4', () => Math.max(...[ 1, 9, 3 ]) + ':' + Math.max(...[]) + ':' + Math.max(1, ...[ , 2 ]) + ':' + Math.max(1, 2, ...new Set([ 4 ])));
test('push', '1,2,3,4,5:5', () => { const a = [ 1 ]; const n = a.push(2, ...[ 3, 4, 5 ]); return a.join() + ':' + n; });
test('push self', '1,2,1,2', () => { const a = [ 1, 2 ]; a.push(...a); return a.join(); });
test('push many', '2000:1999', () => { const a = count(1000); a.push(...count(2000).slice(1000)); return a.length + ':' + a[1999]; });
test('unshift', '8,9,1', () => { const a = [ 1 ]; a.unshift(...[ 8, 9 ]); return a.join(); });
test('splice', '1,8,9,3', () => { const a = [ 1, 2, 3 ]; a.splice(1, 1, ...[ 8, 9 ]); return a.join(); });
test('splice all', '2,3:1', () => { const a = [ 1, 2, 3 ]; return a.splice(...[ 1, 2 ]).join() + ':' + a.join(); });
test('concat', '1,2,3,4', () => [ 1 ].concat(...[ [ 2, 3 ], 4 ]).join());
test('assign', '1:2', () => { const o = Object.assign({}, ...[ { a: 1 }, { b: 2 } ]); return o.a + ':' + o.b; });
test('char codes', 'hey', () => String.fromCharCode(...[ 104, 101, 121 ]));
test('array of', '1,2', () => Array.of(...new Set([ 1, 2 ])).join());
test('slice', '2,3', () => [ 1, 2, 3, 4 ].slice(...[ 1, 3 ]).join());
test('replace', 'xbc', () => 'abc'.replace(...[ 'a', 'x' ]));
test('apply list', '1: 2 ', () => reads.apply(...[ null, [ 2 ] ]));
test('call all', '1: 3 ', () => reads.call(...[ null, 3 ]));
test('bind all', '3: 1 2 3 ', () => reads.bind(...[ null, 1, 2 ])(3));
{
  // longer than they have room for
  const lists = JSON.parse('[]');
  function Made() { this.text = reads(...arguments); }
  for (const n of [ 5, 9, 40 ]) {
    const list = [ 1 ], want = text([ 1 ].concat(Array.from({ length: n - 1 }, () => undefined)));
    lists.push(list, [ 2, 3 ]);
    list.length = n;
    for (const [ way, f ] of Object.entries({ apply: () => reads.apply(null, list), 'Reflect.apply': () => Reflect.apply(reads, null, list), 'Reflect.construct': () => Reflect.construct(Made, list).text }))
      test(way + ' long ' + n, want, f);
    test('holes ' + n, 'false', () => 4 in list);
  }
}

// unknown receivers: builtin methods and methods of the program with the same name
{
  const own = { push(...a) { return 'own ' + reads(...a); }, at(x) { return 'own ' + name(x) + arguments.length; } };
  const push = (o, s) => o.push(...s), push2 = (o, s) => o.push(0, ...s), at = (o, s) => o.at(...s), join = (o, s) => o.join(...s);
  test('push array', '2:3', () => push([], [ 1, 2 ]) + ':' + push2([], [ 1, 2 ]));
  test('push own', 'own 2: 1 2 :own 3: 0 1 2 ', () => push(own, [ 1, 2 ]) + ':' + push2(own, [ 1, 2 ]));
  test('at', '6:own 1 1', () => at([ 5, 6 ], [ 1 ]) + ':' + at(own, [ 1 ]));
  test('join', '1-2', () => join([ 1, 2 ], [ '-' ]));
  test('push null', 'threw TypeError', () => { try { return push(null, [ 1 ]); } catch (e) { return 'threw ' + e.constructor.name; } });
  test('no method', 'threw TypeError', () => { try { return push({}, [ 1 ]); } catch (e) { return 'threw ' + e.constructor.name; } });
  test('not a function', 'threw TypeError', () => { const f = 1; try { return f(...[ 1 ]); } catch (e) { return 'threw ' + e.constructor.name; } });
}

// this, the values in front and the callee are read before the spread runs code
{
  let x = 1;
  const change = { *[Symbol.iterator]() { x = 5; yield 7; } };
  const set = v => { x = 5; return v; };
  function that(...a) { return this + ':' + a.join(); }
  function two(a, b) { return this + ':' + a + ':' + b; }
  const some = function (...a) { return this + ':' + a.join(); };
  const o = { x: 'o', f(...a) { return this.x + a.join(); } };
  const order = (name, want, fn) => { x = 1; test('order ' + name, want, fn); };
  order('call', '1:7', () => that.call(x, ...change));
  order('call two', '1:1:7', () => two.call(x, x, ...change));
  order('call value', '1:7', () => some.call(x, ...change));
  order('call set', '1:7', () => that.call(x, set(7)));
  order('call set two', '1:7:5', () => two.call(x, set(7), x));
  order('call set value', '1:7', () => some.call(x, set(7)));
  order('lead', '2: 1 7 ', () => reads(x, ...change));
  order('lead value', '3: 1 5 7 ', () => { const f = reads; return f(x, set(5), ...change); });
  order('method', 'o7', () => { let p = o; return p.f(...{ *[Symbol.iterator]() { p = null; yield 7; } }); });
  order('push', '7:0', () => { let a = [], b = a; const c = []; a.push(...{ *[Symbol.iterator]() { a = c; yield 7; } }); return b.join() + ':' + c.length; });
  order('callee', '1: 7 ', () => { let f = reads; return f(...{ *[Symbol.iterator]() { f = null; yield 7; } }); });
  order('new', '1: 7 ', () => { let F = function (...a) { this.text = reads(...a); }; return new F(...{ *[Symbol.iterator]() { F = null; yield 7; } }).text; });
  order('steps', '1,2,3,4', () => { const log = [], l = v => (log.push(v), v); that.call(l(1), l(2), ...[ l(3) ].concat(l(4))); return log.join(); });
}

// the callee gets the values as they were
{
  const list = [ 1, 2, 3 ];
  const clears = (...a) => { list.length = 0; list.push(9, 9, 9, 9); return a.length + ':' + a[0] + ':' + a[2]; };
  const f = clears;
  test('cleared', '3:1:3', () => { const r = f(...list); list.length = 0; list.push(1, 2, 3); return r; });
  test('grown', '4:0:2', () => clears(0, ...list));
  test('own copy', 'false', () => ((...a) => a)(...list) === list);
}

// a method of the program called apply can change what it gets
{
  const o = { apply(x, a) { a[0] = 9; a.length = 2; return 'o'; } };
  const f = function () { o.apply(null, arguments); return reads(...arguments) + arguments.length + reads.apply(null, arguments) + [ ...arguments ] + new Array(...arguments).length; };
  test('changed arguments', '2: 9 2 22: 9 2 9,22', () => f(1, 2, 3));
  const g = (...r) => { o.apply(null, r); return reads(0, ...r) + r[0] + reads.apply(null, r) + [ ...r ]; };
  test('changed rest', '3: 0 9 2 92: 9 2 9,2', () => g(1, 2, 3));
  const loop = function () { let s = ''; for (let i = 0; i < 2; i++) { s += reads.apply(null, arguments); o.apply(null, arguments); } return s; };
  test('changed in a loop', '6: 1 2 3 4 5 6 2: 9 2 ', () => loop(1, 2, 3, 4, 5, 6));
  const tries = function () { try { o.apply(null, arguments); null.x; } catch { return reads.apply(null, arguments); } };
  test('changed in try', '2: 9 2 ', () => tries(1, 2, 3));
  const known = function () { reads.apply(null, arguments); return reads(...arguments); };
  test('unchanged', '3: 1 2 3 ', () => known(1, 2, 3));
}

// where calls can be
test('nested', '3: 4 "2: 2 3 " 1 ', () => reads(...[ 4 ], reads(...[ 2, 3 ]), ...[ 1 ]) && reads(4, reads(...[ 2, 3 ]), ...[ 1 ]));
test('nested lists', '3: 1 3 0 ', () => { const id = (...a) => a; return reads(1, ...id(3, ...id(...[ 0 ]))); });
test('two spreads', '5: 1 2 3 4 5 ', () => reads(...[ 1, 2 ], ...[ 3, 4 ], 5));
test('last value', '3: 1 2 0 ', () => reads(...[ 1, 2 ], 0));
test('conditions', 'yes', () => { let n = 0; const f = (...a) => a.length === 2; while (f(...[ 1, 2 ]) && n < 3) n++; return n === 3 && !f(...[ 1 ]) ? 'yes' : 'no'; });
test('optional', 'undefined:1: 5 :undefined:own', () => { const f = undefined, o = { m: () => 'own' }, n = null; return f?.(...[ 1 ]) + ':' + reads?.(...[ 5 ]) + ':' + n?.m(...[ 1 ]) + ':' + o.m?.(...[ 1 ]); });
test('recursion', '10', () => { const f = (n, ...r) => r.length === 0 ? n : n + f(...r); return f(1, 2, 3, 4); });
test('recursion grows', '20', () => { const f = (...r) => r.length === 20 ? r.length : f(0, ...r); return f(); });
test('mutual', '6', () => { const f = (...r) => r.length > 5 ? r.length : g(1, ...r), g = (...r) => f(...r); return f(); });
test('iife', '6', () => (function (a, b, c) { return a + b + c; })(...[ 1, 2, 3 ]));
test('catch', 'caught 1', () => { const f = (...a) => { throw 'caught ' + a[0]; }; try { return f(...[ 1 ]); } catch (e) { return e; } });
test('throwing spread', 'before', () => { let s = 'none'; const f = () => 'called'; try { return f(s = 'before', ...{ *[Symbol.iterator]() { yield 1; throw 0; } }); } catch { return s; } });
test('not iterable', 'threw TypeError', () => { const n = 5; try { return reads(...n); } catch (e) { return 'threw ' + e.constructor.name; } });
test('null', 'threw TypeError', () => { const n = null; try { return reads(1, ...n); } catch (e) { return 'threw ' + e.constructor.name; } });
test('generator callee', '1,2,3', () => { function* g(...a) { yield* a; } return [ ...g(...[ 1, 2, 3 ]) ].join(); });
test('generator caller', '2: 1 2 |3: "a" 1 2 ', () => { function* g(...a) { yield reads(...a); yield reads(yield, ...a); } const i = g(1, 2); const r = i.next().value; i.next(); return r + '|' + i.next('a').value; });
test('closures', '3', () => { const make = (...a) => () => reads(...a); return make(...[ 1, 2, 3 ])()[0]; });

const later = async () => {
  const wait = async x => x;
  async function f(...a) { await null; return reads(...a); }
  async function named(a, b) { return name(a) + name(b); }
  const g = f;
  const got = [ await f(...[ 1, 2 ]), await g(0, ...await wait([ 1, 2 ])), reads(await wait(1), ...await wait([ 2 ])), await named(...[ 1 ], ...[ 2 ]), await named(3, ...[ 4 ]), reads(...[ 1, 2, 3 ], await wait(4)) ].join('|');
  test('async', '2: 1 2 |3: 0 1 2 |2: 1 2 |1 2 |3 4 |4: 1 2 3 4 ', () => got);
};
later();