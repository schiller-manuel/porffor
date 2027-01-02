// new of functions only known when it runs: what they make is kept by function, nothing must be able to tell
const same = (actual, expected, what) => {
  if (!Object.is(actual, expected)) throw new Error(`${what}: ${String(actual)} instead of ${String(expected)}`);
};
const throws = (fn, type, what) => {
  try { fn(); } catch (e) {
    if (!(e instanceof type)) throw new Error(`${what}: threw ${e}`);
    return;
  }
  throw new Error(`${what}: did not throw`);
};
const protoOf = Object.getPrototypeOf, show = JSON.stringify;
const hidden = JSON.parse('{}'), any = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
const often = fn => { for (let i = 0; i < 6; i++) fn(i); };

const none = C => new C(), one = (C, a) => new C(a), two = (C, a, b) => new C(a, b), three = (C, a, b, c) => new C(a, b, c);
const four = (C, a, b, c, d) => new C(a, b, c, d), six = (C, a, b, c, d, e, f) => new C(a, b, c, d, e, f), list = (C, ...args) => new C(...args);

// numbers of arguments
function Plain(a, b) { this.a = a; this.b = b; this.n = arguments.length; }
class Point { constructor(a, b = 'none') { this.a = a; this.b = b; } sum() { return this.a + this.b; } }
class Rest { constructor(a, ...rest) { this.a = a; this.rest = rest; } }
class Many { constructor(a, b, c, d, e, f) { this.all = [ a, b, c, d, e, f ]; } }
class Empty {}
class Named extends Point { constructor(a) { super(a, 2); this.c = 3; } }
class Implied extends Named {}
often(i => {
  const P = any(Plain);
  same(show([ none(P), one(P, i), two(P, i, 1), three(P, i, 1, 2), four(P, i, 1, 2, 3), six(P, i, 1, 2, 3, 4, 5), list(P), list(P, i, 1, 2, 3, 4, 5, 6) ]),
    `[{"n":0},{"a":${i},"n":1},{"a":${i},"b":1,"n":2},{"a":${i},"b":1,"n":3},{"a":${i},"b":1,"n":4},{"a":${i},"b":1,"n":6},{"n":0},{"a":${i},"b":1,"n":7}]`, 'function');
  same(show([ none(any(Point)), one(any(Point), i), two(any(Point), i, 1), three(any(Point), i, undefined, 2) ]), `[{"b":"none"},{"a":${i},"b":"none"},{"a":${i},"b":1},{"a":${i},"b":"none"}]`, 'class');
  same(show([ none(any(Rest)), one(any(Rest), i), four(any(Rest), i, 1, 2, 3), six(any(Rest), i, 1, 2, 3, 4, 5) ]), `[{"rest":[]},{"a":${i},"rest":[]},{"a":${i},"rest":[1,2,3]},{"a":${i},"rest":[1,2,3,4,5]}]`, 'rest');
  same(show([ none(any(Many)), two(any(Many), i, 1), six(any(Many), i, 1, 2, 3, 4, 5) ]), `[{"all":[null,null,null,null,null,null]},{"all":[${i},1,null,null,null,null]},{"all":[${i},1,2,3,4,5]}]`, 'many');
  same(show([ none(any(Empty)), one(any(Named), i), three(any(Implied), i, 7, 8) ]), `[{},{"a":${i},"b":2,"c":3},{"a":${i},"b":2,"c":3}]`, 'extends');
  for (const C of [ Plain, Point, Rest, Many, Empty, Named, Implied ]) for (const make of [ none, one, two, three, four, six, list ]) {
    const o = make(any(C), 1);
    same(protoOf(o), C.prototype, C.name + ', prototype');
    same(o.constructor, C, C.name + ', constructor');
    same(o instanceof C, true, C.name + ', instanceof');
  }
  same(one(any(Implied), i).sum(), i + 2, 'inherited method');
});

// what isn't a constructor: found after the arguments were evaluated
const method = { m() {} }.m, { get } = Object.getOwnPropertyDescriptor({ get g() { return 1; } }, 'g');
const refused = [ () => {}, method, get, async function () {}, function* () {}, async () => {}, Math.max, [].push, parseInt, Symbol, undefined, null, 1, 'text', true, {}, [], new Point(1), Symbol('s'), (() => {}).bind(null), new Proxy(() => {}, {}) ];
often(() => refused.forEach((x, k) => {
  let evaluated = 0;
  throws(() => none(any(x)), TypeError, 'none, refused ' + k);
  throws(() => new (any(x))(evaluated++, evaluated++), TypeError, 'two, refused ' + k);
  throws(() => new (any(x))(1, 2, 3, 4, evaluated++), TypeError, 'five, refused ' + k);
  throws(() => new (any(x))(...[ evaluated++ ]), TypeError, 'list, refused ' + k);
  same(evaluated, 4, 'arguments before the question, ' + k);
}));

