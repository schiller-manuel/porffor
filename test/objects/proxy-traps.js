// which traps an operation on a proxy runs, in which order and with what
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
const sym = Symbol('s');
const keys = list => list.map(String).join(' ');
// a handler that logs each trap and answers like the target
const traced = (target, log, over = {}) => new Proxy(target, new Proxy(over, {
  get: (o, trap) => (...args) => {
    log.push(trap + (args.length > 1 && typeof args[1] !== 'object' ? ' ' + String(args[1]) : ''));
    return trap in o ? o[trap](...args) : Reflect[trap](...args);
  }
}));
const ask = Object.prototype.propertyIsEnumerable;
const traps = f => {
  const log = [], target = run ? Object.defineProperty({ a: 1, b: 2, [sym]: 3 }, 'h', { value: 4, configurable: true }) : {};
  return text(f(traced(target, log))) + ' < ' + log.join(', ');
};

is('keys', () => traps(p => Object.keys(p)), '["a","b"] < ownKeys, getOwnPropertyDescriptor a, getOwnPropertyDescriptor b, getOwnPropertyDescriptor h');
is('values', () => traps(p => Object.values(p)), '[1,2] < ownKeys, getOwnPropertyDescriptor a, get a, getOwnPropertyDescriptor b, get b, getOwnPropertyDescriptor h');
is('entries', () => traps(p => Object.entries(p)), '[["a",1],["b",2]] < ownKeys, getOwnPropertyDescriptor a, get a, getOwnPropertyDescriptor b, get b, getOwnPropertyDescriptor h');
is('names', () => traps(p => Object.getOwnPropertyNames(p)), '["a","b","h"] < ownKeys');
is('symbols', () => traps(p => keys(Object.getOwnPropertySymbols(p))), 'Symbol(s) < ownKeys');
is('ownKeys', () => traps(p => keys(Reflect.ownKeys(p))), 'a b h Symbol(s) < ownKeys');
is('spread', () => traps(p => ({ ...p })), '{"a":1,"b":2} < ownKeys, getOwnPropertyDescriptor a, get a, getOwnPropertyDescriptor b, get b, getOwnPropertyDescriptor h, getOwnPropertyDescriptor Symbol(s), get Symbol(s)');
is('assign', () => traps(p => Object.assign({}, p)), '{"a":1,"b":2} < ownKeys, getOwnPropertyDescriptor a, get a, getOwnPropertyDescriptor b, get b, getOwnPropertyDescriptor h, getOwnPropertyDescriptor Symbol(s), get Symbol(s)');
is('rest', () => traps(p => { const { a, ...rest } = p; return rest; }), '{"b":2} < get a, ownKeys, getOwnPropertyDescriptor b, get b, getOwnPropertyDescriptor h, getOwnPropertyDescriptor Symbol(s), get Symbol(s)');
is('in', () => traps(p => [ 'a' in p, 'q' in p, sym in p, 5 in p ]), '[true,false,true,false] < has a, has q, has Symbol(s), has 5');
is('hasOwn', () => traps(p => [ Object.hasOwn(p, 'a'), Object.hasOwn(p, 'q'), p.hasOwnProperty('h') ]), '[true,false,true] < getOwnPropertyDescriptor a, getOwnPropertyDescriptor q, get hasOwnProperty, getOwnPropertyDescriptor h');
is('enumerable', () => traps(p => [ ask.call(p, 'a'), ask.call(p, 'h'), ask.call(p, 'q') ]), '[true,false,false] < getOwnPropertyDescriptor a, getOwnPropertyDescriptor h, getOwnPropertyDescriptor q');
is('describe', () => traps(p => [ Object.getOwnPropertyDescriptor(p, 'a'), Object.getOwnPropertyDescriptor(p, 'h'), Object.getOwnPropertyDescriptor(p, 'q') === undefined ]), '[{"value":1,"writable":true,"enumerable":true,"configurable":true},{"value":4,"writable":false,"enumerable":false,"configurable":true},true] < getOwnPropertyDescriptor a, getOwnPropertyDescriptor h, getOwnPropertyDescriptor q');
is('describe all', () => traps(p => Object.getOwnPropertyDescriptors(p)), '{"a":{"value":1,"writable":true,"enumerable":true,"configurable":true},"b":{"value":2,"writable":true,"enumerable":true,"configurable":true},"h":{"value":4,"writable":false,"enumerable":false,"configurable":true}} < ownKeys, getOwnPropertyDescriptor a, getOwnPropertyDescriptor b, getOwnPropertyDescriptor h, getOwnPropertyDescriptor Symbol(s)');
is('delete', () => traps(p => [ delete p.a, Reflect.deleteProperty(p, 'q'), delete p[sym], Object.keys(p) ]), '[true,true,true,["b"]] < deleteProperty a, deleteProperty q, deleteProperty Symbol(s), ownKeys, getOwnPropertyDescriptor b, getOwnPropertyDescriptor h');
is('define', () => traps(p => [ Reflect.defineProperty(p, 'n', { value: 1 }), Object.defineProperty(p, 'a', { value: 7 }) === p, p.a ]), '[true,true,7] < defineProperty n, defineProperty a, get a');
is('prevent', () => traps(p => { Object.preventExtensions(p); return [ Object.isExtensible(p), Reflect.set(p, 'new', 1) ]; }), '[false,false] < preventExtensions, isExtensible, set new, getOwnPropertyDescriptor new, defineProperty new');
is('prototype', () => traps(p => [ Object.getPrototypeOf(p) === Object.prototype, Reflect.setPrototypeOf(p, null), p instanceof Object ]), '[true,true,false] < getPrototypeOf, setPrototypeOf, getPrototypeOf');
is('get and set', () => traps(p => { p.a = 5; p.q = 6; p[sym] = 7; p[8] = 9; return [ p.a, p.q, p[sym], p[8], p.none ]; }), '[5,6,7,9,null] < set a, getOwnPropertyDescriptor a, defineProperty a, set q, getOwnPropertyDescriptor q, defineProperty q, set Symbol(s), getOwnPropertyDescriptor Symbol(s), defineProperty Symbol(s), set 8, getOwnPropertyDescriptor 8, defineProperty 8, get a, get q, get Symbol(s), get 8, get none');
is('add to', () => traps(p => { p.a += 5; p.b++; p.none ??= 1; return [ p.a, p.b, p.none ]; }), '[6,3,1] < get a, set a, getOwnPropertyDescriptor a, defineProperty a, get b, set b, getOwnPropertyDescriptor b, defineProperty b, get none, set none, getOwnPropertyDescriptor none, defineProperty none, get a, get b, get none');

