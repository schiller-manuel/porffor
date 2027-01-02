// super() calls the declared parent directly while it still is the prototype
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
function throws(name, type, fn) {
  try { fn(); } catch (e) { check(name, e instanceof type, true); return; }
  throw new Error(name + ': did not throw');
}
const show = o => Object.keys(o).map(k => k + '=' + String(o[k])).join();

class A { constructor(x) { this.a = x; this.t = new.target.name; } }
class B extends A { constructor(x) { super(x, 'unused'); this.b = x; } }
class C extends B { constructor(x) { super(x); this.c = x; } }
for (let i = 0; i < 50; i++) {
  check('two levels', show(new C(i)), 'a=' + i + ',t=C,b=' + i + ',c=' + i);
  check('instances', new C(1) instanceof A && new B(1) instanceof A && !(new B(1) instanceof C), true);
}

// another parent at run time, and back
class Other { constructor(x) { this.other = x; } }
Object.setPrototypeOf(C, Other);
check('changed parent', show(new C(1)), 'other=1,c=1');
Object.setPrototypeOf(C, function (x) { this.plain = x; });
check('function parent', show(new C(2)), 'plain=2,c=2');
Object.setPrototypeOf(C, B);
check('parent restored', show(new C(3)), 'a=3,t=C,b=3,c=3');
Object.setPrototypeOf(C, () => {});
throws('arrow parent', TypeError, () => new C(1));
Object.setPrototypeOf(C, null);
throws('no parent', TypeError, () => new C(1));
Object.setPrototypeOf(C, new Proxy(B, { construct(target, args, newTarget) { return Reflect.construct(target, [ args[0] * 2 ], newTarget); } }));
check('proxy parent', show(new C(4)), 'a=8,t=C,b=8,c=4');
Object.setPrototypeOf(C, B);

// the parent is looked up before the arguments run (V8 does it after)
class D extends A { constructor(x) { super((Object.setPrototypeOf(D, Other), x)); } }
const first = show(new D(1));
if (!globalThis.process?.versions?.v8) check('parent before arguments', first, 'a=1,t=D');
check('parent after arguments', show(new D(2)), 'other=2');

// parents that return
class Returns { constructor(o) { this.lost = 1; if (o) return o; } }
class Child extends Returns { constructor(o) { super(o); this.child = 1; } }
class Grandchild extends Child { constructor(o) { super(o); this.grand = 1; } }
const own = { own: 1 };
check('returned object', new Grandchild(own), own);
check('returned object fields', show(own), 'own=1,child=1,grand=1');
check('returned nothing', show(new Grandchild()), 'lost=1,child=1,grand=1');
check('returned prototype', new Grandchild() instanceof Grandchild, true);
function Sloppy(x) { this.x = x; return 5; }
class FromSloppy extends Sloppy { constructor(x) { super(x); } }
check('returned number', show(new FromSloppy(3)), 'x=3');
class Bad { constructor() { return 1; } }
throws('returned number twice', TypeError, () => { class E extends A { constructor() { super(1); return 1; } } new E(); });

// this before, twice and never
class Early extends A { constructor() { this.x = 1; super(1); } }
throws('this before super', ReferenceError, () => new Early());
class Twice extends A { constructor() { super(1); super(2); } }
throws('super twice', ReferenceError, () => new Twice());
class Never extends A { constructor() {} }
throws('no super', ReferenceError, () => new Never());
class InArrow extends A { constructor(x) { const f = () => super(x); f(); this.z = x; } }
check('super in an arrow', show(new InArrow(1)), 'a=1,t=InArrow,z=1');
throws('called', TypeError, () => C(1));
throws('called with this', TypeError, () => C.call({}, 1));

