// Reflect.get and Reflect.set, with the object itself, another one or none that can take a value
const run = process.argv.length > 0;
const text = v => typeof v === 'string' ? v : JSON.stringify(v) ?? String(v);
function is(name, f, expected) {
  // more than once, for what call sites remember
  for (let i = 0; i < 3; i++) {
    let actual;
    try { actual = text(f()); } catch (e) { actual = e instanceof Error ? e.constructor.name : 'threw ' + String(e); }
    if (actual !== expected) throw new Error(name + ': got ' + actual + ', expected ' + expected);
  }
}
const put = (o, k, v, ...to) => Reflect.set(run ? o : {}, k, v, ...to);
const own = o => Reflect.ownKeys(o).map(k => { const d = Object.getOwnPropertyDescriptor(o, k); return String(k) + '=' + ('value' in d ? d.value : 'accessor') + (d.writable ? 'w' : '') + (d.enumerable ? 'e' : '') + (d.configurable ? 'c' : ''); }).join(' ');
const locked = v => Object.defineProperty({}, 'x', { value: v });

is('plain', () => { const o = { a: 1 }; return [ put(o, 'a', 2), put(o, 'b', 3), put(o, 5, 4), put(o, 1.5, 5), put(o, null, 6), put(o, { toString: () => 'made' }, 7), own(o), Reflect.get(o, 'a'), Reflect.get(o, 5), Reflect.get(o, 'none') === undefined ]; }, '[true,true,true,true,true,true,"5=4wec a=2wec b=3wec 1.5=5wec null=6wec made=7wec",2,4,true]');
is('fixed', () => { const o = locked(1), below = Object.create(o); return [ put(o, 'x', 2), put(below, 'x', 2), own(below), put(Object.freeze({ a: 1 }), 'a', 1), put(Object.freeze({ a: 1 }), 'b', 1), put(Object.preventExtensions({ a: 1 }), 'b', 1), put(Object.seal({ a: 1 }), 'a', 1) ]; }, '[false,false,"",false,false,false,true]');
is('accessors', () => {
  let got; const o = { get only() { return this.n; }, set a(v) { got = [ this === below, v ]; } }, below = Object.create(o, { n: { value: 4 } });
  return [ put(o, 'only', 1), put(below, 'only', 1), put(below, 'a', 2), got, own(below), Reflect.get(below, 'only'), Reflect.get(o, 'only', { n: 5 }), Reflect.get(o, 'only', 7) === undefined, Reflect.get(o, 'a') === undefined ];
}, '[false,false,true,[true,2],"n=4",4,5,true,true]');
is('a setter throws', () => put({ set a(v) { throw new RangeError('no'); } }, 'a', 1), 'RangeError');
is('a getter throws', () => Reflect.get({ get a() { throw 'mine'; } }, 'a', {}), 'threw mine');
is('__proto__', () => {
  const p = { b: 1 }, o = {}, r = {}, none = Object.create(null), named = { ['__proto__']: 7 };
  return [ put(o, '__proto__', p), Object.getPrototypeOf(o) === p, Object.keys(o), put({}, '__proto__', p, r), Object.getPrototypeOf(r) === p, Reflect.get(o, '__proto__') === p, Reflect.get(o, '__proto__', {}) === Object.prototype, put(none, '__proto__', 5), own(none), Reflect.get(named, '__proto__', {}) ];
}, '[true,true,[],true,true,true,true,true,"__proto__=5wec",7]');

