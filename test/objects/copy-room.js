const eq = (a, b, what) => { a = JSON.stringify(a); b = JSON.stringify(b); if (a !== b) throw new Error(`${what}: ${a} instead of ${b}`); };
const both = (a, b) => ({ ...a, ...b });
const before = (a, b) => ({ x: 1, ...a, ...b });
const computed = (k, a) => ({ [k]: 0, ...a });
const assign = (a, b) => Object.assign({}, a, b);
const wide = n => { const o = {}; for (let i = 0; i < n; i++) o['k' + i] = i; return o; };
const wideEntries = n => { const o = []; for (let i = 0; i < n; i++) o.push(`"k${i}":${i}`); return `{${o.join(',')}}`; };
for (let i = 0; i < 100; i++) {
  eq(both({ a: i }, { b: 1, c: 2, d: 3, e: 's' + i }), { a: i, b: 1, c: 2, d: 3, e: 's' + i }, 'both');
  eq(before({ a: i }, { b: 1, c: 2, d: 3, e: 's' + i }), { x: 1, a: i, b: 1, c: 2, d: 3, e: 's' + i }, 'before');
  eq(computed('k' + i % 3, { b: 1, c: 2, d: 3, e: 's' + i }), { ['k' + i % 3]: 0, b: 1, c: 2, d: 3, e: 's' + i }, 'computed');
  eq(assign({ a: i }, { b: 1, c: 2, d: 3, e: 's' + i }), { a: i, b: 1, c: 2, d: 3, e: 's' + i }, 'assign');
}
for (let i = 0; i < 90; i++) {
  const w = wide(i), t = wideEntries(i);
  for (const [ name, f ] of [ [ 'both', both ], [ 'assign', assign ] ]) {
    if (JSON.stringify(f({}, w)) !== t) throw new Error(name + ' wide second ' + i);
    if (JSON.stringify(f(w, {})) !== t) throw new Error(name + ' wide first ' + i);
    if (JSON.stringify(f(w, w)) !== t) throw new Error(name + ' wide both ' + i);
  }
  const x = before(w, w);
  if (JSON.stringify(x) !== (i ? '{"x":1,' + t.slice(1) : '{"x":1}')) throw new Error('before wide ' + i + JSON.stringify(x));
  x.more = i; x.k0 = 'z';
  if (x.more !== i || x.k0 !== 'z' || x.x !== 1) throw new Error('later ' + i);
}

// keys that are set right after a copy
const setLater = [
  a => { const o = Object.assign({}, a, { c: 3 }); o.d = 4; o.e = 5; o.a = 6; return o; },
  a => { const o = Object.assign({}, a, { c: 3 }, null); o.d = 4; o.e = 5; o.a = 6; return o; },
  a => { const o = { ...a, c: 3 }; o.d = 4; o.e = 5; o.a = 6; return o; },
  a => { const o = { ...a }; o.c = 3; o.d = 4; o.e = 5; o.a = 6; return o; },
  a => { let o; o = Object.assign({}, a); o.c = 3; o.d = 4; o.e = 5; o.a = 6; return o; },
  // not what the call gives
  a => { const first = (x, y) => y, o = first({}, { ...a, c: 3 }); o.d = 4; o.e = 5; o.a = 6; return o; },
  a => { const o = Object.create({}, { a: { value: 6, enumerable: true, writable: true } }); o.b = a.b; o.c = 3; o.d = 4; o.e = 5; o.a = 6; return o; }
];
for (let i = 0; i < 20; i++) setLater.forEach((f, j) => eq(f({ a: i, b: 's' + i }), { a: 6, b: 's' + i, c: 3, d: 4, e: 5 }, 'set later ' + j));
const once = Object.assign({}, { a: 1 }, { b: 2 });
once.c = 3;
if (once.b === 2) once.d = 4;
const onceToo = { ...once };
onceToo.e = 5;
eq([ once, onceToo ], [ { a: 1, b: 2, c: 3, d: 4 }, { a: 1, b: 2, c: 3, d: 4, e: 5 } ], 'once');
console.log('ok');
