
// elements of arrays, typed arrays and texts count when they are further up: typed arrays answer for every
// number, what is frozen refuses writes to objects below it
const unknown = x => process.argv.length > 90 ? null : x;
const n = unknown(2);
const check = (name, f, want) => {
  let got;
  try { got = JSON.stringify(f(), (k, v) => v === undefined ? 'undefined' : v); } catch (e) { got = e.constructor.name; }
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const below = p => unknown(Object.create(unknown(p)));
const put = (o, k, v) => { 'use strict'; o[k] = v; };
const putLoosely = (o, k, v) => { o[k] = v; };
const bytes = () => new Uint8Array([ 5, 6 ]);

check('reads below bytes', () => { const o = below(bytes()); return [ o[0], o[1], o[n], o['0'], o['1.5'], o['-0'], o.x ]; }, '[5,6,"undefined",5,"undefined","undefined","undefined"]');
check('in below bytes', () => { const o = below(bytes()); return [ 0 in o, n in o, '1' in o, '1.5' in o, Reflect.has(o, '1'), Reflect.has(o, '2') ]; }, '[true,false,true,false,true,false]');
check('no prototype is asked above bytes', () => {
  Object.prototype[7] = 'above';
  const o = below(bytes()), r = [ o[7], 7 in o, {}[unknown(7)], below([ 1 ])[7] ];
  delete Object.prototype[7];
  return r;
}, '["undefined",false,"above","above"]');
check('length below bytes', () => below(bytes()).length, 'TypeError');
check('bytes that grow', () => {
  const buffer = new ArrayBuffer(2, { maxByteLength: 8 }), o = below(new Uint8Array(buffer)), r = [ o[4], 4 in o ];
  buffer.resize(6);
  return [ ...r, o[4], 4 in o ];
}, '["undefined",false,0,true]');

for (const write of [ put, putLoosely, (o, k, v) => { if (!Reflect.set(o, k, v)) throw new TypeError('refused'); } ]) {
  check('writes below bytes', () => {
    const o = below(bytes());
    for (const k of [ 0, 5, '1', '1.5', 'x' ]) write(o, k, 9);
    return [ Object.keys(o), o[0], o[5], bytes()[0] ];
  }, '[["0","1","x"],9,"undefined",5]');
  check('writes below texts', () => {
    const o = below(new String('ab'));
    write(o, 5, 1);
    try { write(o, 1, 2); } catch (e) { if (write === putLoosely) throw e; }
    return [ Object.keys(o), o[0], o[1], o[5], o.length ];
  }, '[["5"],"a","b",1,2]');
  check('writes below arrays', () => {
    const o = below([ 1, 2 ]);
    write(o, 0, 5);
    write(o, 7, 6);
    return [ Object.keys(o), o[0], o[1], o[7], o.length ];
  }, '[["0","7"],5,2,6,2]');
  check('writes below frozen arrays', () => {
    const o = below(Object.freeze([ 1, 2 ]));
    write(o, 7, 6);
    try { write(o, 0, 5); } catch (e) { if (write === putLoosely) throw e; }
    return [ Object.keys(o), o[0], o[7] ];
  }, '[["7"],1,6]');
}
check('frozen above', () => put(below(Object.freeze([ 1, 2 ])), 0, 5), 'TypeError');
check('length of what is frozen', () => put(below(Object.freeze([ 1, 2 ])), 'length', 5), 'TypeError');
check('length of bytes', () => put(below(bytes()), 'length', 5), 'TypeError');
check('frozen later', () => {
  const p = unknown([ 1, 2 ]), first = below(p), second = below(p);
  put(first, 0, 5);
  Object.freeze(p);
  put(first, 0, 6);
  putLoosely(second, 0, 7);
  return [ first[0], second[0] ];
}, '[6,1]');
check('sealed above', () => { const o = below(Object.seal([ 1, 2 ])); put(o, 0, 5); return [ Object.keys(o), o[0] ]; }, '[["0"],5]');
check('one element above can not be written', () => {
  const o = below(Object.defineProperty([ 1, 2 ], 1, { value: 7, writable: false }));
  put(o, 0, 5);
  putLoosely(o, 1, 6);
  return [ Object.keys(o), o[0], o[1] ];
}, '[["0"],5,7]');

// arrays that have something like this as their prototype
const under = (a, p) => unknown(Object.setPrototypeOf(unknown(a), unknown(p)));
check('arrays below frozen arrays', () => {
  const a = under([ 1 ], Object.freeze([ 5, 6, 7 ]));
  putLoosely(a, 0, 2);
  putLoosely(a, 1, 3);
  putLoosely(a, 4, 4);
  return [ Object.keys(a), a.length, a[1], a[4] ];
}, '[["0","4"],5,6,4]');
check('push below frozen arrays', () => under([ 1 ], Object.freeze([ 5, 6, 7 ])).push(4), 'TypeError');
check('arrays below bytes', () => {
  const a = under([ 1 ], bytes());
  for (const k of [ 0, 1, 4 ]) put(a, k, 3);
  return [ Object.keys(a), a.length, a[4] ];
}, '[["0","1"],2,"undefined"]');
check('setters for elements', () => {
  const got = [];
  class List extends Array { set 1(v) { got.push(v, this.length); } }
  const a = unknown(new List());
  for (const k of [ 0, 1, 2 ]) put(a, k, k + 5);
  return [ got, Object.keys(a), a.length ];
}, '[[6,1],["0","2"],3]');
check('values that can not be written', () => put(under([ 1 ], Object.freeze({ __proto__: Array.prototype, 1: 5 })), 1, 3), 'TypeError');
check('proxies above', () => {
  const asked = [], a = under([ 1 ], new Proxy({}, { set(t, k, v, r) { asked.push(k, r === a); return Reflect.set(t, k, v, r); } }));
  put(a, 0, 2);
  put(a, 1, 3);
  return [ asked, a.length, Object.keys(a) ];
}, '[["1",true],2,["0","1"]]');
check('proxies above that refuse', () => put(under([ 1 ], new Proxy({}, { set: () => false })), 1, 3), 'TypeError');

// setters of the prototypes of functions and arrays
check('setters', () => {
  const got = [], setter = { configurable: true, set(v) { got.push(v, typeof this); } };
  Object.defineProperty(Function.prototype, 'key', setter);
  Object.defineProperty(Array.prototype, 'key', setter);
  class A {}
  class B extends A {}
  put(unknown(B), 'key', 1);
  put(below([ 1 ]), 'key', 2);
  put(below(Object.create([])), 'key', 3);
  delete Function.prototype.key;
  delete Array.prototype.key;
  return got;
}, '[1,"function",2,"object",3,"object"]');
console.log('fine');
