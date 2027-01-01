// classes that extend builtin ones and replace their methods, and objects with methods of their own
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const log = [];
class M extends Map { get(k) { return 'map ' + super.get(k); } }
class S extends Set { has(k) { return 'set ' + super.has(k); } }
class A extends Array { push(x) { return 'array ' + super.push(x); } }
class D extends Date {
  getTime() { return 'time ' + super.getTime(); }
  toISOString() { return 'iso'; }
}
class E extends Error { toString() { return 'error ' + this.message; } }
class T extends TypeError { toString() { return 'type ' + this.message; } }
class U extends Uint8Array { fill() { return 'bytes'; } }
class R extends RegExp { test() { return 'regexp'; } }
class V extends DataView { getInt8(i) { return 'view ' + super.getInt8(i); } }
class B extends ArrayBuffer { slice() { return 'buffer'; } }
class WM extends WeakMap { get(k) { return 'weak ' + super.get(k); } }
class WS extends WeakSet { has(k) { return 'weak ' + super.has(k); } }
class WR extends WeakRef { deref() { return 'ref'; } }
class N extends Number { toFixed() { return 'number'; } }
class P extends Promise {
  then(a, b) { log.push('then'); return super.then(a, b); }
  catch(f) { log.push('catch'); return super.catch(f); }
}

const key = {};
const unknown = {
  get: (x, k) => x.get(k), has: (x, k) => x.has(k), push: (x, v) => x.push(v), time: x => x.getTime(), iso: x => x.toISOString(), text: x => x.toString(), fill: x => x.fill(1), test: x => x.test('a'),
  int8: x => x.getInt8(0), slice: x => x.slice(0), deref: x => x.deref(), fixed: x => x.toFixed(1),
};
for (let i = 0; i < 2; i++) {
  const m = new M([ [ 1, 2 ] ]), d = new D(5), e = new E('m'), t = new T('m'), wm = new WM([ [ key, 3 ] ]);
  check('Map', m.get(1), 'map 2');
  check('Set', new S([ 1 ]).has(1), 'set true');
  check('Array', new A().push(4), 'array 1');
  check('Date', `${d.getTime()} ${d.toISOString()} ${d.getUTCFullYear()}`, 'time 5 iso 1970');
  check('Error', `${e.toString()} ${e} ${t.toString()} ${t}`, 'error m error m type m type m');
  check('Uint8Array', new U(2).fill(1), 'bytes');
  check('RegExp', new R('a').test('a'), 'regexp');
  check('DataView', new V(new ArrayBuffer(4)).getInt8(0), 'view 0');
  check('ArrayBuffer', new B(3).slice(0), 'buffer');
  check('WeakMap', wm.get(key), 'weak 3');
  check('WeakSet', new WS([ key ]).has(key), 'weak true');
  check('WeakRef', new WR(key).deref(), 'ref');
  check('Number', new N(4).toFixed(1), 'number');

  check('unknown maps', [ m, new Map([ [ 1, 5 ] ]) ].map(x => unknown.get(x, 1)).join(), 'map 2,5');
  check('unknown weak maps', [ wm, new WeakMap([ [ key, 5 ] ]) ].map(x => unknown.get(x, key)).join(), 'weak 3,5');
  check('unknown sets', [ new S([ 1 ]), new Set([ 1 ]) ].map(x => unknown.has(x, 1)).join(), 'set true,true');
  check('unknown arrays', [ new A(), [ 1 ] ].map(x => unknown.push(x, 1)).join(), 'array 1,2');
  check('unknown dates', [ d, new Date(7) ].map(unknown.time).join() + [ d, new Date(7) ].map(unknown.iso).join(), 'time 5,7iso,1970-01-01T00:00:00.007Z');
  check('unknown errors', [ e, t, new Error('q'), new TypeError('q'), 5, 'x' ].map(unknown.text).join(), 'error m,type m,Error: q,TypeError: q,5,x');
  check('unknown rest', `${unknown.fill(new U(1))} ${unknown.fill(new Uint8Array(2))} ${unknown.test(new R('b'))} ${unknown.test(/b/)} ${unknown.int8(new V(new ArrayBuffer(1)))} ${unknown.deref(new WR(key))} ${unknown.deref(new WeakRef(key)) === key} ${unknown.fixed(new N(1))} ${unknown.fixed(1)}`,
    'bytes 1,1 regexp false view 0 ref true number 1.0');
  check('unknown slices', `${unknown.slice(new B(2))} ${unknown.slice(new ArrayBuffer(2)).byteLength} ${unknown.slice('abc')} ${unknown.slice([ 1, 2 ])}`, 'buffer 2 abc 1,2');

  // methods of the object itself
  const own = (x, name) => {
    x[name] = () => 'own';
    return x;
  };
  check('own', `${own(new Date(5), 'getTime').getTime()} ${own(new Error('x'), 'toString').toString()} ${own(Promise.resolve(1), 'then').then()} ${own(new WeakMap(), 'get').get()} ${own(new ArrayBuffer(1), 'slice').slice()}`, 'own own own own own');
  check('own, unknown', `${unknown.time(own(new Date(5), 'getTime'))} ${unknown.text(own(new Error('x'), 'toString'))} ${unknown.get(own(new Map(), 'get'))}`, 'own own own');
  const like = Object.setPrototypeOf(new Date(5), { getTime: () => 'other' });
  check('other prototype', `${like.getTime()} ${unknown.time(like)}`, 'other other');
}

new P(done => done(1)).then(x => x);
P.reject(1).catch(() => 1);
setTimeout(() => {
  check('Promise', log.join(), 'then,catch,then');
  if (failed) throw new Error(`${failed} checks failed`);
  console.log('ok');
}, 1);
