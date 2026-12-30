// what the traps of a proxy may answer, given what its target is like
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
const s1 = Symbol('s'), s2 = Symbol('t');
const fixed = (v, more) => run ? Object.defineProperty({ z: 1 }, 'x', { value: v, ...more }) : {};
const closed = o => Object.preventExtensions(o);
const names = list => list.map(String).join(' ');

const get = (target, k, answer) => new Proxy(target, { get: () => answer })[k];
is('get: anything', () => [ get({ a: 1 }, 'a', 2), get({}, 'a', 3), get(fixed(1), 'z', 4), get(Object.seal({ a: 1 }), 'a', 5) ], '[2,3,4,5]');
is('get: fixed', () => [ get(fixed(1), 'x', 1), get(fixed('ab'), 'x', [ 'a', 'b' ].join('')), get(Object.freeze({ a: 1 }), 'b', 2) ], '[1,"ab",2]');
is('get: fixed, other value', () => get(fixed(1), 'x', 2), 'TypeError');
is('get: frozen, other value', () => get(Object.freeze({ a: 1 }), 'a', '1'), 'TypeError');
is('get: fixed NaN', () => String(get(fixed(NaN), 'x', NaN)), 'NaN');
is('get: fixed 0', () => get(fixed(0), 'x', -0), 'TypeError');
is('get: writable', () => get(fixed(1, { writable: true }), 'x', 2), '2');
is('get: no getter', () => get(Object.defineProperty({}, 'x', { set(v) {} }), 'x', 1), 'TypeError');
is('get: no getter, undefined', () => get(Object.defineProperty({}, 'x', { set(v) {} }), 'x', undefined), 'undefined');
is('get: a getter', () => get(Object.defineProperty({}, 'x', { get: () => 1 }), 'x', 2), '2');
is('get: symbol', () => get(Object.freeze({ [s1]: 1 }), s1, 2), 'TypeError');
is('get: element', () => [ get([ 1 ], 0, 9), get([ 1 ], '0', 9), get(Object.seal([ 1 ]), 0, 9), get(Object.freeze([ 1 ]), 1, 9) ], '[9,9,9,9]');
is('get: frozen element', () => get(Object.freeze([ 1 ]), 0, 9), 'TypeError');
is('get: frozen element by text', () => get(Object.freeze([ 1 ]), '0', 9), 'TypeError');
is('get: length', () => get([ 1, 2 ], 'length', 9), '9');
is('get: fixed length', () => get(Object.defineProperty([ 1, 2 ], 'length', { writable: false }), 'length', 9), 'TypeError');
is('get: prototype of a class', () => get(class A {}, 'prototype', 9), 'TypeError');
is('get: prototype of a function', () => [ get(function () {}, 'prototype', 9), get(function f() {}, 'name', 9) ], '[9,9]');
is('get: letters', () => get(new String('ab'), 1, 'b') + get(new String('ab'), 2, 'x'), 'bx');
is('get: other letters', () => get(new String('ab'), 1, 'x'), 'TypeError');

const set = (target, k, v) => Reflect.set(new Proxy(target, { set: () => true }), k, v);
is('set: anything', () => [ set({ a: 1 }, 'a', 2), set({}, 'a', 3), set(fixed(1), 'x', 1), set(Object.freeze({}), 'a', 1), set(fixed(1, { writable: true }), 'x', 2) ], '[true,true,true,true,true]');
is('set: fixed', () => set(fixed(1), 'x', 2), 'TypeError');
is('set: no setter', () => set(Object.defineProperty({}, 'x', { get: () => 1 }), 'x', 1), 'TypeError');
is('set: a setter', () => set(Object.defineProperty({}, 'x', { set(v) {} }), 'x', 1), 'true');
is('set: frozen element', () => [ set(Object.freeze([ 1 ]), 0, 1), set(Object.freeze([ 1 ]), 5, 1), set([ 1 ], 'length', 7) ], '[true,true,true]');
is('set: other element', () => set(Object.freeze([ 1 ]), '0', 2), 'TypeError');
is('set: fixed length', () => set(Object.freeze([ 1 ]), 'length', 0), 'TypeError');

