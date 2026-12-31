// the traps of handlers that change, inherit, are made for one use or are no plain objects
const text = v => typeof v === 'string' ? v : JSON.stringify(v) ?? String(v);
function is(name, f, expected) {
  let actual;
  try { actual = text(f()); } catch (e) { actual = e instanceof Error ? e.constructor.name : 'threw ' + String(e); }
  if (actual !== expected) throw new Error(name + ': got ' + actual + ', expected ' + expected);
}
const get = p => p.a, set = (p, v) => { p.a = v; return true; }, has = p => 'a' in p, key = (p, k) => p[k];
// asks at the same places again and again
const asked = p => {
  const first = `${get(p)} ${has(p)} ${key(p, 'a')}`;
  for (let i = 0; i < 3; i++) {
    const next = `${get(p)} ${has(p)} ${key(p, 'a')}`;
    if (next !== first) return first + ', then ' + next;
  }
  return first;
};

{
  const h = { get: () => 1, has: () => true, set: () => true }, p = new Proxy({ a: 0 }, h);
  is('own traps', () => asked(p), '1 true 1');
  h.get = () => 2;
  is('overwritten', () => asked(p), '2 true 2');
  h.get = undefined; h.has = null;
  is('undefined and null', () => asked(p), '0 true 0');
  h.get = 5;
  is('not callable', () => get(p), 'TypeError');
  is('not callable, by key', () => key(p, 'a'), 'TypeError');
  h.get = (t, k, r) => [ t.a, k, r === p ];
  is('what a trap gets', () => [ get(p), key(p, 'b') ], '[[0,"a",true],[0,"b",true]]');
  delete h.get;
  is('deleted', () => asked(p), '0 true 0');
  Object.defineProperty(h, 'get', { get() { return () => this === h ? 'accessor' : 'other'; }, configurable: true });
  is('accessor', () => asked(p), 'accessor true accessor');
  Object.defineProperty(h, 'get', { value: () => 'value', configurable: true });
  is('value again', () => asked(p), 'value true value');
  delete h.has;
  is('has deleted', () => has(p), 'true');
  h.has = () => false;
  is('has added', () => has(p), 'false');
}
{
  const base = { get: () => 'base' }, h = Object.create(base), p = new Proxy({ a: 0 }, h);
  is('inherited', () => asked(p), 'base true base');
  base.get = () => 'changed';
  is('inherited, overwritten', () => asked(p), 'changed true changed');
  h.get = () => 'own';
  is('own before inherited', () => asked(p), 'own true own');
  delete h.get;
  is('own deleted', () => asked(p), 'changed true changed');
  delete base.get;
  is('inherited deleted', () => asked(p), '0 true 0');
  base.get = () => 'added';
  is('inherited added', () => asked(p), 'added true added');
  Object.setPrototypeOf(h, { get: () => 'other' });
  is('other prototype', () => asked(p), 'other true other');
  Object.setPrototypeOf(h, null);
  is('no prototype', () => asked(p), '0 true 0');
}
{
  class A { get() { return 'A'; } }
  class B extends A { constructor(x) { super(); this.x = x; } }
  const all = [ 1, 2, 3 ].map(x => new Proxy({ a: 0 }, new B(x)));
  is('class', () => all.map(asked).join(), 'A true A,A true A,A true A');
  B.prototype.get = function () { return 'B' + this.x; };
  is('added in between', () => all.map(asked).join(), 'B1 true B1,B2 true B2,B3 true B3');
  Object.prototype.has = () => false;
  is('on Object.prototype', () => all.map(asked).join(), 'B1 false B1,B2 false B2,B3 false B3');
  is('on Object.prototype, plain handler', () => asked(new Proxy({ a: 0 }, {})), '0 false 0');
  delete Object.prototype.has;
  is('gone from Object.prototype', () => all.map(asked).join(), 'B1 true B1,B2 true B2,B3 true B3');
}
{
  let s = 0;
  for (let i = 0; i < 300; i++) s += get(new Proxy({}, { get: () => i }));
  is('handlers of one shape', () => s, '44850');
  s = 0;
  for (let i = 0; i < 300; i++) s += get(new Proxy({}, { ['k' + i]: 1, get: () => i }));
  is('handlers of many shapes', () => s, '44850');
  s = 0;
  for (let i = 0; i < 40; i++) {
    const h = {};
    for (let k = 0; k < i * 8; k++) h['z' + k] = k;
    h.get = () => i;
    for (let n = 0; n < 3; n++) s += get(new Proxy({}, h));
  }
  is('large handlers', () => s, '2340');
  s = 0;
  for (let i = 0; i < 20000; i++) s += get(new Proxy({}, i & 1 ? { get: () => 1, n: i } : Object.create({ get: () => 2 })));
  is('handlers that are collected', () => s, '30000');
}
{
  const t = Object.defineProperty({}, 'a', { value: 1 });
  const p = new Proxy(t, { get: (t, k) => k === 'a' ? 2 : 3, set: () => true, has: () => false });
  is('get of a fixed one', () => get(p), 'TypeError');
  is('get of a fixed one, by key', () => key(p, 'a'), 'TypeError');
  is('get of another', () => p.b, '3');
  is('set of a fixed one', () => set(p, 2), 'TypeError');
  is('set of a fixed one, same value', () => set(p, 1), 'true');
  is('has of a fixed one', () => has(p), 'TypeError');
  is('has of none', () => 'b' in p, 'false');
  const frozen = new Proxy(Object.freeze([ 1, 2 ]), { get: (t, k) => k === '0' ? 1 : 7, set: () => true });
  is('frozen list', () => [ frozen[0], set(frozen, 1) ], '[1,true]');
  is('frozen list, other element', () => frozen[1], 'TypeError');
  is('frozen list, length', () => frozen.length, 'TypeError');
  is('frozen list, set', () => { frozen[0] = 1; return 'same'; }, 'same');
  is('frozen list, set other', () => { frozen[0] = 2; }, 'TypeError');
  const open = new Proxy([ 1, 2 ], { get: (t, k) => k, has: () => false });
  is('list', () => [ open[0], open.length, 0 in open, 5 in open ], '["0","length",false,false]');
  is('length of a list', () => 'length' in open, 'TypeError');
  is('frozen by its trap', () => new Proxy({ a: 1 }, { get(t) { Object.freeze(t); return 2; } }).a, 'TypeError');
}
{
  const { proxy, revoke } = Proxy.revocable({ a: 1 }, { get: () => 7, has: () => true, set: () => true });
  is('before it is revoked', () => [ asked(proxy), set(proxy, 2) ], '["7 true 7",true]');
  revoke();
  is('revoked, get', () => get(proxy), 'TypeError');
  is('revoked, by key', () => key(proxy, 'a'), 'TypeError');
  is('revoked, has', () => has(proxy), 'TypeError');
  is('revoked, set', () => set(proxy, 1), 'TypeError');
  const r = Proxy.revocable({ a: 1 }, { get() { r.revoke(); return 8; } });
  is('revoked by its trap', () => get(r.proxy), '8');
  is('and from then on', () => get(r.proxy), 'TypeError');
}
{
  const target = { a: 'target' }, on = handler => asked(new Proxy(target, handler));
  is('a proxy as handler', () => on(new Proxy({ get: () => 'proxy' }, {})), 'proxy true proxy');
  is('a function as handler', () => on(Object.assign(() => {}, { get: () => 'function' })), 'function true function');
  is('an array as handler', () => on(Object.assign([], { get: () => 'array' })), 'array true array');
  is('a proxy as trap', () => on({ get: new Proxy(() => 0, { apply: (t, self, args) => args.length }) }), '3 true 3');
  is('a bound function as trap', () => on({ get: function (...args) { return this.x + args.length; }.bind({ x: 'bound' }) }), 'bound3 true bound3');
  is('natives as traps', () => on({ get: Reflect.get, has: Reflect.has, set: Reflect.set }), 'target true target');
}