// those of the language, bound ones and proxies
const Bound = Point.bind({ no: 1 }, 5), Twice = Bound.bind(null, 6), asked = [];
const Proxied = new Proxy(Point, { get(t, k, r) { asked.push(k); return Reflect.get(t, k, r); } });
const Trapped = new Proxy(Point, { construct(t, args, target) { return { args, own: target === Trapped }; } });
class List extends Array { first() { return this[0]; } }
class Failure extends Error { constructor(m) { super(m); this.code = 7; } }
often(i => {
  same(one(any(Map), [ [ i, 2 ] ]).get(i), 2, 'Map');
  same(two(any(Array), i, 2).length, 2, 'Array');
  same(one(any(Array), i).length, i, 'Array of a length');
  same(one(any(Date), i).getTime(), i, 'Date');
  same(one(any(Error), 'm' + i).message, 'm' + i, 'Error');
  same(typeof one(any(Object), i), 'object', 'Object');
  same(two(any(List), i, 2).first(), i, 'own list');
  same(protoOf(two(any(List), i, 2)), List.prototype, 'own list, prototype');
  const e = one(any(Failure), 'x' + i);
  same([ e.message, e.code, e instanceof Failure, e instanceof Error, protoOf(e) === Failure.prototype ].join(), `x${i},7,true,true,true`, 'own error');
  same(show([ one(any(Bound), i), none(any(Twice)), none(any(Bound)) ]), `[{"a":5,"b":${i}},{"a":5,"b":6},{"a":5,"b":"none"}]`, 'bound');
  same(protoOf(one(any(Bound), i)), Point.prototype, 'bound, prototype');
  asked.length = 0;
  same(protoOf(two(any(Proxied), i, 1)), Point.prototype, 'proxy');
  same(asked.join(), 'prototype', 'proxy, asked once');
  same(show(two(any(Trapped), i, 1)), `{"args":[${i},1],"own":true}`, 'proxy with a trap');
});

// new.target
const seen = [];
function Target() { seen.push(new.target, (() => new.target)()); }
class TargetBase { constructor() { this.made = new.target; } }
class TargetSub extends TargetBase {}
function Either(a) { if (!new.target) return new Either(a); this.a = a; }
often(i => {
  seen.length = 0;
  none(any(Target)); any(Target)(); any(Target).call({}, 1, 2); list(any(Target), 1); six(any(Target), 1, 2, 3, 4, 5, 6); Reflect.construct(any(Target), [], any(Empty));
  same(seen.map(x => x === Target ? 'T' : x === Empty ? 'E' : x).join(), 'T,T,,,,,T,T,T,T,E,E', 'new.target');
  same(none(any(TargetBase)).made, TargetBase, 'class, new.target');
  same(none(any(TargetSub)).made, TargetSub, 'derived class, new.target');
  const o = any(Either)(i);
  same(o.a === i && protoOf(o) === Either.prototype, true, 'with and without new');
  same(protoOf(Reflect.construct(any(Plain), [ 1 ], any(Point))), Point.prototype, 'another target');
  same(protoOf(none(any(Plain))), Plain.prototype, 'and its own again');
  throws(() => any(Point)(1, 2), TypeError, 'class without new');
  throws(() => any(Point).call(none(any(Point)), 1), TypeError, 'class with call');
});

// what a constructor returns
const given = { given: 1 }, fn = () => 1;
function Returns(x) { this.own = 1; return x; }
class ReturnsToo { constructor(x) { this.own = 1; if (x !== undefined) return x; } }
class AboveThem extends ReturnsToo { added = 2; }
often(() => {
  for (const C of [ Returns, ReturnsToo ]) {
    for (const x of [ given, fn, [ 1 ], new Map(), /x/, new Proxy({}, {}) ]) same(one(any(C), any(x)), x, C.name + ' returns an object');
    for (const x of [ undefined, null, 0, NaN, 'text', '', true, 5n, Symbol('s') ]) {
      const o = one(any(C), any(x));
      same(o.own === 1 && protoOf(o) === C.prototype, true, C.name + ' returns no object');
    }
  }
  const other = {};
  same(one(any(AboveThem), other), other, 'field of an object the parent returned');
  same(other.added, 2, 'its value');
  same(show(none(any(AboveThem))), '{"own":1,"added":2}', 'without one');
});