const through = (f, two) => {
  const log = [], inner = traced(run ? { a: 1, b: 2 } : {}, log);
  return text(f(two ? traced(inner, log) : new Proxy(inner, {}))) + ' < ' + log.join(', ');
};
is('keys, through one without traps', () => through(p => Object.keys(p), false), '["a","b"] < ownKeys, getOwnPropertyDescriptor a, getOwnPropertyDescriptor b');
is('get, through one without traps', () => through(p => p.a, false), '1 < get a');
is('set, through one without traps', () => through(p => { p.b = 1; return p.b; }, false), '1 < set b, getOwnPropertyDescriptor b, defineProperty b, get b');
is('in, through one without traps', () => through(p => 'a' in p, false), 'true < has a');
is('spread, through one without traps', () => through(p => ({ ...p }), false), '{"a":1,"b":2} < ownKeys, getOwnPropertyDescriptor a, get a, getOwnPropertyDescriptor b, get b');
is('delete, through one without traps', () => through(p => delete p.a, false), 'true < deleteProperty a');
is('define, through one without traps', () => through(p => Reflect.defineProperty(p, 'a', { value: 3, configurable: true }), false), 'true < defineProperty a');
is('describe, through one without traps', () => through(p => Object.getOwnPropertyDescriptor(p, 'a'), false), '{"value":1,"writable":true,"enumerable":true,"configurable":true} < getOwnPropertyDescriptor a');
is('keys, through two', () => through(p => Object.keys(p), true), '["a","b"] < ownKeys, ownKeys, isExtensible, ownKeys, getOwnPropertyDescriptor a, getOwnPropertyDescriptor b, getOwnPropertyDescriptor a, getOwnPropertyDescriptor a, getOwnPropertyDescriptor a, isExtensible, getOwnPropertyDescriptor b, getOwnPropertyDescriptor b, getOwnPropertyDescriptor b, isExtensible');
is('get, through two', () => through(p => p.a, true), '1 < get a, get a, getOwnPropertyDescriptor a');
is('set, through two', () => through(p => { p.b = 1; return p.b; }, true), '1 < set b, set b, getOwnPropertyDescriptor b, getOwnPropertyDescriptor b, getOwnPropertyDescriptor b, isExtensible, defineProperty b, defineProperty b, getOwnPropertyDescriptor b, isExtensible, getOwnPropertyDescriptor b, get b, get b, getOwnPropertyDescriptor b');
is('in, through two', () => through(p => 'a' in p, true), 'true < has a, has a');
is('spread, through two', () => through(p => ({ ...p }), true), '{"a":1,"b":2} < ownKeys, ownKeys, isExtensible, ownKeys, getOwnPropertyDescriptor a, getOwnPropertyDescriptor b, getOwnPropertyDescriptor a, getOwnPropertyDescriptor a, getOwnPropertyDescriptor a, isExtensible, get a, get a, getOwnPropertyDescriptor a, getOwnPropertyDescriptor b, getOwnPropertyDescriptor b, getOwnPropertyDescriptor b, isExtensible, get b, get b, getOwnPropertyDescriptor b');
is('delete, through two', () => through(p => delete p.a, true), 'true < deleteProperty a, deleteProperty a, getOwnPropertyDescriptor a');
is('define, through two', () => through(p => Reflect.defineProperty(p, 'a', { value: 3, configurable: true }), true), 'true < defineProperty a, defineProperty a, getOwnPropertyDescriptor a, isExtensible');
is('describe, through two', () => through(p => Object.getOwnPropertyDescriptor(p, 'a'), true), '{"value":1,"writable":true,"enumerable":true,"configurable":true} < getOwnPropertyDescriptor a, getOwnPropertyDescriptor a, getOwnPropertyDescriptor a, isExtensible');

