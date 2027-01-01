// lastIndex read and written in places that see regexps and other values
const late = String(Date.now()).slice(99);
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(what + ': ' + String(got) + ' instead of ' + String(want));
};
const throws = (f, what) => {
  let e;
  try { f(); } catch (x) { e = x; }
  if (!(e instanceof TypeError)) throw new Error(what + ': ' + e);
};
const get = r => r.lastIndex, set = (r, v) => (r.lastIndex = v), strict = (r, v) => { 'use strict'; r.lastIndex = v; return r.lastIndex; };
const make = [ () => /a/g, () => new RegExp('a' + late, 'g'), () => ({ lastIndex: 0 }), () => Object.assign([ 1 ], { lastIndex: 0 }), () => Object.assign(/a/g, { own: 1 }), () => new (class extends RegExp {})('a', 'g') ];
const object = {};
const values = [ 0, 1, 2147483647, 2147483648, 4294967295, 1e300, -1, 0.5, -0, NaN, Infinity, 'a', '3', null, undefined, true, object, 7n, Symbol.iterator ];

for (let round = 0; round < 3; round++) for (const f of make) {
  const r = f();
  for (const v of values) {
    check(set(r, v), v, 'the assignment');
    check(get(r), v, 'set');
    check(strict(r, v), v, 'set in strict code');
  }
  for (const v of values) { set(r, v); set(r, 2); check(get(r), 2, 'a number after ' + String(v)); }
  r.lastIndex++;
  r.lastIndex += 4;
  check(r.lastIndex--, 7, 'counted');
  check(get(r), 6, 'counted down');
  check(Object.getOwnPropertyDescriptor(r, 'lastIndex').value, 6, 'described');
  check(Object.keys(r).includes('lastIndex'), !(r instanceof RegExp), 'enumerable');
  Object.defineProperty(r, 'lastIndex', { writable: false });
  set(r, 1);
  check(get(r), 6, 'read-only');
  throws(() => strict(r, 1), 'read-only');
}
for (const x of [ 'text', 5, true, 5n, Symbol.iterator ]) {
  check(set(x, 1), 1, 'on a primitive');
  check(get(x), undefined, 'on a primitive');
  throws(() => strict(x, 1), 'on a primitive, strict');
}
for (const x of [ null, undefined ]) {
  throws(() => get(x), 'get of ' + x);
  throws(() => set(x, 1), 'set of ' + x);
}
let log = '';
const watched = { get lastIndex() { log += 'g'; return 3; }, set lastIndex(v) { log += 's' + v; } };
check(set(watched, 5) + get(watched), 8, 'accessors');
check(log, 's5g', 'accessors');
const proxied = new Proxy(/a/g, { get: (t, k) => k === 'lastIndex' ? 9 : t[k], set: (t, k, v) => { log = String(k) + v; return true; } });
check(get(proxied) + set(proxied, 4), 13, 'proxy');
check(log, 'lastIndex4', 'proxy');
check(get(Object.create(/a/g)), 0, 'inherited');

// other properties, before and after a regexp has its own
const source = r => r.source, flags = r => r.flags, extra = r => r.extra, by = (r, k) => r[k];
for (let round = 0; round < 3; round++) {
  const all = [ /a+/g, new RegExp('a+' + late, 'g'), { source: 'a+', flags: 'g' }, new (class extends RegExp { get extra() { return this.lastIndex; } })('a+', 'g') ];
  for (const r of all) for (let i = 0; i < 4; i++) {
    set(r, i);
    check(source(r) + flags(r) + get(r), 'a+g' + i, 'read');
    check(by(r, 'source') + by(r, 'last' + 'Index') + by(r, { toString: () => 'lastIndex' }) + by(r, 'none' + late), 'a+' + i + i + 'undefined', 'read by key');
    check(extra(r), r === all[3] ? i : undefined, 'extra');
  }
  RegExp.prototype.extra = 'all';
  check(all.map(extra).join(), 'all,all,,2'.replace('2', 3), 'on the prototype');
  all[0].extra = 'own';
  check(all.map(extra).join(), 'own,all,,3', 'an own one');
  delete RegExp.prototype.extra;
  check(all.map(extra).join(), 'own,,,3', 'no longer on the prototype');
  check(all[0].exec('baaa')?.[0] + get(all[0]), 'a4', 'still used');
  Object.setPrototypeOf(all[1], { extra: 'other' });
  check(extra(all[1]) + get(all[1]), 'other3', 'another prototype');
}

// the order: the value first, then the object is looked at
const order = r => { r.lastIndex = (r = null, 3); };
const one = /a/g;
order(one);
check(one.lastIndex, 3, 'the object from before');

console.log('ok');