const has = (target, k, answer = false) => k in new Proxy(target, { has: () => answer });
is('has: hidden', () => [ has({ a: 1 }, 'a'), has({}, 'a'), has({}, 'a', 1), has([ 1 ], 0), has([ 1 ], 1), has({ [s1]: 1 }, s1), has(closed({ a: 1 }), 'b'), has(function f() {}, 'name') ], '[false,false,true,false,false,false,false,false]');
is('has: fixed', () => has(fixed(1), 'x'), 'TypeError');
is('has: closed', () => has(closed({ a: 1 }), 'a'), 'TypeError');
is('has: length', () => has([ 1 ], 'length'), 'TypeError');
is('has: frozen element', () => has(Object.freeze([ 1 ]), 0), 'TypeError');
is('has: prototype', () => has(function f() {}, 'prototype'), 'TypeError');
is('has: inherited', () => { const o = Object.create(new Proxy({}, { has: (t, k) => k === 'a' })); return [ 'a' in o, 'b' in o ]; }, '[true,false]');

const del = (target, k, answer = true) => Reflect.deleteProperty(new Proxy(target, { deleteProperty: () => answer }), k);
is('delete: anything', () => [ del({}, 'a'), del({ a: 1 }, 'a'), del({ a: 1 }, 'a', 0), del(fixed(1), 'x', ''), del([ 1 ], 0), del(closed({}), 'a') ], '[true,true,false,false,true,true]');
is('delete: fixed', () => del(fixed(1), 'x'), 'TypeError');
is('delete: closed', () => del(closed({ a: 1 }), 'a'), 'TypeError');
is('delete: length', () => del([ 1 ], 'length'), 'TypeError');
is('delete: without a trap', () => { const a = [ 1, 2, 3 ], p = new Proxy(a, {}); return [ delete p[1], 1 in a, a.length, Reflect.deleteProperty(new Proxy(fixed(1), {}), 'x') ]; }, '[true,false,3,false]');

const own = (target, list) => names(Reflect.ownKeys(new Proxy(target, { ownKeys: () => list })));
is('keys: anything', () => [ own({ a: 1, b: 2 }, [ 'a' ]), own({ a: 1 }, [ 'a', 'b', s1 ]), own({}, { length: 2, 0: 'x', 1: 'y', 2: 'z' }), own([ 1, 2 ], [ 'length', '0' ]), own(() => 1, []) ], '["a","a b Symbol(s)","x y","length 0",""]');
is('keys: twice', () => own({ a: 1 }, [ 'a', 'a' ]), 'TypeError');
is('keys: twice, built', () => own({ ab: 1 }, [ 'ab', [ 'a', 'b' ].join('') ]), 'TypeError');
is('keys: a symbol twice', () => own({}, [ s1, s2, s1 ]), 'TypeError');
is('keys: many', () => own({}, Array.from({ length: 20 }, (_, i) => 'k' + i)), 'k0 k1 k2 k3 k4 k5 k6 k7 k8 k9 k10 k11 k12 k13 k14 k15 k16 k17 k18 k19');
is('keys: twice in many', () => own({}, [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 3 ].map(String)), 'TypeError');
is('keys: of a large object', () => { const o = {}; for (let i = 0; i < 100; i++) o['key' + i] = i; return own(o, Reflect.ownKeys(o).reverse()).length; }, '589');
is('keys: of a large closed object', () => { const o = {}; for (let i = 0; i < 100; i++) o['key' + i] = i; return own(closed(o), Reflect.ownKeys(o).slice(1)); }, 'TypeError');
is('keys: a number', () => own({}, [ 'a', 1 ]), 'TypeError');
is('keys: undefined', () => own({}, [ undefined ]), 'TypeError');
is('keys: no list', () => own({}, undefined), 'TypeError');
is('keys: a text', () => own({}, 'ab'), 'TypeError');
is('keys: without length', () => own([ 1, 2 ], [ '0', '1' ]), 'TypeError');
is('keys: fixed', () => [ own(fixed(1), [ 'x' ]), own(function f() {}, [ 'prototype' ]) ], '["x","prototype"]');
is('keys: fixed missing', () => own(fixed(1), [ 'z' ]), 'TypeError');
is('keys: closed', () => [ own(closed({ a: 1, b: 2 }), [ 'b', 'a' ]), own(closed({}), []), own(Object.freeze({ a: 1 }), [ 'a' ]) ], '["b a","","a"]');
is('keys: closed, fewer', () => own(closed({ a: 1, b: 2 }), [ 'b' ]), 'TypeError');
is('keys: closed, more', () => own(closed({ a: 1, b: 2 }), [ 'b', 'a', 'c' ]), 'TypeError');
is('keys: closed, others', () => own(Object.freeze({ a: 1, b: 2 }), [ 'a', 'c' ]), 'TypeError');
is('keys: empty, more', () => own(closed({}), [ 'a' ]), 'TypeError');
is('keys: a list of its own', () => { const kept = [ 'a' ], p = new Proxy({ a: 1 }, { ownKeys: () => kept }); return [ Reflect.ownKeys(p) === kept, Object.keys(p) === kept ]; }, '[false,false]');
is('keys: listed', () => { const p = new Proxy({ a: 1 }, { ownKeys: () => [ 'b', 'a' ], getOwnPropertyDescriptor: (t, k) => ({ value: k, enumerable: true, configurable: true }) }); return [ Object.keys(p), { ...p }, Object.entries(p) ]; }, '[["b","a"],{"a":1},[["b",null],["a",1]]]');