// default constructors pass everything on
class Base { constructor(a, b = 'none', ...rest) { this.all = [ a, b, rest.length, arguments.length ].join('/'); } }
class Middle extends Base { field = 1; }
class Last extends Middle {}
check('default constructors', show(new Last()), 'all=/none/0/0,field=1');
check('default constructors 1', show(new Last(1)), 'all=1/none/0/1,field=1');
check('default constructors 4', show(new Last(1, undefined, 3, 4)), 'all=1/none/2/4,field=1');
check('default length', Last.length, 0);
class Two { constructor(a, b) { this.a = a; this.b = b; } }
class DefaultTwo extends Two {}
for (let i = 0; i < 50; i++) {
  check('default two', show(new DefaultTwo(i, 'b')), 'a=' + i + ',b=b');
  check('default two missing', show(new DefaultTwo(i)), 'a=' + i + ',b=undefined');
  check('default two more', show(new DefaultTwo(i, 1, 2)), 'a=' + i + ',b=1');
}
class Counts { constructor() { this.n = arguments.length; arguments[0] = 'changed'; this.first = arguments[0]; } }
class DefaultCounts extends Counts {}
check('default arguments', show(new DefaultCounts(1, 2, 3)), 'n=3,first=changed');
class Both { constructor(...rest) { arguments[0] = 'changed'; this.first = rest[0]; } }
class DefaultBoth extends Both {}
check('arguments and rest', show(new DefaultBoth(1, 2)), 'first=1');
class Spread extends Two { constructor(...args) { super(...args); this.n = args.length; } }
check('spread', show(new Spread(1, 2, 3)), 'a=1,b=2,n=3');
const iterator = Array.prototype[Symbol.iterator];
Array.prototype[Symbol.iterator] = function* () { yield 'wrong'; };
const quiet = show(new DefaultTwo(1, 2));
Array.prototype[Symbol.iterator] = iterator;
check('default constructor does not iterate', quiet, 'a=1,b=2');

// classes made in a function capture their own variables
function make(tag) {
  class P { constructor(x) { this.p = tag + x; } }
  class Q extends P { constructor(x) { super(x); this.q = tag; } }
  class R extends Q {}
  return [ P, Q, R ];
}
const made = [ make('one'), make('two') ];
for (let i = 0; i < 50; i++) for (const [ P, Q, R ] of made) {
  const tag = new P('').p, q = new R(i);
  check('captured', show(q), 'p=' + tag + i + ',q=' + tag);
  check('captured class', q instanceof P && q instanceof Q, true);
}
Object.setPrototypeOf(made[0][1], made[1][0]);
check('same code, other captures', show(new made[0][2](1)), 'p=two1,q=one');

// expressions as parents
const mixin = Parent => class extends Parent { constructor(x) { super(x); this.mixed = x; } };
const M1 = mixin(A), M2 = mixin(M1), M3 = mixin(Other);
for (let i = 0; i < 20; i++) {
  check('mixin', show(new M2(i)).replace(/t=[^,]*,/, ''), 'a=' + i + ',mixed=' + i);
  check('mixin other', show(new M3(i)), 'other=' + i + ',mixed=' + i);
}
class Err extends Error { constructor(m) { super(m); this.code = 1; } }
class DefaultErr extends Err {}
check('builtin parent', new DefaultErr('text').message + new DefaultErr('text').code, 'text1');
class Items extends Array {}
check('builtin default', new Items(1, 2, 3).length, 3);

// any number of arguments, with the declared parent and with another one
class Args { constructor() { this.args = [ ...arguments ].join('/'); } }
class OtherArgs { constructor(...args) { this.others = args.length + '/' + args.join('/'); } }
class None extends Args { constructor() { super(); this.own = 0; } }
class One extends Args { constructor(x) { super(x); this.own = 1; } }
class Four extends Args { constructor(x) { super(x, 2, 3, 4); this.own = 4; } }
class Five extends Args { constructor(x) { super(x, 2, 3, 4, 5); this.own = 5; } }
class List extends Args { constructor(...x) { super(0, ...x, 9); this.own = 'l'; } }
const byCount = [ [ None, '', 0 ], [ One, 'x', 1 ], [ Four, 'x/2/3/4', 4 ], [ Five, 'x/2/3/4/5', 5 ], [ List, '0/x/y/9', 'l' ] ];
for (const parent of [ Args, OtherArgs, OtherArgs.bind(null), Args ]) for (const [ F, list, own ] of byCount) {
  Object.setPrototypeOf(F, parent);
  const count = list === '' ? 0 : list.split('/').length;
  for (let i = 0; i < 5; i++) check('arguments of ' + F.name, show(new F('x', 'y')), (parent === Args ? 'args=' + list : 'others=' + count + '/' + list) + ',own=' + own);
}
// the arguments are evaluated before it turns out that the parent can't be called
let evaluated = 0;
for (const parent of [ null, {}, Math.max, () => {}, { method() {} }.method ]) for (const F of [ class extends Args { constructor() { super(evaluated++); } }, class extends Args { constructor(...x) { super(...x, 1, 2, 3, evaluated++); } } ]) {
  Object.setPrototypeOf(F, parent);
  throws('parent without a constructor', TypeError, () => new F());
}
check('evaluated', evaluated, 10);

