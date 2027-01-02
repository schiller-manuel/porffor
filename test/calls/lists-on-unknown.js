// rest parameters and `arguments` of functions called through values nobody can follow
'use strict';
const pick = {};
const by = k => pick[k];
const text = v => typeof v === 'string' ? JSON.stringify(v) : Object.is(v, -0) ? '-0' : Array.isArray(v) ? `[${v.map(text)}]` : String(v);
const show = (...x) => console.log(x.map(text).join(' '));

pick.rest = function rest(...list) { return [ list.length, ...list ]; };
pick.two = function two(a, b, ...list) { return [ a, b, list.length, ...list ]; };
pick.args = function args() { const out = [ arguments.length ]; for (let i = 0; i < arguments.length; i++) out.push(arguments[i]); return out; };
pick.both = function both(a, ...list) { return [ arguments.length, a, arguments[0], arguments[1], list.length, ...list ]; };
pick.sum = function sum(...n) { let s = 0; for (const x of n) s += x; return s; };
pick.defaults = function defaults(a, b = a + 1, ...c) { return [ a, b, ...c ]; };
pick.strictEdits = function strictEdits(a) { arguments[0] = 7; return [ a, arguments[0] ]; };
pick.pass = function pass() { return by('rest').apply(this, arguments); };
pick.arrow = (...list) => by('args')(...list);
pick.slices = function slices() { return Array.prototype.slice.call(arguments, 1); };
pick.waits = async function waits(a, ...list) { await null; return [ a, ...list ]; };
pick.gives = function* gives(a, ...list) { yield a; yield* list; };
for (const k of Object.keys(pick)) {
  const f = by(k);
  for (const list of [ [], [ 0 ], [ -0, 1.5 ], [ 1, 2, 3 ], [ 1, , 3, undefined ], [ 5, 4, 3, 2, 1 ], [ 'a', 'b', null, true, 1n, 6, 7, 8, 9, 10 ] ]) {
    const how = r => r && typeof r.next === 'function' ? [ ...r ] : r;
    if (k === 'waits') { f(...list).then(r => show(k, 'later', r)); continue; }
    show(k, how(f(...list)), how(f.apply(null, list)), how(f.call(null, ...list)), how(Reflect.apply(f, undefined, list)));
  }
  if (k !== 'waits') show(k, [ ...[ f() ].flat() ], [ ...[ f(1) ].flat() ], [ ...[ f(1, 2) ].flat() ], [ ...[ f(1, 2, 3) ].flat() ], [ ...[ f(1, 2, 3, 4) ].flat() ], [ ...[ f(1, 2, 3, 4, 5) ].flat() ], [ ...[ f(1, 2, 3, 4, 5, 6, 7) ].flat() ]);
}

// the list changes before it is looked at
let shared = [];
pick.late = function (a = shared.length = 0, ...more) { shared.push(99); return [ a, more, shared.slice() ]; };
pick.lateArguments = function (a = (shared[1] = 'changed', shared.unshift('first'), 5)) { return [ a, ...arguments ]; };
for (const k of [ 'late', 'lateArguments' ]) {
  shared = [ undefined, 2, 3, 4, 5, 6 ]; show(k, by(k)(...shared));
  shared = [ undefined, 2, 3, 4, 5, 6 ]; show(k, by(k).apply(null, shared));
  shared = [ undefined, 2 ]; show(k, by(k)(...shared));
  shared = Array.from({ length: 50 }, (_, i) => i || undefined); show(k, by(k)(...shared));
}

// long lists while blocks are collected
pick.fill = function (...list) { let n = 0; for (const x of list) { const room = [ x, { x }, 'a' + x ]; n += room[2].length + room[1].x; } return [ list.length, n, list.at(-1) ]; };
pick.fillArguments = function () { let n = 0; for (let i = 0; i < arguments.length; i++) { const room = [ arguments[i], { x: arguments[i] } ]; n += room[1].x; } return [ arguments.length, n ]; };
pick.keep = function (...list) { return list; };
pick.keepArguments = function () { return arguments; };
const long = Array.from({ length: 1000 }, (_, i) => i);
for (const k of [ 'fill', 'fillArguments' ]) for (let i = 0; i < 40; i++) { const r = by(k)(...long); if (i % 20 === 0) show(k, r); }
const kept = [];
for (let i = 0; i < 60; i++) {
  kept.push(by('keep')(...long.map(x => ({ x: x + i }))), by('keepArguments')(...long.slice(0, i * 3).map(x => 'text ' + x)), by('keep')({ i }, [ i ]), by('keepArguments')(`${i}`, { i }));
  for (let k = 0; k < 50; k++) pick.waste = [ k, { k }, `waste ${k}` ];
}
let good = 0;
for (let i = 0; i < 60; i++) {
  const [ a, b, c, d ] = kept.slice(i * 4);
  if (a.length === 1000 && a.every((o, x) => o.x === x + i)) good++;
  if (b.length === i * 3 && [ ...b ].every((t, x) => t === 'text ' + x)) good++;
  if (c[0].i === i && c[1][0] === i && d[0] === `${i}` && d[1].i === i) good++;
}
show('kept', good);