// what a trap gets
is('receivers', () => {
  const seen = [], inner = new Proxy({ a: 1 }, { get(t, k, r) { seen.push(k, r === outer, r === child); return Reflect.get(t, k, r); }, set(t, k, v, r) { seen.push(k + '=' + v, r === outer, r === child); return Reflect.set(t, k, v, r); } });
  const outer = new Proxy(inner, {}), child = Object.create(outer);
  outer.a = 2; child.b = 3;
  return [ outer.a, child.a, child.b, outer.b === undefined, Object.keys(child), seen ];
}, '[2,2,3,true,["b"],["a=2",true,false,"b=3",false,true,"a",true,false,"a",false,true,"b",true,false]]');
is('this of a getter', () => {
  const base = { get me() { return this === p; }, set me(v) { this.got = v; } }, p = new Proxy(base, {}), first = p.me;
  p.me = 4;
  return [ first, base.got, p.got, Object.keys(base) ];
}, '[true,4,4,["me","got"]]');
is('arguments', () => {
  const seen = [], h = { get(...args) { seen.push('get', args.length, args[0] === t, args[1], this === h); return 1; }, has(...args) { seen.push('has', args.length, args[1], this === h); return true; }, set(...args) { seen.push('set', args.length, args[1], args[2], args[3] === p); return true; }, deleteProperty(...args) { seen.push('delete', args.length, args[1]); return true; } };
  const t = {}, p = new Proxy(t, h);
  p.x; p[7]; 'y' in p; 7.5 in p; p.z = 1; p[-1] = 2; delete p.w; delete p[1e21];
  return seen;
}, '["get",3,true,"x",true,"get",3,true,"7",true,"has",2,"y",true,"has",2,"7.5",true,"set",4,"z",1,true,"set",4,"-1",2,true,"delete",2,"w","delete",2,"1e+21"]');
is('keys of all kinds', () => {
  const seen = [], p = new Proxy({}, { get(t, k) { seen.push(typeof k + ' ' + String(k)); return 1; } }), wide = 'ключ', half = 'ab';
  p[0]; p['0']; p[-0]; p['-0']; p[01]; p['01']; p[2147483647]; p[4294967295]; p[1.5]; p[NaN]; p[null]; p[undefined]; p[true]; p[10n]; p[sym]; p[wide]; p[half + wide[0]]; p[{ toString: () => 'made' }]; p[[ 1, 2 ]];
  return seen;
}, '["string 0","string 0","string 0","string -0","string 1","string 01","string 2147483647","string 4294967295","string 1.5","string NaN","string null","string undefined","string true","string 10","symbol Symbol(s)","string ключ","string abк","string made","string 1,2"]');
is('in the chain', () => {
  const seen = [], p = new Proxy({}, { get(t, k, r) { seen.push(k, r === o); return k === 'none' ? undefined : 'got ' + k; }, set(t, k, v, r) { seen.push(k + '=' + v, r === o); return true; }, has(t, k) { seen.push('has ' + k); return k === 'x'; } }), o = Object.create(p, { own: { value: 1, writable: true } });
  o.own = 2; o.foo = 3; o[4] = 5;
  return [ o.own, o.bar, o[6], o.none, 'x' in o, 'own' in o, 'y' in o, Object.keys(o), seen ];
}, '[2,"got bar","got 6",null,true,true,false,[],["foo=3",true,"4=5",true,"bar",true,"6",true,"none",true,"has x","has y"]]');
is('in the chain, refused', () => {
  const o = Object.create(new Proxy({}, { set: () => false })), strict = () => { 'use strict'; o.b = 1; };
  o.a = 1;
  let error; try { strict(); } catch (e) { error = e.constructor.name; }
  return [ Object.keys(o), error, Reflect.set(o, 'c', 1) ];
}, '[[],"TypeError",false]');
is('refused', () => {
  const p = new Proxy({}, { set: () => false, deleteProperty: () => 0, defineProperty: () => '' }), out = [];
  p.a = 1; delete p.a;
  for (const f of [ () => { 'use strict'; p.a = 1; }, () => { 'use strict'; delete p.a; }, () => Object.defineProperty(p, 'a', {}) ]) try { f(); } catch (e) { out.push(e.constructor.name); }
  return [ out, Reflect.set(p, 'a', 1), Reflect.deleteProperty(p, 'a'), Reflect.defineProperty(p, 'a', {}) ];
}, '[["TypeError","TypeError","TypeError"],false,false,false]');
is('only one trap', () => {
  const seen = [], one = trap => new Proxy({ a: 1 }, { [trap](t, k, ...rest) { seen.push(trap + ' ' + k); return Reflect[trap](t, k, ...rest); } });
  for (const trap of [ 'getOwnPropertyDescriptor', 'defineProperty', 'set', 'get' ]) { const p = one(trap); p.a = 2; p.b = 3; seen.push(p.a + p.b); }
  return seen;
}, '["getOwnPropertyDescriptor a","getOwnPropertyDescriptor b",5,"defineProperty a","defineProperty b",5,"set a","set b",5,"get a","get b",5]');

