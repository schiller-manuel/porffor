// objects that stay objects, but whose properties are known as long as nothing changes them (compiler/flatten.js)
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];

// only read, in every way there is
const Read = { a: 1, b: 'two', c: null, d: -3, inner: { e: 5, deep: { f: 6 } }, twice() { return this.a * 2; } };
const { a, ...rest } = Read;
const listed = [];
for (const key in Read) listed.push(key);
same('read', [ Read.a, Read['b'], Read.c, Read.d, Read.inner.e, Read.inner.deep.f, Read.twice(), Read.missing === undefined ], [ 1, 'two', null, -3, 5, 6, 2, true ]);
same('by a computed key', [ Read[any('a')], Read.inner[any('e')], Read[any('inner')].deep.f ], [ 1, 5, 6 ]);
same('taken apart', [ a, rest.b, rest.inner.e ], [ 1, 'two', 5 ]);
same('listed', [ listed.join(), Object.keys(Read).length, Object.values(Read)[1], Object.entries(Read)[0], 'b' in Read, any('x') in Read ], [ 'a,b,c,d,inner,twice', 6, 'two', [ 'a', 1 ], true, false ]);
same('copied', [ { ...Read }.b, Object.assign({}, Read, { a: 7 }).a, JSON.stringify(Read), Read.a ], [ 'two', 7, '{"a":1,"b":"two","c":null,"d":-3,"inner":{"e":5,"deep":{"f":6}}}', 1 ]);
same('asked', [ Object.hasOwn(Read, 'a'), Read.hasOwnProperty('z'), Object.prototype.hasOwnProperty.call(Read, 'd'), Read === any(null), Read == null, Read != undefined ], [ true, false, true, false, false, true ]);

// changed, each time in another way
const Named = { a: 1, b: 2 }, readNamed = () => [ Named.a, Named.b, Object.keys(Named).length ];
same('before', readNamed(), [ 1, 2, 2 ]);
Named.a++;
same('by name', readNamed(), [ 2, 2, 2 ]);
const Computed = { a: 1, b: 2 }, readComputed = () => [ Computed.a, Computed.b ];
Computed[any('b')] = 3;
same('by a computed key', readComputed(), [ 1, 3 ]);
const Removed = { a: 1, b: 2 };
delete Removed[any('a')];
same('removed', [ Removed.a === undefined, Removed.b, Object.keys(Removed) ], [ true, 2, [ 'b' ] ]);
const Given = { a: 1 };
any(x => { x.a = 4; })(Given);
same('handed on', [ Given.a, Object.keys(Given) ], [ 4, [ 'a' ] ]);
const Target = { a: 1 }, readTarget = () => Target.a;
Object.assign(Target, { a: 5 });
same('the target of assign()', [ readTarget(), Object.keys(Target) ], [ 5, [ 'a' ] ]);
const First = { a: 1 }, none = [];
Object.assign(...none, First, { a: 6 });
same('the first after nothing', [ First.a, Object.keys(First) ], [ 6, [ 'a' ] ]);
const Shared = { a: 1, inner: { b: 2 } };
for (const x of Object.values(Shared)) if (typeof x === 'object') x.b = 7;
same('what is in it', [ Shared.a, Shared.inner.b ], [ 1, 7 ]);
const Outer = { inner: { b: 2 } };
any(x => { x.b = 8; })(Outer.inner);
same('an inner one handed on', [ Outer.inner.b, Object.keys(Outer) ], [ 8, [ 'inner' ] ]);
const Exchanged = { inner: { b: 2 } };
Exchanged[any('inner')] = { b: 9 };
same('an inner one exchanged', Exchanged.inner.b, 9);
const Itself = { a: 1, change() { this.a = 10; }, give() { return this; } };
Itself.change();
const changed = Itself.a;
Itself.give().a = 11;
same('by its methods', [ changed, Itself.a, Object.keys(Itself).length ], [ 10, 11, 3 ]);
const Own = { a: 1, hasOwnProperty: null };
Own.hasOwnProperty = function () { this.a = 12; return true; };
Own.hasOwnProperty('a');
same('by its own hasOwnProperty()', [ Own.a, Object.keys(Own).length ], [ 12, 2 ]);
const Method = { a: 1, f: null };
Method.f = any(function () { this.a = 13; });
Method.f();
same('by a method from somewhere', [ Method.a, Object.keys(Method).length ], [ 13, 2 ]);
const Compared = { a: 1, valueOf: any(function () { this.a = 14; return 3; }) };
const equal = Compared == 3;
same('when it is compared', [ equal, Compared.a ], [ true, 14 ]);
const Prototype = { a: 1, f: null };
Prototype.__proto__ = { f() { this.a = 15; } };
delete Prototype.f;
Prototype.f();
same('by a method of its prototype', Prototype.a, 15);
const Asked = { a: 1, b: 2 }, reader = { get(x) { x.a = 16; return x; } };
same('by something that only looks like a reader', [ reader.get(Asked).b, Asked.a, Object.keys(Asked).length ], [ 2, 16, 2 ]);
let Again = { a: 1 };
const readAgain = () => [ Again.a, Object.keys(Again).length ], againBefore = readAgain();
Again = { a: 17, b: 0 };
same('another object', [ againBefore, readAgain() ], [ [ 1, 1 ], [ 17, 2 ] ]);

// frozen ones can go anywhere, but not what is in them
const Frozen = Object.freeze({ a: 1, inner: { b: 2 }, fixed: Object.freeze({ c: 3 }) });
const thrown = f => {
  try { f(); return null; } catch (e) { return e.name; }
};
const tries = (() => {
  'use strict';
  return [ thrown(() => { any(Frozen).a = 2; }), thrown(() => { Frozen[any('a')] = 2; }), thrown(() => { delete Frozen[any('a')]; }), thrown(() => { Object.assign(Frozen, { a: 2 }); }), thrown(() => { any(Frozen).fixed.c = 4; }), thrown(() => { any(Frozen).inner.b = 5; }) ];
})();
same('frozen', [ tries, Frozen.a, Frozen.inner.b, Frozen.fixed.c ], [ [ 'TypeError', 'TypeError', 'TypeError', 'TypeError', 'TypeError', null ], 1, 5, 3 ]);
const Late = { a: 1, inner: { b: 2 } };
any(Late).a = 18;
Object.freeze(Late);
same('frozen later', [ Late.a, Late.inner.b ], [ 18, 2 ]);

// too early
const early = [ thrown(() => Early.a), thrown(() => Var.a) ];
const Early = { a: 1 };
var Var = { a: 1 };
same('too early', [ early, Early.a, Var.a, Object.keys(Early), Object.keys(Var) ], [ [ 'ReferenceError', 'TypeError' ], 1, 1, [ 'a' ], [ 'a' ] ]);

if (failed.length > 0) throw new Error(failed.length + ' failed\n' + failed.join('\n'));
console.log('ok');