const desc = (target, k, d) => Object.getOwnPropertyDescriptor(new Proxy(target, { getOwnPropertyDescriptor: () => d }), k) ?? 'none';
const all = { value: 2, configurable: true, enumerable: true, writable: true };
is('describe: new', () => desc({}, 'a', { value: 1, configurable: true }), '{"value":1,"writable":false,"enumerable":false,"configurable":true}');
is('describe: new, fixed', () => desc({}, 'a', { value: 1 }), 'TypeError');
is('describe: new, closed', () => desc(closed({}), 'a', { value: 1, configurable: true }), 'TypeError');
is('describe: other value', () => desc({ a: 1 }, 'a', all), '{"value":2,"writable":true,"enumerable":true,"configurable":true}');
is('describe: truthy', () => desc({ a: 1 }, 'a', { value: 2, configurable: 1, enumerable: 'x', writable: 0 }), '{"value":2,"writable":false,"enumerable":true,"configurable":true}');
is('describe: said fixed', () => desc({ a: 1 }, 'a', { value: 1, configurable: false }), 'TypeError');
is('describe: said none', () => desc({ a: 1 }, 'a', undefined), 'none');
is('describe: said none, fixed', () => desc(fixed(1), 'x', undefined), 'TypeError');
is('describe: said none, closed', () => desc(closed({ a: 1 }), 'a', undefined), 'TypeError');
is('describe: null', () => desc({}, 'a', null), 'TypeError');
is('describe: fixed', () => [ desc(fixed(1), 'x', { value: 1 }), desc(fixed(null), 'x', { value: null }) ], '[{"value":1,"writable":false,"enumerable":false,"configurable":false},{"value":null,"writable":false,"enumerable":false,"configurable":false}]');
is('describe: fixed, other value', () => desc(fixed(1), 'x', { value: 2 }), 'TypeError');
is('describe: fixed NaN', () => Object.is(desc(fixed(NaN), 'x', { value: NaN }).value, NaN), 'true');
is('describe: fixed 0', () => desc(fixed(0), 'x', { value: -0 }), 'TypeError');
is('describe: fixed, configurable', () => desc(fixed(1), 'x', { value: 1, configurable: true }), 'TypeError');
is('describe: fixed, writable', () => desc(fixed(1), 'x', { value: 1, writable: true }), 'TypeError');
is('describe: fixed, enumerable', () => desc(fixed(1), 'x', { value: 1, enumerable: true }), 'TypeError');
is('describe: fixed, accessor', () => desc(fixed(1), 'x', { get() {} }), 'TypeError');
is('describe: writable, said not', () => desc(fixed(1, { writable: true }), 'x', { value: 1 }), 'TypeError');
is('describe: writable', () => desc(fixed(1, { writable: true }), 'x', { value: 5, writable: true }), '{"value":5,"writable":true,"enumerable":false,"configurable":false}');
is('describe: both kinds', () => desc({}, 'a', { get() {}, value: 1, configurable: true }), 'TypeError');
is('describe: both kinds, writable', () => desc({}, 'a', { set(v) {}, writable: false, configurable: true }), 'TypeError');
is('describe: bad getter', () => desc({}, 'a', { get: 1, configurable: true }), 'TypeError');
is('describe: bad setter', () => desc({}, 'a', { set: {}, configurable: true }), 'TypeError');
is('describe: no getter', () => Object.keys(desc({}, 'a', { get: undefined, configurable: true })), '["get","set","enumerable","configurable"]');
is('describe: nothing said', () => { const d = desc({}, 'a', { configurable: true }); return [ Object.keys(d), d.value === undefined, d.writable ]; }, '[["value","writable","enumerable","configurable"],true,false]');
is('describe: inherited fields', () => desc({}, 'a', Object.create({ configurable: true, value: 3 })), '{"value":3,"writable":false,"enumerable":false,"configurable":true}');
is('describe: throwing', () => desc({}, 'a', { get value() { throw 'mine'; }, configurable: true }), 'threw mine');
is('describe: order', () => { const log = []; desc({}, 'a', new Proxy({ value: 1, configurable: true }, { has(t, k) { log.push('has ' + k); return k in t; }, get(t, k) { log.push('get ' + k); return t[k]; } })); return log; }, '["has enumerable","has configurable","get configurable","has value","get value","has writable","has get","has set"]');
is('describe: fixed getter', () => { const g = () => 1; return desc(Object.defineProperty({}, 'x', { get: g }), 'x', { get: g }).get === g; }, 'true');
is('describe: another getter', () => desc(Object.defineProperty({}, 'x', { get: () => 1 }), 'x', { get: () => 1 }), 'TypeError');
is('describe: elements', () => [ desc([ 5 ], '0', all), desc([ 5 ], 'length', { value: 1, writable: true }) ], '[{"value":2,"writable":true,"enumerable":true,"configurable":true},{"value":1,"writable":true,"enumerable":false,"configurable":false}]');
is('describe: fixed length', () => desc([ 5 ], 'length', { value: 1 }), 'TypeError');
is('describe: hasOwn', () => { const p = new Proxy({ a: 1, b: 2 }, { getOwnPropertyDescriptor: (t, k) => k === 'q' ? { value: 1, configurable: true } : undefined }); return [ Object.hasOwn(p, 'q'), Object.hasOwn(p, 'a'), Object.keys(p) ]; }, '[true,false,[]]');