// handlers
is('no function', () => new Proxy({}, { get: 5 }).x, 'TypeError');
is('an object', () => new Proxy({}, { get: {} }).x, 'TypeError');
is('a class', () => new Proxy({}, { get: class {} }).x, 'TypeError');
is('null', () => [ new Proxy({ x: 5 }, { get: null, has: undefined }).x, 'x' in new Proxy({ x: 5 }, { get: null, has: undefined }) ], '[5,true]');
is('bound', () => new Proxy({}, { get: function (a, t, k) { return a + k + this.b; }.bind({ b: '!' }, 'b') }).x, 'bx!');
is('proxies as traps', () => {
  const plain = new Proxy(function (t, k) { return 'called ' + k; }, {}), h = { get: new Proxy(() => 1, { apply: (f, self, args) => [ self === h, args.length, args[1] ].join() }) };
  return [ new Proxy({}, { get: plain }).x, new Proxy({}, h).y ];
}, '["called x","true,3,y"]');
is('traps that change', () => {
  const h = {}, p = new Proxy({ x: 5 }, h), out = [];
  for (let i = 0; i < 8; i++) {
    if (i === 2) h.get = () => 'one';
    if (i === 4) h.get = () => 'two';
    if (i === 5) delete h.get;
    if (i === 6) Object.setPrototypeOf(h, { get: () => 'below' });
    out.push(p.x);
  }
  return out;
}, '[5,5,"one","one","two",5,"below","below"]');
is('traps of a class', () => {
  class Handler { get(t, k) { return this.prefix + k; } prefix = 'H'; }
  const p = new Proxy({}, new Handler()), first = p.x;
  Handler.prototype.get = () => 'new';
  return [ first, p.x ];
}, '["Hx","new"]');
is('getters as traps', () => { let n = 0; const p = new Proxy({}, { get get() { n++; return (t, k) => k + n; } }); return [ p.x, p.y, n ]; }, '["x1","y2",2]');
is('throwing', () => new Proxy({}, { get() { throw 'mine'; } }).x, 'threw mine');

