// what `new Object()` gives starts without fields, and those set on only some ways are missing on the others
const want = [
  'undefined 1 undefined true 2 1 false false',
  'y x,y q,y q,x,y',
  'undefined false i ;1 true odd i ;undefined false i ;3 true odd i ;',
  'last  last two   undefined 2 undefined false',
  'a b end  a caught end  undefined undefined false false',
  'y  late y  undefined 1 false',
  'z  x  undefined undefined false false',
  'a b d  b d  undefined false true',
  'undefined 1 undefined 1 undefined 1 5',
  'undefined 1 false y  x y  true undefined y ',
  'undefined 1 undefined 1.5',
  'undefined true undefined s',
  'undefined null undefined true false',
  'y  x y  {"y":2} {"x":1,"y":2} y,2 x,1,y,2',
  'undefined 1 undefined 1 undefined 1 undefined 1',
  'undefined 5 undefined false true 0 2 true true',
  'undefined 5 1 2 2 {"n":1} {"q":5,"w":"w","n":2}'
];
const log = (...l) => { const got = l.map(String).join(' '), w = want.shift(); if (got !== w) throw new Error(`got  ${got}\nwant ${w}`); };
const yes = process.argv.length > 1, no = !yes;
const show = o => { let s = ''; for (const k in o) s += k + ' '; return s; };
{ // Object(x) where x is only sometimes missing
  const f = (x, c) => { const o = Object(x); if (c) o.x = 1; o.y = 2; return o; };
  const a = f(undefined, no), b = f(undefined, yes), d = { q: 5 }, e = f(d, no), g = f({ q: 6 }, yes);
  log(a.x, b.x, d.x, e === d, e.y, g.x, 'x' in a, 'x' in d);
}
{ const f = (x, c) => { const o = Object(x); if (c) o.x = 1; o.y = 2; return Object.keys(o).join(); }; log(f(undefined, no), f(null, yes), f({ q: 1 }, no), f({ q: 1, x: 3 }, yes)); }
{ // in a loop: made anew every time
  const f = n => { let s = ''; for (let i = 0; i < n; i++) { const o = new Object(); if (i % 2) o.odd = i; o.i = i; s += o.odd + ' ' + ('odd' in o) + ' ' + show(o) + ';'; } return s; };
  log(f(4));
}
{ // before the loop, filled in it
  const f = n => { const o = new Object; for (let i = 0; i < n; i++) if (i === 2) o.two = i; else o.last = i; return o; };
  const a = f(1), b = f(3), d = f(0); log(show(a), show(b), show(d), a.two, b.two, d.last, 'last' in d);
}
{ // try
  const f = c => { const o = new Object(); try { o.a = 1; if (c) throw new Error('no'); o.b = 2; } catch { o.caught = true; } finally { o.end = 1; } return o; };
  const a = f(no), b = f(yes); log(show(a), show(b), a.caught, b.b, 'b' in b, 'caught' in a);
}
{ // a closure sets it
  const f = c => { const o = new Object(), set = () => { o.late = 1; }; if (c) set(); o.y = 1; return o; };
  const a = f(no), b = f(yes); log(show(a), show(b), a.late, b.late, 'late' in a);
}
{ // passed on before it is filled
  const fill = (o, c) => { if (c) o.x = 1; else o.z = 3; return o; }, f = c => fill(new Object(), c);
  const a = f(no), b = f(yes); log(show(a), show(b), a.x, b.z, 'x' in a, 'z' in b);
}
{ // deleted
  const f = c => { const o = new Object(); o.a = 1; o.b = 2; if (c) delete o.a; o.d = 3; return o; };
  const a = f(no), b = f(yes); log(show(a), show(b), b.a, 'a' in b, Object.hasOwn(a, 'a'));
}
{ // other names for it
  const O = Object, make = O, f = c => { const o = new O(); if (c) o.x = 1; o.y = 1; return o; }, g = c => { const o = globalThis.Object(); if (c) o.x = 1; return o; }, h = (K, c) => { const o = new K(); if (c) o.x = 1; return o; };
  log(f(no).x, f(yes).x, g(no).x, g(yes).x, h(make, no).x, h(make, yes).x, h(class { x = 5; }, no).x);
}
{ // subclasses
  class A extends Object { constructor(c) { super(); if (c) this.x = 1; this.y = 2; } }
  class B extends Object { y = 1; }
  const a = new A(no), b = new A(yes), d = new B(); if (no) d.x = 1;
  log(a.x, b.x, 'x' in a, show(a), show(b), a instanceof A, d.x, show(d));
}
{ // the same with values
  const f = (c, v) => { const o = new Object(); if (c) o.n = v; return o; };
  log(f(no, 1).n, f(yes, 1).n, f(no, 1.5).n, f(yes, 1.5).n); 
  const g = (c, v) => { const o = new Object(); if (c) o.n = v; return o; }; log(g(no, true).n, g(yes, true).n, g(no, 's').n, g(yes, 's').n);
  const h = (c, v) => { const o = new Object(); if (c) o.n = v; return o; }; log(h(no, null).n, h(yes, null).n, h(yes, undefined).n, 'n' in h(yes, undefined), 'n' in h(no, undefined));
}
{ // copies and texts
  const f = c => { const o = new Object(); if (c) o.x = 1; o.y = 2; return o; };
  const g = c => { const o = new Object(); if (c) o.x = 1; o.y = 2; return o; }, h = c => { const o = new Object(); if (c) o.x = 1; o.y = 2; return o; };
  log(show({ ...f(no) }), show({ ...f(yes) }), JSON.stringify(g(no)), JSON.stringify(g(yes)), Object.entries(h(no)).join(), Object.entries(h(yes)).join());
}
{ // through what calls it
  const f = c => { const [ o ] = [ undefined ].map(Object); if (c) o.x = 1; o.y = 2; return o; }, g = c => { const o = Object.call(null); if (c) o.x = 1; o.y = 2; return o; };
  const h = c => { const o = Object.bind(null)(); if (c) o.x = 1; o.y = 2; return o; }, j = c => { const o = Reflect.construct(Object, []); if (c) o.x = 1; o.y = 2; return o; };
  log(f(no).x, f(yes).x, g(no).x, g(yes).x, h(no).x, h(yes).x, j(no).x, j(yes).x);
}
{ // what it was given, next to literals
  const f = x => { const o = Object(x); return o; }, d = { q: 5, w: 'w' }, a = f(undefined), b = f(d), c = f(null);
  log(a.q, b.q, c.w, 'q' in a, 'q' in b, Object.keys(a).length, Object.keys(b).length, a !== c, b === d);
  const g = (x, y) => { const o = Object(x); o.n = y; return o; }, e = { q: 5, w: 'w' }, h = g(undefined, 1), i = g(e, 2);
  log(h.q, i.q, h.n, i.n, e.n, JSON.stringify(h), JSON.stringify(i));
}
if (want.length) throw new Error('left: ' + want.length);