// holes, zeros, growing texts
pick.kinds = function (...list) { return list.map((x, i) => i in list ? Object.is(x, -0) ? '-0' : x === undefined ? 'undefined' : typeof x === 'string' ? x.length : x : 'hole'); };
pick.kindsArguments = function () { const out = []; for (let i = 0; i < arguments.length; i++) out.push(i in arguments ? Object.is(arguments[i], -0) ? '-0' : arguments[i] === undefined ? 'undefined' : typeof arguments[i] === 'string' ? arguments[i].length : arguments[i] : 'hole'); return out; };
const grown = [ 'x', 0, -0, , null ];
for (let i = 0; i < 2000; i++) grown[0] += 'yz' + i;
for (const k of [ 'kinds', 'kindsArguments' ]) { show(k, by(k)(...grown), by(k).apply(null, grown), by(k)(grown[0], 0, -0, undefined, null), by(k)(0, -0), by(k)(...[ 0, -0 ])); }

// what is thrown goes through, also with holes in the list
pick.throws = function (...list) { if (list.length > 2) throw new RangeError('with ' + list.length); return list; };
for (const list of [ [ 1 ], [ 1, , 3 ], [ , , , , , , , ], long ]) {
  try { show(by('throws')(...list)); } catch (e) { show(e.name, e.message); }
  try { show(by('throws').apply(undefined, list)); } catch (e) { show(e.name, e.message); }
}

// constructors, derived ones, bound functions, proxies, callbacks with three values
pick.Base = class { constructor(...list) { this.list = list; this.of = new.target.name; } };
pick.Named = class { constructor(a, ...list) { this.list = [ a, '|', ...list ]; this.of = new.target.name; } };
pick.Old = function (a) { this.list = [ ...arguments ]; this.of = new.target === undefined ? 'none' : new.target.name; };
pick.Derived = class extends by('Base') {};
pick.Passes = class extends by('Named') { constructor(...list) { super(...list); } };
pick.Arguments = class extends by('Old') { constructor() { super(...arguments); } };
for (const k of [ 'Base', 'Named', 'Old', 'Derived', 'Passes', 'Arguments' ]) for (const list of [ [], [ 1 ], [ 1, 2, 3 ], [ 1, 2, 3, 4, 5, 6 ] ]) {
  const K = by(k), a = new K(...list), b = Reflect.construct(K, list), c = new (K.bind(null, 'bound'))(...list), d = new (new Proxy(K, {}))(...list);
  show(k, a.list, a.of, b.list, b.of, c.list, c.of, d.list, d.of);
}
pick.bound = by('keep').bind(null, 1, 2);
pick.proxied = new Proxy(by('keep'), {});
pick.trapped = new Proxy(by('keep'), { apply(f, self, list) { return [ 'trap', ...list, f(...list) ]; } });
for (const k of [ 'bound', 'proxied', 'trapped' ]) show(k, by(k)(), by(k)(3), by(k)(3, 4, 5), by(k)(3, 4, 5, 6, 7));
show([ 7, 8 ].map(by('keep')).map(x => x.length), [ 7, 8 ].map(by('keepArguments')).map(x => [ x.length, x[0], x[1], x[2].length ]), [ 3, 1, 2 ].reduce(by('keep')).length);
show('abc'.replace(/(b)/, by('keep')), 'abc'.replace('b', by('kinds')), Array.from([ 5, 6 ], by('keep')), new Map([ [ 'a', 1 ] ]).forEach(by('keep')));
show(`${by('keep')`a${1}b${2}c`.length}`, by('keepArguments')`x${7}`.length);

// one in the other, as deep as it goes
pick.deep = function (n, ...list) { return n === 0 ? list : by('deep')(n - 1, ...list, n); };
pick.deepArguments = function (n) { return n === 0 ? arguments.length : by('deepArguments')(n - 1, ...[ ...arguments ].slice(1), n); };
show(by('deep')(12), by('deep')(40).length, by('deepArguments')(12), by('deepArguments')(40));
pick.endless = function (...list) { return by('endless')(...list) + 1; };
try { by('endless')(1, 2); } catch (e) { show(e.name); }