is('revoked', () => {
  const { proxy, revoke } = Proxy.revocable({ a: 1 }, {}), before = Object.keys(proxy);
  revoke(); revoke();
  return [ before, ...[ () => proxy.a, () => proxy[0], () => { proxy.a = 1; }, () => 'a' in proxy, () => delete proxy.a, () => Object.keys(proxy), () => ({ ...proxy }), () => Object.hasOwn(proxy, 'a'), () => Object.getPrototypeOf(proxy), () => Array.isArray(proxy), () => new Proxy(proxy, {}).a, () => typeof proxy ].map(f => { try { return f(); } catch (e) { return e.name; } }) ];
}, '[["a"],"TypeError","TypeError","TypeError","TypeError","TypeError","TypeError","TypeError","TypeError","TypeError","TypeError","TypeError","object"]');
is('revoked by its trap', () => { const { proxy, revoke } = Proxy.revocable({ a: 1 }, { getOwnPropertyDescriptor(t, k) { revoke(); return Reflect.getOwnPropertyDescriptor(t, k); } }); return Reflect.set(proxy, 'a', 2); }, 'TypeError');
is('revoke', () => { const r = Proxy.revocable({}, {}); return [ Object.keys(r), r.revoke.name, r.revoke.length, r.revoke() === undefined, Object.getPrototypeOf(r) === Object.prototype ]; }, '[["proxy","revoke"],"",0,true,true]');
is('needs objects', () => [ () => new Proxy(1, {}), () => new Proxy({}, null), () => new Proxy({}), () => Proxy({}, {}), () => Proxy.revocable({}, 'a') ].map(f => { try { f(); return 'fine'; } catch (e) { return e.constructor.name; } }), '["TypeError","TypeError","TypeError","TypeError","TypeError"]');

// arrays behind proxies
is('arrays', () => {
  const a = [ 1, 2, 3 ], p = new Proxy(a, {}), out = [ p.length, p[1], p['2'], p[5] === undefined, Array.isArray(p) ];
  p.push(4); p[5] = 6; p.length = 6; p.splice(0, 2);
  out.push(a.length, p.join(), 3 in p, 2 in p, p.indexOf(6), [ ...p ].length, p.map(x => x * 2).join(), p.slice(1).length);
  p.length = 1; delete p[0];
  return [ ...out, a.length, 0 in a, p.concat([ 1 ]).length ];
}, '[3,2,3,true,true,4,"3,4,,6",true,false,3,4,"6,8,,12",3,1,false,2]');
is('arrays, traced', () => { const log = [], p = traced(run ? [ 1, 2 ] : [], log); p.push(3); p[0] = 9; p.length = 1; return [ p, log ]; }, '[[9],["get push","get length","set 2","getOwnPropertyDescriptor 2","defineProperty 2","set length","getOwnPropertyDescriptor length","defineProperty length","set 0","getOwnPropertyDescriptor 0","defineProperty 0","set length","getOwnPropertyDescriptor length","defineProperty length","get toJSON","get length","get 0"]]');
is('functions', () => {
  const p = new Proxy(function (a, b) { return [ this === self, a, b, new.target === undefined ]; }, {}), self = {}, q = new Proxy(class { constructor(x) { this.x = x; } }, {});
  return [ p.call(self, 1, 2), typeof p, p.length, new q(3).x, p.name ];
}, '[[true,1,2,true],"function",2,3,""]');
is('private names', () => { class Hidden { #p = 1; q = 2; static has(o) { return #p in o; } } const o = new Hidden(), p = new Proxy(o, {}); return [ Hidden.has(o), Hidden.has(p), Object.getOwnPropertyNames(p), { ...p } ]; }, '[true,false,["q"],{"q":2}]');
