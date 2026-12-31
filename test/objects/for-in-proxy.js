// for...in with proxies, a program without any has other code for it
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const walk = o => { let s = ''; for (const k in o) s += k + '=' + o[k] + ' '; return s; };

{
  const log = [];
  const p = new Proxy({ a: 1, b: 2 }, { ownKeys(t) { log.push('keys'); return Reflect.ownKeys(t); }, get(t, k) { log.push('get ' + String(k)); return t[k]; } });
  check(walk(p), 'a=1 b=2 ', 'proxy');
  check(log.filter(x => x !== 'keys').join(), 'get a,get b', 'proxy');
  const some = new Proxy({ a: 1, b: 2, c: 3 }, { getOwnPropertyDescriptor: (t, k) => ({ value: t[k], enumerable: k !== 'b', configurable: true }) });
  check(walk(some), 'a=1 c=3 ', 'not enumerable');
}

{
  // as a prototype
  const target = { up: 3, both: 4 }, o = Object.create(new Proxy(target, {}));
  for (let i = 0; i < 2; i++) check(walk(o), 'up=3 both=4 ', 'proxy as prototype');
  Object.defineProperty(o, 'both', { value: 5, enumerable: true });
  target.later = 6;
  for (let i = 0; i < 2; i++) check(walk(o), 'both=5 up=3 later=6 ', 'proxy as prototype');
  const deep = Object.create(Object.create(o));
  deep.own = 1;
  check(walk(deep), 'own=1 both=5 up=3 later=6 ', 'proxy further up');
}

{
  // a setter it could have applies to all keys from then on, also to those an object got before
  const seen = [], add = (o, k, v) => { o[k] = v; }, addName = (o, v) => { o.name = v; };
  const plain = {};
  add(plain, 'k', 1);
  addName(plain, 2);
  const o = Object.create(new Proxy({}, { set(t, k, v, r) { seen.push(k + v); return Reflect.set(t, k, v, r); } }));
  for (let i = 0; i < 3; i++) {
    add(o, 'k', i);
    add(o, 'k' + i, i);
    addName(o, i);
  }
  check(seen.join(), 'k0,k00,name0,k11,k22', 'set trap');
  check(walk(o), 'k=2 k0=0 name=2 k1=1 k2=2 ', 'set trap');
  add({}, 'other', 1);
  check(walk(plain), 'k=1 name=2 ', 'plain object');
}

{
  // traps for in and hasOwnProperty, own and inherited
  const p = new Proxy({ a: 1 }, { has: (t, k) => k === 'magic' || k in t }), o = Object.create(p), has = (o, k) => k in o;
  o.own = 1;
  for (let i = 0; i < 3; i++) {
    check(has(p, 'magic') && has(o, 'magic') && has(o, 'own') && has(o, 'a'), true, 'has');
    check(has(p, 'none') || has(o, 'none' + i), false, 'has');
    check(Object.hasOwn(p, 'a') && !Object.hasOwn(o, 'a'), true, 'hasOwn');
  }
}

{
  // delete goes to the target
  const target = { a: 1, b: 2, c: 3 }, p = new Proxy(target, {}), log = [];
  check(delete p.c, true, 'delete');
  check(delete p['a'], true, 'delete');
  check(Object.keys(target).join(), 'b', 'delete');
  const q = new Proxy(target, { deleteProperty: (t, k) => { log.push(k); return k !== 'b' && delete t[k]; } });
  check(delete q.zzz, true, 'trap');
  let threw = false;
  try { (() => { 'use strict'; delete q.b; })(); } catch (e) { threw = e instanceof TypeError; }
  check(threw, true, 'trap');
  check(log.join() + target.b, 'zzz,b2', 'trap');
}

{
  // a proxy says which names it has once, then about each when it is its turn
  const log = [], logged = (target, name) => new Proxy(target, new Proxy({}, { get: (_, trap) => (...args) => { log.push(name + ' ' + trap + (typeof args[1] === 'string' ? ' ' + args[1] : '')); return Reflect[trap](...args); } }));
  const visit = o => { log.length = 0; for (const k in o) log.push(k); return log.join(); };
  check(visit(logged({ a: 1, b: 2 }, 'p')), 'p ownKeys,p getPrototypeOf,p getOwnPropertyDescriptor a,a,p getOwnPropertyDescriptor b,b', 'order');
  const up = Object.create({ up: 1, a: 3 }, { a: { value: 1, enumerable: true }, hidden: { value: 2 } });
  check(visit(logged(up, 'p')), 'p ownKeys,p getPrototypeOf,p getOwnPropertyDescriptor a,a,p getOwnPropertyDescriptor hidden,p getOwnPropertyDescriptor up,p getPrototypeOf,up', 'order');
  const o = Object.create(logged({ a: 1, b: 2 }, 'p'));
  o.a = 1;
  o.c = 1;
  check(visit(o), 'p ownKeys,p getPrototypeOf,a,c,p getOwnPropertyDescriptor b,b', 'order');

  const target = { a: 1, b: 2, c: 3, d: 4 }, seen = [];
  for (const k in new Proxy(target, {})) {
    seen.push(k);
    if (k !== 'a') continue;
    delete target.b;
    target.e = 5;
    Object.defineProperty(target, 'c', { enumerable: false });
  }
  check(seen.join(), 'a,d', 'changed while it runs');
}