// another receiver
is('to another', () => { const a = { x: 1 }, b = {}; return [ put(a, 'x', 5, b), put(a, 'y', 6, b), own(a), own(b) ]; }, '[true,true,"x=1wec","x=5wec y=6wec"]');
is('to one that has it', () => { const b = Object.defineProperty({}, 'x', { value: 1, writable: true }); return [ put({}, 'x', 2, b), own(b), put(b, 'x', 3), own(b) ]; }, '[true,"x=2w",true,"x=3w"]');
is('to one that refuses', () => { let hit = 0; const a = { x: 1 }; return [ put(a, 'x', 5, Object.freeze({})), put(a, 'x', 5, locked(1)), put(a, 'x', 5, Object.defineProperty({}, 'x', { value: 1, configurable: true })), put(a, 'x', 5, { set x(v) { hit++; } }), hit, put(locked(1), 'x', 2, {}) ]; }, '[false,false,false,false,0,false]');
is('to a value', () => [ put({ x: 1 }, 'x', 5, 7), put({}, 'x', 5, 'text'), put({}, 'x', 5, null), put({}, 'x', 5, true) ], '[false,false,false,false]');
is('to an array', () => { const b = [ 1, 2 ]; return [ put({}, '1', 7, b), put({}, 4, 8, b), b.length, 3 in b, put({}, 'name', 'n', b), put({}, 'length', 1, b), own(b) ]; }, '[true,true,5,false,true,true,"0=1wec length=1w name=nwec"]');
is('to a proxy', () => { const seen = [], b = new Proxy({ x: 1 }, { getOwnPropertyDescriptor(t, k) { seen.push('describe ' + k); return Reflect.getOwnPropertyDescriptor(t, k); }, defineProperty(t, k, d) { seen.push('define ' + k + ' ' + JSON.stringify(d)); return Reflect.defineProperty(t, k, d); } }); return [ put({}, 'x', 2, b), put({}, 'y', 3, b), own(b), seen.slice(0, 4) ]; }, '[true,true,"x=2wec y=3wec",["describe x","define x {\\"value\\":2}","describe y","define y {\\"value\\":3,\\"writable\\":true,\\"enumerable\\":true,\\"configurable\\":true}"]]');
is('to a proxy that refuses', () => [ put({}, 'x', 1, new Proxy({}, { defineProperty: () => false })), put({}, 'x', 1, new Proxy({}, { getOwnPropertyDescriptor: () => ({ value: 1, writable: false, configurable: true }) })), put({}, 'x', 1, new Proxy({ x: 1 }, { getOwnPropertyDescriptor: () => ({ get() {}, configurable: true }) })) ], '[false,false,false]');
is('from a proxy', () => { const p = new Proxy({ a: 1 }, {}), below = Object.create(p); return [ put(p, 'a', 2), put(p, 'b', 3), put(below, 'a', 4), put(p, 'c', 5, below), own(p), own(below), Reflect.get(p, 'a'), Reflect.get(below, 'b') ]; }, '[true,true,true,true,"a=2wec b=3wec","a=4wec c=5wec",2,3]');

// arrays
is('elements', () => { const a = [ 1, 2, 3 ]; return [ put(a, '0', 7), put(a, 1, 8), put(a, '4', 9), put(a, '01', 'x'), put(a, '-0', 'y'), put(a, -1, 'z'), own(a), Reflect.get(a, '4'), Reflect.get(a, 1, {}), Reflect.get(a, 3) === undefined ]; }, '[true,true,true,true,true,true,"0=7wec 1=8wec 2=3wec 4=9wec length=5w 01=xwec -0=ywec -1=zwec",9,8,true]');
is('length', () => { const a = [ 1, 2, 3 ]; return [ put(a, 'length', '2'), a.length, put(a, 'length', 0), a.length, Reflect.get([ 1 ], 'length', {}) ]; }, '[true,2,true,0,1]');
is('bad length', () => put([ 1, 2, 3 ], 'length', -1), 'RangeError');
is('bad length of another', () => put({}, 'length', 1.5, [ 1, 2, 3 ]), 'RangeError');
is('fixed length', () => { const a = Object.defineProperty([ 1, 2, 3 ], 'length', { writable: false }); return [ put(a, 'length', 1), put(a, '3', 1), put(a, '0', 7), own(a) ]; }, '[false,false,true,"0=7wec 1=2wec 2=3wec length=3"]');
is('frozen', () => { const a = Object.freeze([ 1, 2 ]); return [ put(a, '0', 2), put(a, 0, 2), put(a, '5', 2), put(a, 'length', 0), put(a, 'x', 0), own(a) ]; }, '[false,false,false,false,false,"0=1e 1=2e length=2"]');
is('sealed', () => { const a = Object.seal([ 1, 2 ]); return [ put(a, '0', 9), put(a, '2', 9), put(a, 'length', 1), own(a) ]; }, '[true,false,false,"0=9we 1=2we length=2w"]');
is('elements with accessors', () => { let s; const a = Object.defineProperty([ 1, 2, 3 ], 1, { get() { return this.length ?? 'none'; }, set(v) { s = v; }, configurable: true }); return [ put(a, '1', 7), s, Reflect.get(a, '1'), Reflect.get(a, 1, {}), a.length ]; }, '[true,7,3,"none",3]');
is('a fixed element', () => { const a = Object.defineProperty([ 1, 2, 3 ], 1, { value: 5, writable: false }); return [ put(a, '1', 7), put(a, 1, 7), put(a, '1', 7, [ 0, 0 ]), put(a, 0, 7), a ]; }, '[false,false,false,true,[7,5,3]]');
is('inherited elements', () => { const below = Object.create([ 1, 2 ]); return [ Reflect.get(below, 1), Reflect.get(below, 'length'), put(below, 1, 5), put(below, 'length', 7), own(below) ]; }, '[2,2,true,true,"1=5wec length=7wec"]');
is('inherited elements for another receiver', () => {
  const seen = (p, k) => { const below = Object.create(run ? p : {}), o = Object.setPrototypeOf({ read(k) { return super[k]; } }, below); return [ Reflect.get(below, k, {}), Reflect.get(o, k, o), o.read(k), new Proxy(below, {})[k], Object.create(new Proxy(below, {}))[k] ].map(v => v === undefined ? 'none' : v).join(' '); };
  return [ seen([ 4, 5 ], 'length'), seen([ 4, 5 ], 1), seen([ 4, 5 ], '2'), seen(Object.freeze([ 4, 5 ]), '0'), seen(Object.assign([ 4 ], { x: 6 }), 'x'), seen(new String('abc'), 'length'), seen(new String('abc'), 1), seen(function (a, b) {}, 'length'), seen(new Proxy([ 7, 8 ], {}), 'length') ];
}, '["2 2 2 2 2","5 5 5 5 5","none none none none none","4 4 4 4 4","6 6 6 6 6","3 3 3 3 3","b b b b b","2 2 2 2 2","2 2 2 2 2"]');

