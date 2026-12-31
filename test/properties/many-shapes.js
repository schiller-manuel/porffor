// reads at one place of objects with more shapes than it remembers: own, absent and inherited keys, which change in between
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const make = (n, i) => { const o = {}; for (let k = 0; k <= n; k++) o['p' + n + '_' + k] = k; if (i % 3) o.x = n * 100 + i % 3; o.last = n; return o; };
const x = o => o.x, last = o => o.last, y = o => o.y, five = o => [ o.a1, o.a2, o.x, o.a3, o.last ].join();
const all = [];
for (let n = 0; n < 40; n++) for (let i = 0; i < 6; i++) all.push(make(n, i));
// the sum of what's there and how many have nothing
const sum = f => { let s = 0, none = 0; for (const o of all) { const v = f(o); if (v === undefined) none++; else s += v; } return s + '/' + none; };
const often = (f, want, what) => { for (let r = 0; r < 4; r++) check(sum(f), want, what); };
often(x, '312240/80', 'own or absent');
often(last, '4680/0', 'own');
often(y, '0/240', 'absent');
check(five(all[0]) + ' ' + five(all[1]) + ' ' + five(all[77]) + ' ' + five({}), ',,,,0 ,,1,,0 ,,1202,,12 ,,,,', 'several at once');
const either = (want, what) => { for (let r = 0; r < 3; r++) { check(sum(y), want, what); check(sum(x), '312240/80', what + ', another key'); } };
Object.prototype.y = 5;
either('1200/0', 'given to all by the prototype');
delete Object.prototype.y;
either('0/240', 'taken away again');
Object.defineProperty(Object.prototype, 'y', { get() { return this.last; }, configurable: true });
either('4680/0', 'a getter of the prototype');
delete Object.prototype.y;
either('0/240', 'taken away once more');
const odd = f => { for (const o of all) if (o.last % 2) f(o); };
odd(o => Object.defineProperty(o, 'y', { get() { return 1; }, configurable: true }));
either('120/120', 'own getters');
odd(o => Object.defineProperty(o, 'y', { value: 2, configurable: true }));
either('240/120', 'data instead');
odd(o => { delete o.y; });
either('0/240', 'deleted');

// all other kinds of values at the same places
const kinds = [ 1, 'text', true, 1n, Symbol('s'), () => 1, [], new Map(), new Date(0), /x/, new Uint8Array(2), new Proxy({ x: 'proxied' }, {}), Object.create(null), Object.create({ x: 'inherited' }), class { static x = 'static'; } ];
for (let r = 0; r < 3; r++) {
  check(kinds.map(k => String(x(k))).join(), 'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,proxied,undefined,inherited,static', 'other kinds');
  check(kinds.every(k => y(k) === undefined && last(k) === undefined), true, 'absent in other kinds');
}
for (const none of [ null, undefined ]) {
  let error = null;
  try { x(none); } catch (e) { error = e; }
  check(error instanceof TypeError, true, 'of ' + none);
}