// prototypes that change between two of them
function Changing() {}
const first = Changing.prototype, others = [ { kind: 'plain' }, Object.create(null), [ 1 ], fn, new Map(), new Proxy({}, {}), first ];
often(() => {
  for (const p of others) {
    Changing.prototype = p;
    for (let i = 0; i < 3; i++) same(protoOf(none(any(Changing))), p, 'changed prototype');
  }
  for (const p of [ 5, 'text', undefined, null, true, Symbol('s') ]) {
    Changing.prototype = p;
    for (let i = 0; i < 3; i++) same(protoOf(none(any(Changing))), Object.prototype, 'prototype that is no object');
  }
});
Changing.prototype = others[0];
same(none(any(Changing)).kind, 'plain', 'read through it');
others[0].kind = 'later';
same(none(any(Changing)).kind, 'later', 'read through it once more');
Object.defineProperty(Changing, 'prototype', { writable: false });
often(() => same(protoOf(none(any(Changing))), others[0], 'read-only prototype'));
Object.freeze(Changing);
often(() => same(protoOf(none(any(Changing))), others[0], 'frozen function'));

// members of their own, up to where they are found by name
function Crowded() { this.x = 1; }
for (let i = 0; i < 300; i++) {
  any(Crowded)['member' + i] = i;
  same(protoOf(none(any(Crowded))), Crowded.prototype, 'with ' + i + ' members');
  if (i % 50 === 7) { delete any(Crowded)['member' + (i - 3)]; same(none(any(Crowded)).x, 1, 'after deleting'); }
}
delete Crowded.name;
Crowded.prototype = given;
often(() => same(protoOf(none(any(Crowded))), given, 'crowded, changed'));

// room for the fields grows with what the constructor and others add
class Grows { constructor(n) { for (let i = 0; i < n; i++) this['f' + i] = i; } }
for (const n of [ 1, 3, 20, 2, 40, 0, 300, 5 ]) often(() => {
  const o = one(any(Grows), n);
  o.more = 'm';
  same(Object.keys(o).length, n + 1, 'number of fields');
  same(o.more + (n ? o['f' + (n - 1)] : ''), 'm' + (n ? n - 1 : ''), 'their values');
});

// more functions than are kept, most of them soon gone
const make = k => class { constructor(a) { this.a = a; this.k = k; } which() { return k; } };
const makeOld = k => { const F = function (a) { this.a = a; }; F.prototype.which = () => k; return F; };
const kept = [];
for (let i = 0; i < 4000; i++) {
  const C = any(i % 2 ? make(i) : makeOld(i)), a = one(C, i), b = one(any(C), a);
  if (a.which() !== i || b.which() !== i || b.a !== a || !(b instanceof C) || protoOf(b) !== C.prototype) throw new Error('closure ' + i);
  if (i % 7 === 0) kept.push([ C, a, i ]);
}
for (const [ C, a, i ] of kept) if (one(any(C), 1).which() !== i || a.a !== i || protoOf(a) !== C.prototype) throw new Error('kept closure ' + i);

// inside each other, and left early
class Tree { constructor(depth) { this.l = depth ? new (any(Tree))(depth - 1) : null; this.r = depth ? one(any(Tree), depth - 1) : null; } count() { return 1 + (this.l?.count() ?? 0) + (this.r?.count() ?? 0); } }
same(one(any(Tree), 8).count(), 511, 'tree');
class Throws { constructor(x) { this.x = x; if (x % 2) throw new RangeError('odd'); } }
often(i => i % 2 ? throws(() => one(any(Throws), i), RangeError, 'constructor that throws') : same(one(any(Throws), i).x, i, 'constructor that could throw'));
class Early extends Point { constructor() { this.x = 1; super(); } }
class Never extends Point { constructor() {} }
often(() => { throws(() => none(any(Early)), ReferenceError, 'this before super'); throws(() => none(any(Never)), ReferenceError, 'no super'); });

// collections while the objects are made
class Node2 { constructor(next, text) { this.next = next; this.text = text + '!'; this.list = [ text ]; } }
let chain = null;
for (let i = 0; i < 200000; i++) chain = i % 1000 ? two(any(Node2), chain, 'n' + i) : two(any(Node2), null, 'n' + i);
let length = 0;
for (let n = chain, i = 199999; n; n = n.next, i--, length++) if (n.text !== 'n' + i + '!' || n.list[0] !== 'n' + i || protoOf(n) !== Node2.prototype) throw new Error('chain ' + i);
same(length, 1000, 'chain');
console.log('ok');
