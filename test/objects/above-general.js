// Classes the compiler knows, above which something is a general object: what it inherits from isn't at a place that is known.
const n = process.argv.length > 5 ? 2 : 1, out = [];
const check = (name, got, want) => { if (String(got) !== want) out.push(`${name}: ${got} instead of ${want}`); };

// its instance is asked for all its names, one of the classes has a value of its own
{
  class A { constructor(v) { this.v = v; } }
  const a = new A(n);
  class B extends A { m() { return 'B' + this.v; } }
  class D extends B { static s = n; }
  class F extends D { m() { return 'F' + this.v; } }
  const f = new F(n);
  check('names', Reflect.ownKeys(a), 'v');
  check('is', [ f instanceof A, f instanceof B, f instanceof D, f instanceof F, a instanceof B ], 'true,true,true,true,false');
  check('calls', [ f.m(), new D(3).m(), D.s, F.s ], 'F1,B3,1,1');
}

// the same with something that isn't a function on the right
{
  class A { constructor(v) { this.v = v; } }
  const a = new A(n);
  class B extends A { m() { return 'B' + this.v; } }
  class D extends B { static s = n; }
  class F extends D { m() { return 'F' + this.v; } }
  const f = new F(n);
  check('is', [ f instanceof B, f.m(), D.s ], 'true,F1,1');
  let e; try { a instanceof n; } catch (x) { e = x; }
  check('error', e?.constructor.name, 'TypeError');
}

// the superclass gets names that are only known here, the ones below don't
{
  class A { constructor(v) { this.v = v; } static s(x) { return 'A.s' + x; } base() { return 'base' + this.v; } }
  class B extends A { m(x) { return 7 + typeof x; } static s(x) { return 'B' + super.s(x); } }
  class C extends B { m(x) { return 8 + String(x) + super.m(x); } }
  class D extends C { m(x) { return 'D' + super.m(x); } }
  class E extends D { constructor(v) { super(v); this.e = v; } }
  B[n > 1 ? 'x' : 'y'] = 5;
  B.prototype['z' + n] = function () { return 'z' + this.v; };
  const is = (x, f) => x instanceof f;
  for (const x of [ new C(n / 2), new D(n), new E('e') ]) check('above', [ x.m(1), x.base(), x.z1(), is(x, B), x instanceof C, is(x, D), x instanceof E ], x.constructor === C ? '81' + '7number,base0.5,z0.5,true,true,false,false' : x.constructor === D ? 'D817number,base1,z1,true,true,true,false' : 'D817number,basee,ze,true,true,true,true');
  check('statics', [ C.s(1), D.s(2), E.s(3), E.y, Object.getPrototypeOf(D) === C, Object.getPrototypeOf(C) === B ], 'BA.s1,BA.s2,BA.s3,5,true,true');
  // what it extends is only known here
  for (const X of [ n > 1 ? A : B, n > 1 ? C : D ]) {
    class F extends X { m(x) { return 'F' + super.m(x); } }
    const f = new F(3);
    check('of several', [ f.m(2), f.base(), f instanceof X, f instanceof E, F.s(1), Object.getPrototypeOf(F) === X ], (X === B ? 'F7number' : 'FD827number') + ',base3,true,false,BA.s1,true');
  }
}

if (out.length) throw new Error(out.join('\n'));
console.log('ok');