const define = (target, k, d, answer = true) => Reflect.defineProperty(new Proxy(target, { defineProperty: () => answer }), k, d);
is('define: anything', () => [ define({}, 'a', { value: 1, configurable: true }), define({ a: 1 }, 'a', { value: 2 }), define({}, 'a', { value: 1 }, 0), define(fixed(1), 'x', { value: 1 }) ], '[true,true,false,true]');
is('define: closed', () => define(closed({}), 'a', { value: 1, configurable: true }), 'TypeError');
is('define: said fixed', () => define({ a: 1 }, 'a', { value: 1, configurable: false }), 'TypeError');
is('define: new, fixed', () => define({}, 'a', { value: 1, configurable: false }), 'TypeError');

const proto = {}, of = (target, p) => Object.getPrototypeOf(new Proxy(target, { getPrototypeOf: () => p }));
is('prototype', () => [ of({}, proto) === proto, of({}, null) === null, of(closed(Object.create(proto)), proto) === proto ], '[true,true,true]');
is('prototype: closed', () => of(closed({}), proto), 'TypeError');
is('prototype: a number', () => of({}, 1), 'TypeError');
is('extensible', () => [ Object.isExtensible(new Proxy({}, { isExtensible: () => 1 })), Reflect.preventExtensions(new Proxy(closed({}), { preventExtensions: () => true })), Reflect.preventExtensions(new Proxy({}, { preventExtensions: () => false })) ], '[true,true,false]');
is('extensible: lies', () => Object.isExtensible(new Proxy({}, { isExtensible: () => false })), 'TypeError');
is('extensible: not prevented', () => Reflect.preventExtensions(new Proxy({}, { preventExtensions: () => true })), 'TypeError');