// parents that return arrays, functions and their only instance
class Gives { constructor(x) { return x; } }
class Taker extends Gives { mark = 1; constructor(x) { super(x); this.taken = 1; } }
class Only { constructor() { return Only.instance ??= this; } }
class Again extends Only { constructor() { super(); this.times = (this.times ?? 0) + 1; } }
class Hands extends Only { constructor() { return super(); } }
class Private extends Gives { #secret = 5; constructor(x) { super(x); } static read(x) { return x.#secret; } }
const given = [ [ 1 ], function () {}, {}, new Map(), new Date(0), /x/ ];
for (const x of given) {
  const proto = Object.getPrototypeOf(x), t = new Taker(x);
  check('given', t === x && t.taken + t.mark === 2 && Object.getPrototypeOf(x) === proto, true);
  check('private field on it', new Private(x) === x && Private.read(x), 5);
  throws('private field twice', TypeError, () => new Private(x));
}
const only = new Only();
for (let i = 1; i < 5; i++) check('only instance', new Again() === only && new Hands() === only && only.times === i && Object.getPrototypeOf(only) === Only.prototype, true);

// ways around super()
const leave = { left: 1 };
class Leaves extends A { constructor(how) { if (how === 1) return leave; if (how === 2) return; super(how); this.z = 1; if (how === 3) return leave; if (how === 4) return; this.y = 1; } }
for (let i = 0; i < 5; i++) {
  check('return before', new Leaves(1), leave);
  throws('return nothing before', ReferenceError, () => new Leaves(2));
  check('return after', new Leaves(3), leave);
  check('return nothing after', show(new Leaves(4)), 'a=4,t=Leaves,z=1');
  check('no return', show(new Leaves(5)), 'a=5,t=Leaves,z=1,y=1');
}
class GivesBack extends A { constructor(x) { super(x); return x; } }
for (const x of [ 1, 'a', null, true, 1n, Symbol.iterator ]) { let said; try { new GivesBack(x); } catch (e) { said = `${e}`; } check('returns a ' + typeof x, said, 'TypeError: Derived constructors may only return object or undefined'); }
class Branches extends A { constructor(x) { if (x > 1) super('many'); else if (x > 0) super('one'); this.z = x; } }
check('branches', show(new Branches(2)) + show(new Branches(1)), 'a=many,t=Branches,z=2a=one,t=Branches,z=1');
throws('no branch', ReferenceError, () => new Branches(0));
class Switches extends A { constructor(x) { switch (x) { case 1: return leave; case 2: x = 'two'; } super(x); this.z = 1; } }
check('switch before', new Switches(1) === leave && show(new Switches(2)), 'a=two,t=Switches,z=1');
class Labels extends A { constructor(x) { l: { if (x) break l; super(x); } this.z = 1; } }
check('label', show(new Labels(0)), 'a=0,t=Labels,z=1');
throws('label left', ReferenceError, () => new Labels(1));
class Caught extends A { constructor(x) { try { this.z = 1; } catch (e) { x = e instanceof ReferenceError; } super(x); try { super(x); } catch (e) { this.again = e instanceof ReferenceError; } } }
check('caught', show(new Caught()), 'a=true,t=Caught,again=true');
class InArguments extends A { constructor(f) { super(f(() => this)); } }
throws('this in the arguments', ReferenceError, () => new InArguments(get => get()));
let later;
const kept = new InArguments(get => { later = get; });
check('this of an arrow made before', later(), kept);
class InParameter extends A { constructor(x = this) { super(x); } }
throws('this in a parameter', ReferenceError, () => new InParameter());
check('parameter given', show(new InParameter(1)), 'a=1,t=InParameter');
class Throws { constructor() { throw new RangeError('no'); } }
class AfterThrow extends Throws { constructor() { try { super(); } catch { } return this; } }
throws('super threw', ReferenceError, () => new AfterThrow());
