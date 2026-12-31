// functions bound where nobody knows which function it is
const run = process.argv.length > 0;
let count = 0;
const is = (what, got, want) => {
  count++;
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const fails = (what, f, kind) => {
  let error;
  try { f(); } catch (e) { error = e; }
  is(what, error?.constructor, kind);
};
const table = JSON.parse('{"text":"a"}');
const hide = f => { table['f' + run] = f; return table['f' + run]; };
const show = x => x === undefined ? 'U' : x === null ? 'N' : typeof x === 'object' ? 'o' + x.id : typeof x === 'bigint' ? x + 'n' : Object.is(x, -0) ? '-0' : String(x);
const all = list => { let s = ''; for (const x of list) s += show(x) + ' '; return s; };
const o = { id: 1 }, p = { id: 2 };

// every number of arguments, bound and given
const takes = [
  function () { return this.id + ':' + all(arguments); },
  function (a) { return this.id + ':' + all(arguments.length ? [ a, ...[].slice.call(arguments, 1) ] : []); },
  function (...r) { return this.id + ':' + all(r); },
  function (a, b, ...r) { return this.id + ':' + all([ a, b, ...r ].slice(0, arguments.length)); }
];
const plain = [
  function () { return show(this) + ''; },
  function (a) { return show(this) + show(a); },
  function (a, b, c) { 'use strict'; return show(this) + show(a) + show(b) + show(c); },
  function (a, b, c, d, e, f) { return show(this) + show(a) + show(b) + show(c) + show(d) + show(e) + show(f); },
  function (a, b = 'd', { length } = 'xyz') { return show(this) + show(a) + show(b) + length; }
];
const values = [ 1, 'two', undefined, null, -0, 2.5, true ];
for (let bound = 0; bound <= 6; bound++) for (let given = 0; given <= 6; given++) {
  const held = values.slice(0, bound), rest = values.slice(1, 1 + given), what = bound + ' and ' + given;
  for (const f of takes) is(what, hide(f).bind(o, ...held)(...rest), '1:' + all([ ...held, ...rest ]));
  for (const f of plain) {
    if (f === plain[4] && [ ...held, ...rest ][2] === null) continue;
    is(what, hide(f).bind(o, ...held)(...rest), f.apply(o, [ ...held, ...rest ]));
  }
}
const sum = hide((a, b, c, d) => a + b * 10 + c * 100 + d * 1000);
const add = [ sum.bind(null), sum.bind(null, 1), sum.bind(null, 1, 2), sum.bind(null, 1, 2, 3), sum.bind(null, 1, 2, 3, 4), sum.bind(null, 1, 2, 3, 4, 5) ];
for (let i = 0; i < 20; i++) {
  is('none', add[0](1, 2, 3, 4), 4321);
  is('one', add[1](2, 3, 4), 4321);
  is('two', add[2](3, 4), 4321);
  is('three', add[3](4), 4321);
  is('four', add[4](), 4321);
  is('four and more', add[4](9, 9), 4321);
  is('five', add[5](), 4321);
}

// what this is
const self = hide(function () { return typeof this + (this === globalThis); }), strict = hide(function () { 'use strict'; return typeof this + this; });
is('object of a number', self.bind(5)(), 'objectfalse');
is('object of a text', self.bind('t')(), 'objectfalse');
is('nothing', self.bind(undefined)(), self());
is('strict number', strict.bind(5)(), 'number5');
is('strict nothing', strict.bind(null)(), 'objectnull');
is('call gives another', strict.bind(5).call(6), 'number5');
is('apply gives another', strict.bind(5).apply(6, []), 'number5');
is('a method', { strict: strict.bind(5) }.strict(), 'number5');
is('arrows keep theirs', hide((() => { const f = () => typeof o.id; return f; })()).bind(7)(), 'number');

// bound again and again
let again = hide(function (...r) { return this.id + ':' + all(r); });
for (let i = 0; i < 8; i++) {
  is('name ' + i, again.name, 'bound '.repeat(i));
  is('length ' + i, again.length, 0);
  again = again.bind(i ? p : o, i);
  is('call ' + i, again('end'), '1:' + all([ ...Array(i + 1).keys(), 'end' ]));
}
function named(a, b, c) { return a; }
const names = [ named, named.bind(null, 1), hide(named).bind(null), hide(named).bind(null, 1, 2), hide(named.bind(null, 1)).bind(null, 1), hide(hide(named).bind(null, 1)).bind(null, 1, 2, 3) ];
is('names', names.map(f => f.name).join(), 'named,bound named,bound named,bound named,bound bound named,bound bound named');
is('lengths', names.map(f => f.length).join(), '3,2,3,1,1,0');
for (const f of names.slice(1)) {
  is('keys', Object.getOwnPropertyNames(f).join(), 'length,name');
  is('no prototype', 'prototype' in f, false);
  is('no prototype', f.prototype, undefined);
  is('text', String(f).includes('native code'), true);
  is('flags', JSON.stringify(Object.getOwnPropertyDescriptor(f, 'name')), JSON.stringify({ value: f.name, writable: false, enumerable: false, configurable: true }));
  is('flags', JSON.stringify(Object.getOwnPropertyDescriptor(f, 'length')), JSON.stringify({ value: f.length, writable: false, enumerable: false, configurable: true }));
}

// names and lengths that change: what they were when bound
const early = hide(function first(a, b) {}), bound = early.bind(null), twice = bound.bind(null, 1);
Object.defineProperty(early, 'name', { value: 'second' });
Object.defineProperty(early, 'length', { value: 7.5 });
is('before', bound.name + bound.length, 'bound first2');
is('before, again', twice.name + twice.length, 'bound bound first1');
is('after', early.bind(null, 1).name + early.bind(null, 1).length, 'bound second6');
is('after, again', early.bind(null, 1).bind(null, 1).name + early.bind(null, 1).bind(null, 1).length, 'bound bound second5');
Object.defineProperty(bound, 'name', { value: 'mine' });
is('of a bound one', bound.bind(null).name + bound.bind(null).length, 'bound mine2');
for (const [ value, want ] of [ [ 'text', 0 ], [ -3, 0 ], [ Infinity, Infinity ], [ -Infinity, 0 ], [ NaN, 0 ], [ undefined, 0 ] ]) {
  Object.defineProperty(early, 'length', { value });
  is('length ' + String(value), early.bind(null).length, want);
}
Object.defineProperty(early, 'name', { value: { no: 'text' } });
is('no text', early.bind(null).name, 'bound ');
delete early.name;
delete early.length;
is('deleted', early.bind(null).name + early.bind(null).length, 'bound 0');
const adorned = hide(named).bind(null);
adorned.own = 1;
is('own', adorned.own + Object.keys(adorned).join() + adorned.name + adorned.length, '1ownbound named3');
is('own, bound again', adorned.bind(null).own, undefined);

// what they make
class Point { constructor(x, y) { this.x = x; this.y = y; this.by = new.target; } static made() {} }
class Far extends Point { constructor(...r) { super(...r); this.far = r.length; } }
function Old(x) { this.x = x; this.by = new.target; }
for (const C of [ Point, Far, Old ]) {
  const B = hide(C).bind({ id: 'ignored' }, 'x'), again = B.bind(null, 'y'), made = new B('y'), more = new again(1, 2, 3);
  is(C.name, made.x + made.y, C === Old ? 'xundefined' : 'xy');
  is(C.name, more.x + more.y, C === Old ? 'xundefined' : 'xy');
  is(C.name + ' by', made.by, C);
  is(C.name + ' by, again', more.by, C);
  is(C.name + ' of', Object.getPrototypeOf(made), C.prototype);
  for (const X of [ C, B, again ]) { is(C.name + ' instance', made instanceof X, true); is(C.name + ' no instance', o instanceof X, false); }
  is(C.name + ' by another', Reflect.construct(B, [ 1 ], Map).by, Map);
  is(C.name + ' of another', Object.getPrototypeOf(Reflect.construct(B, [ 1 ], Map)), Map.prototype);
  is(C.name + ' by itself', Reflect.construct(B, [ 1 ]).by, C);
  is(C.name + ' by what it is bound from', Reflect.construct(again, [ 1 ], B).by, C);
  const other = hide(Map).bind(null);
  is(C.name + ' by another bound one', Reflect.construct(again, [ 1 ], other).by, other);
  if (C !== Old) fails(C.name + ' without new', () => B(1), TypeError);
}
is('called', hide(Old).bind(p, 5)(), undefined);
is('called', p.x + String(p.by), '5undefined');
fails('no prototype to inherit from', () => class extends hide(Point).bind(null) {}, TypeError);
for (const f of [ x => x, { method() {} }.method, async function () {}, function* () {}, Math.max ]) fails('no constructor', () => new (hide(f).bind(null))(), TypeError);
class Even { static [Symbol.hasInstance](x) { return x % 2 === 0; } }
const even = hide(Even).bind(null);
is('its own answer', 4 instanceof even, true);
is('its own answer', 3 instanceof even, false);
fails('no prototype', () => ({}) instanceof hide(x => x).bind(null), TypeError);

// other things that can be called
const lines = [];
const proxied = hide(new Proxy(function (a, b) { return this.id + a + b; }, { apply: (f, self, args) => 'trapped ' + f.apply(self, args), construct: (f, args) => ({ args, id: 'made' }) }));
is('proxy', proxied.bind(o, 2)(3), 'trapped 6');
is('proxy, again', proxied.bind(o, 2).bind(null, 4)(), 'trapped 7');
is('proxy, name', proxied.bind(o).name + proxied.bind(o).length, 'bound 2');
is('proxy, new', new (proxied.bind(o, 2))(3).args.join(), '2,3');
const quiet = hide(new Proxy(Point, {}));
is('proxy of a class', new (quiet.bind(null, 1))(2).y, 2);
is('proxy of a class', new (quiet.bind(null, 1))(2) instanceof Point, true);
is('proxy of a bound one', new Proxy(hide(named).bind(null, 'a'), {})('b'), 'a');
is('built in', hide(Math.max).bind(null, 5)(3, 4), 5);
is('built in, many', hide(Math.max).bind(null, 5)(3, 4, 9, 7, 8), 9);
is('built in, this', hide([].slice).bind([ 1, 2, 3 ], 1)().join(), '2,3');
is('built in, name', hide([].slice).bind([]).name + hide([].slice).bind([]).length, 'bound slice2');
is('built in, new', new (hide(Map).bind(null, [ [ 1, 'one' ] ]))().get(1), 'one');
is('bind itself', hide(Function.prototype.bind).bind(named, null, 'x')()(), 'x');
is('call itself', hide(Function.prototype.call).bind(plain[2])(o, 1, 2, 3), 'o1123');
is('apply itself', hide(Function.prototype.apply).bind(plain[2], o)([ 1, 2, 3 ]), 'o1123');
fails('no function', () => hide(Function.prototype.bind).call({}), TypeError);
is('generator', [ ...hide(function* (a, b) { yield this.id; yield a; yield b; }).bind(o, 'a')('b') ].join(), '1,a,b');
const waits = hide(async function (a, b) { await null; lines.push(this.id + a + b); return a; }).bind(o, 'a');
const later = [ waits('b').then(x => lines.push(x)), Promise.resolve('c').then(waits) ];

// handed on
is('map', [ 1, 2, 3 ].map(hide((a, b, i) => a + b + i).bind(null, 10)).join(), '11,13,15');
is('sort', [ 3, 1, 2 ].sort(hide((sign, a, b) => sign * (a - b)).bind(null, -1)).join(), '3,2,1');
is('replace', 'a-b'.replace(/[a-z]/g, hide((by, x) => by + x).bind(null, '.')), '.a-.b');
is('other each time', hide(named).bind(null) === hide(named).bind(null), false);
is('as a key', new Map([ [ bound, 1 ] ]).get(bound), 1);
const getter = {};
Object.defineProperty(getter, 'x', { get: hide(function (a) { return this.id ?? a; }).bind(p, 1) });
is('getter', getter.x, 2);

// what they hold stays
const kept = [];
for (let i = 0; i < 300; i++) {
  let text = 'grown';
  for (let j = 0; j < 40; j++) text += i;
  kept.push(hide(function (a, b, c) { return this.i + a + b.i + c; }).bind({ i }, text, { i }, String(BigInt(i) ** 20n)), hide(x => x).bind(null, BigInt(i) ** 20n));
  text += 'more';
  is('not what comes after', text.length, 9 + 40 * String(i).length);
}
for (let i = 0; i < 300; i++) {
  is('kept ' + i, kept[i * 2](), i + 'grown' + String(i).repeat(40) + i + String(BigInt(i) ** 20n));
  is('kept ' + i, kept[i * 2 + 1]() === BigInt(i) ** 20n, true);
}
let depth = 0;
const deep = hide(() => { depth++; return deeper() + 1; }), deeper = deep.bind(null, 1);
fails('too deep', deeper, RangeError);
is('deep', depth > 500, true);
let long = hide(x => x);
for (let i = 0; i < 3000; i++) long = long.bind(null);
is('a long chain', long('end'), 'end');

Promise.all(later).then(() => {
  is('async', lines.join(), '1ab,a,1ac');
  console.log(count);
});
