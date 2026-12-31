'use strict';
// freezing and sealing a proxy does it to the target, key by key through the traps
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const tried = f => { try { return f(); } catch (e) { return e.name; } };
const state = x => [ Object.isFrozen(x), Object.isSealed(x), Object.isExtensible(x) ].map(Number).join('');

const many = () => { const o = {}; for (let i = 0; i < 100; i++) o['k' + i * 7] = i; return o; };
const kinds = { object: () => ({ a: 1, b: 2 }), array: () => [ 1, 2, 3 ], bare: () => Object.assign(Object.create(null), { a: 1 }), instance: () => new (class { a = 1; })(), function: () => Object.assign(() => 1, { a: 1 }), many };
for (const kind in kinds) for (const handler of [ {}, { defineProperty: (t, k, d) => Reflect.defineProperty(t, k, d) } ]) {
  const target = unknown(kinds[kind]()), proxy = new Proxy(target, handler), key = Object.keys(target)[0], value = target[key];
  check(`${kind}, before`, [ state(target), state(proxy) ], '001,001');
  check(`${kind}, sealed`, [ Object.seal(proxy) === proxy, state(target), state(proxy) ], 'true,010,010');
  check(`${kind}, written`, tried(() => { proxy[key] = 9; return target[key]; }), 9);
  target[key] = value;
  check(`${kind}, frozen`, [ Object.freeze(proxy) === proxy, state(target), state(proxy) ], 'true,110,110');
  check(`${kind}, stays`, [ tried(() => { target[key] = 9; }), tried(() => { proxy[key] = 9; }), tried(() => { proxy.other = 9; }), tried(() => delete proxy[key]), target[key] ], `TypeError,TypeError,TypeError,TypeError,${value}`);
}

const nothing = unknown({});
check('nothing in it', [ state(Object.preventExtensions(new Proxy(nothing, {}))), state(nothing) ], '110,110');
const outer = unknown({ a: 1 });
check('proxy of a proxy', [ state(Object.freeze(new Proxy(new Proxy(outer, {}), {}))), state(outer) ], '110,110');

let log = [];
const handler = new Proxy({}, { get(t, trap) { return (...x) => { log.push(trap + (typeof x[1] === 'string' ? ` ${x[1]}` : '') + (trap === 'defineProperty' ? ` ${JSON.stringify(x[2])}` : '')); return Reflect[trap](...x); }; } });
const logged = f => { log = []; f(new Proxy(unknown({ a: 1, get b() { return 2; } }), handler)); return log; };
check('seal asks', logged(Object.seal), 'preventExtensions,ownKeys,defineProperty a {"configurable":false},defineProperty b {"configurable":false}');
check('freeze asks', logged(Object.freeze), 'preventExtensions,ownKeys,getOwnPropertyDescriptor a,defineProperty a {"writable":false,"configurable":false},getOwnPropertyDescriptor b,defineProperty b {"configurable":false}');
check('isFrozen asks', logged(x => { Object.freeze(x); log = []; Object.isFrozen(x); }), 'isExtensible,ownKeys,getOwnPropertyDescriptor a,getOwnPropertyDescriptor b');
check('isSealed asks', logged(Object.isSealed), 'isExtensible');
check('refused', [ { preventExtensions: () => false }, { defineProperty: () => false } ].flatMap(h => [ Object.freeze, Object.seal ].map(f => tried(() => f(new Proxy(unknown({ a: 1 }), h))))), 'TypeError,TypeError,TypeError,TypeError');
console.log('fine');