// other things
is('texts', () => { const s = new String('abc'); return [ put(s, '0', 'x'), put(s, 'length', 9), put(s, '5', 'x'), put(s, 'foo', 1), s[5], s.foo, Reflect.get(s, '1'), Reflect.get(s, 1, {}), Reflect.get(s, 'length', {}) ]; }, '[false,false,true,true,"x",1,"b","b",3]');
is('functions', () => { const f = function (a, b) {}; return [ put(f, 'name', 'x'), put(f, 'length', 9), put(f, 'foo', 1), f.foo, put(f, 'prototype', 5), f.prototype, Reflect.get(f, 'length', {}), Reflect.get(f, 'foo', {}) ]; }, '[false,false,true,1,true,5,2,1]');
is('classes', () => { class A { static x = 1; static #y = 2; static set z(v) { A.#y = v; } static get z() { return A.#y; } } return [ put(A, 'prototype', 5), put(A, 'x', 5), A.x, put(A, 'z', 6), Reflect.get(A, 'z') ]; }, '[false,true,5,true,6]');
is('expressions', () => { const r = /a/g; return [ put(r, 'lastIndex', 3), r.lastIndex, put(r, 'source', 3), put(r, 'foo', 3), r.foo, Reflect.get(r, 'lastIndex', {}), Reflect.get(r, 'source') ]; }, '[true,3,false,true,3,3,"a"]');
is('bytes', () => { const r = new Uint8Array(3); return [ put(r, '1', 3), put(r, 1, 4), r[1], put(r, 'foo', 3), r.foo, Reflect.get(r, '1', {}), Reflect.get(r, 1), Reflect.get(r, 7) === undefined ]; }, '[true,true,4,true,3,4,4,true]');
is('maps and dates', () => { const m = new Map([ [ 1, 2 ] ]), d = new Date(5); return [ put(m, 'size', 3), put(m, 'foo', 3), m.foo, Reflect.get(m, 'size'), Reflect.get(m, 'foo', {}), put(d, 'foo', 4), Reflect.get(d, 'foo', {}) ]; }, '[false,true,3,1,3,true,4]');
is('symbols', () => { const s = Symbol('q'), o = {}; return [ put(o, s, 3), o[s], Reflect.get(o, s, {}), Reflect.get(o, Symbol.iterator) === undefined, Reflect.get([], Symbol.iterator) === [][Symbol.iterator] ]; }, '[true,3,3,true,true]');
is('dictionaries', () => { const o = {}; for (let i = 0; i < 90; i++) put(o, 'k' + i, i); delete o.k4; return [ put(o, 'k5', 'new'), put(o, 'k4', 'again'), Reflect.get(o, 'k5'), Reflect.get(o, 'k89', {}), Reflect.get(o, 'k90') === undefined, Object.keys(o).length, Object.keys(o).at(-1) ]; }, '[true,true,"new",89,true,90,"k4"]');
is('super with nothing above', () => {
  const tries = o => [ () => o.read(), () => o.only(), () => o.by('x') ].map(f => { try { return f(); } catch (e) { return e.constructor.name; } });
  const below = p => Object.setPrototypeOf({ read() { return super.x; }, only() { super.x; return 'read'; }, by(k) { super[k]; return 'read'; } }, p);
  class A extends null { read() { return super.x; } only() { super.x; return 'read'; } by(k) { super[k]; return 'read'; } }
  return [ ...tries(below(null)), ...tries(A.prototype), ...tries(below({ x: 1 })) ];
}, '["TypeError","TypeError","TypeError","TypeError","TypeError","TypeError",1,"read","read"]');
is('no objects', () => [ () => Reflect.get(1, 'a'), () => Reflect.set('a', 'b', 1), () => Reflect.get(null, 'a'), () => Reflect.has(undefined, 'a') ].map(f => { try { return f(); } catch (e) { return e.constructor.name; } }), '["TypeError","TypeError","TypeError","TypeError"]');
