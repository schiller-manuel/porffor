// obj.key += value for every kind of object and value
const test = (name, want, fn) => {
  let got;
  try { got = fn(); } catch (e) { got = e.constructor.name; }
  if (got !== want) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const add = (o, v) => { o.x += v; return o.x; };
const run = (make, ...values) => {
  let out = '';
  for (let i = 0; i < 3; i++) {
    const o = make();
    for (const v of values) out += String(add(o, v)) + ' ';
  }
  return out.slice(0, -1);
};
const three = x => `${x} ${x} ${x}`;

test('number', three('3 5.5'), () => run(() => ({ x: 1 }), 2, 2.5));
test('string', three('ab abc abcd'), () => run(() => ({ x: 'a' }), 'b', 'c', 'd'));
test('string and number', three('1a 1a2 1a2true'), () => run(() => ({ x: 1 }), 'a', 2, true));
test('number and nothing', three('NaN'), () => run(() => ({ x: 1 }), undefined));
test('null', three('1'), () => run(() => ({ x: null }), 1));
test('booleans', three('2'), () => run(() => ({ x: true }), true));
test('bigint', three('3'), () => run(() => ({ x: 1n }), 2n));
test('bigint and number', 'TypeError', () => add({ x: 1n }, 1));
test('symbol', 'TypeError', () => add({ x: Symbol() }, 1));
test('objects', three('3 3[object Object]'), () => run(() => ({ x: { valueOf: () => 1 } }), { valueOf: () => 2 }, {}));
test('missing', three('NaN'), () => run(() => ({}), 1));
test('missing string', three('undefineda'), () => run(() => ({}), 'a'));
test('long strings', 40000, () => {
  const o = { a: 1, x: '', b: 2 };
  for (let i = 0; i < 10000; i++) add(o, 'abcd');
  if (o.a !== 1 || o.b !== 2 || !o.x.endsWith('dabcd')) return 'broken';
  return o.x.length;
});
test('two strings from one', 'aaaabbbb/aaaacccc', () => {
  const long = 'aaaa'.repeat(1), a = { x: long }, b = { x: long };
  for (let i = 0; i < 4; i++) { add(a, 'b'); add(b, 'c'); }
  return a.x + '/' + b.x;
});
test('dictionary', 'ab 3', () => {
  const o = { x: 'a', y: 1, z: 2 };
  delete o.y;
  add(o, 'b');
  const p = { x: 1, y: 1, z: 2 };
  delete p.y;
  return o.x + ' ' + add(p, 2);
});
test('string, then number of the same shape', 'ab,3,ab', () => [ add({ x: 'a' }, 'b'), add({ x: 1 }, 2), add({ x: 'a' }, 'b') ].join());
test('inherited', '3,1,true', () => {
  const p = { x: 1 }, o = Object.create(p);
  const got = add(o, 2);
  return [ got, p.x, Object.hasOwn(o, 'x') ].join();
});
test('inherited long string', '9,8', () => {
  const p = { x: '' };
  for (let i = 0; i < 4; i++) add(p, 'ab');
  const o = Object.create(p);
  add(o, 'c');
  return [ o.x.length, p.x.length ].join();
});
test('accessors', '3 g s3', () => {
  const log = [];
  const o = { get x() { log.push('g'); return 1; }, set x(v) { log.push('s' + v); } };
  o.x += 2;
  let got = 0;
  class A { #x = 1; get x() { return this.#x; } set x(v) { this.#x = v; } }
  for (let i = 0; i < 2; i++) got = add(new A(), 2);
  return got + ' ' + log.join(' ');
});
test('read-only', 'TypeError', () => {
  'use strict';
  const o = Object.freeze({ x: 1 });
  o.x += 1;
});
test('functions, arrays and classes', '3,3,ab', () => {
  const f = () => {}, a = [];
  f.x = 1; a.x = 1;
  class A { static x = 'a'; }
  return [ add(f, 2), add(a, 2), add(A, 'b') ].join();
});
test('null and undefined', 'TypeErrorTypeError', () => {
  let out = '';
  for (const o of [ null, undefined ]) try { add(o, 1); } catch (e) { out += e.constructor.name; }
  return out;
});
test('primitives', 'undefined', () => {
  let got = 'undefined';
  (function () { try { const s = 'abc'; s.y += 1; got = String(s.y); } catch (e) { got = 'undefined'; } })();
  return got;
});
test('order', '6 1', () => {
  // the old value is read before the right side runs
  const o = { x: 1 };
  let seen;
  const f = () => { seen = o.x; o.x = 100; return 5; };
  for (let i = 0; i < 2; i++) { o.x = 1; o.x += f(); }
  return o.x + ' ' + seen;
});
test('right side changes the object', '6 undefined 6', () => {
  const o = { x: 1, y: 2 };
  const f = () => { delete o.y; return 5; };
  o.x += f();
  const p = { x: 1 };
  p.x += (Object.defineProperty(p, 'x', { value: 9, writable: true }), 5);
  return o.x + ' ' + o.y + ' ' + p.x;
});
test('proxy', 'get x,set x', () => {
  const log = [];
  const p = new Proxy({ x: 1 }, {
    get(t, k) { log.push('get ' + k); return t[k]; },
    set(t, k, v) { log.push('set ' + k); t[k] = v; return true; }
  });
  p.x += 1;
  return log.join();
});
test('computed keys', 'ab 3', () => {
  const put = (o, k, v) => { o[k] += v; return o[k]; };
  return put({ q: 'a' }, 'q', 'b') + ' ' + put([ 1 ], 0, 2);
});