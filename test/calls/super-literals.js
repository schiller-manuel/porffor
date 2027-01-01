// super(…) with literals: versions of the parent constructor for them
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};

class Base { constructor(kind, n) { this.sum = 0; for (let i = 0; i < n; i++) this.sum += i; this.kind = kind; } }
class A extends Base { constructor() { super('a', 5); this.own = 1; } }
class B extends Base { constructor() { super('b', 5); this.own = 2; } }
class C extends Base { constructor(k) { super(k, 5); this.own = 3; } }
class D extends A { constructor() { super(); this.more = 4; } }
class E extends Base { constructor() { super('a'); } }
class F extends Base { constructor() { super(null, true, 'more'); } }
const show = x => `${x.kind} ${x.sum} ${x.own} ${x.more} ${x.constructor.name}`;
test('the same literals as new', 'a 10 undefined undefined Base, a 10 1 undefined A', () => show(new Base('a', 5)) + ', ' + show(new A()));
test('other literals', 'b 10 2 undefined B,c 10 3 undefined C,1 10 3 undefined C,a 10 1 4 D,a 0 undefined undefined E,null 0 undefined undefined F', () => [ new B(), new C('c'), new C(n), new D(), new E(), new F() ].map(show).join());
test('an own class with a loop', '2000', () => {
  let t = 0;
  for (let i = 0; i < 50 * n; i++) t += new A().sum + new B().sum + new Base('b', 5).sum + new C('a').sum;
  return t;
});

function Old(kind, n) { this.kind = kind; this.n = 0; while (n-- > 0) this.n++; }
class G extends Old { constructor() { super('g', 3); } }
class H extends Old { constructor() { super('g', 3); return { kind: 'other', n }; } }
test('a function as the parent', 'g3g3other1', () => { const x = new Old('g', 3), y = new G(), z = new H(); return x.kind + x.n + y.kind + y.n + z.kind + z.n; });

class I { constructor(f, k) { this.r = f(k); for (let i = 0; i < k; i++) this.r += '.'; } }
class J extends I { constructor() { super(x => 'j' + x + n, 2); } }
class K extends I { constructor() { super(x => 'k' + x + n, 2); } }
test('functions and literals', 'j21..k21..2..', () => new J().r + new K().r + new I(x => x, 2).r);

process.exit(failed ? 1 : 0);
