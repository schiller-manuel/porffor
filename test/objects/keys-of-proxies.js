// Object.keys and for-in over proxies whose handlers have no say in the keys, and over those whose handlers do
const run = process.argv.length > 0;
let count = 0;
const is = (what, got, want) => {
  count++;
  if (got !== want) throw new Error(what + ': got ' + got + ', want ' + want);
};
const each = o => { const out = []; for (const k in o) out.push(k); return out.join(); };
const both = o => { let keys; try { keys = Object.keys(o).join() + ' | ' + each(o); } catch (e) { keys = e.constructor.name; } return keys; };
const fails = f => { try { f(); } catch (e) { return e.constructor.name; } return 'nothing'; };

class Up { get up() { return 1; } method() {} }
const targets = {
  plain: [ () => ({ a: 1, b: 2 }), 'a,b | a,b' ],
  empty: [ () => ({}), ' | ' ],
  hidden: [ () => Object.defineProperty({ a: 1, [Symbol('s')]: 2 }, 'h', { value: 3, configurable: true }), 'a | a' ],
  indexes: [ () => ({ b: 1, 2: 2, 1: 3 }), '1,2,b | 1,2,b' ],
  array: [ () => Object.assign([ 5, 6, , 7 ], { more: 1 }), '0,1,3,more | 0,1,3,more' ],
  bytes: [ () => new Uint8Array(3), '0,1,2 | 0,1,2' ],
  text: [ () => Object.assign(new String('ab'), { c: 1 }), '0,1,c | 0,1,c' ],
  func: [ () => Object.assign(function f(a) {}, { x: 1 }), 'x | x' ],
  dates: [ () => new Date(0), ' | ' ],
  many: [ () => { const o = {}; for (let i = 0; i < 40; i++) o['k' + i] = i; for (let i = 0; i < 38; i++) delete o['k' + i]; return o; }, 'k38,k39 | k38,k39' ],
  inherited: [ () => Object.assign(Object.create({ a: 0, up: 1 }), { b: 1, a: 2 }), 'b,a | b,a,up' ],
  covered: [ () => Object.defineProperty(Object.create({ a: 0, up: 1 }), 'a', { value: 1, enumerable: false, configurable: true }), ' | up' ],
  bare: [ () => Object.assign(Object.create(null), { n: 1 }), 'n | n' ],
  instance: [ () => Object.assign(new Up(), { own: 1 }), 'own | own' ],
  getter: [ () => ({ get g() { throw new Error('ran a getter'); } }), 'g | g' ]
};

const plain = { get: (t, k) => t[k], set: () => true, has: Reflect.has, deleteProperty: () => false, apply() {}, construct() {}, isExtensible: Reflect.isExtensible, preventExtensions: () => false, setPrototypeOf: () => false, defineProperty: () => false };
const all = { ownKeys: t => Reflect.ownKeys(t), getOwnPropertyDescriptor: (t, k) => Reflect.getOwnPropertyDescriptor(t, k), getPrototypeOf: t => Reflect.getPrototypeOf(t) };
const handlers = { none: {}, plain, bare: Object.assign(Object.create(null), plain), all, undefineds: { ownKeys: undefined, getOwnPropertyDescriptor: null, getPrototypeOf: undefined }, list: [ 1 ], func() {}, inherits: Object.create(plain), all2: Object.create(all) };

for (const t in targets) {
  const [ make, want ] = targets[t];
  is(t, both(run ? make() : null), want);
  for (const h in handlers) for (let i = 0; i < 2; i++) {
    const p = new Proxy(make(), handlers[h]);
    is(t + ' with ' + h, both(p), want);
    is(t + ' with ' + h + ', two', both(new Proxy(p, {})), want);
    is(t + ' with ' + h + ', all outside', both(new Proxy(p, all)), want);
    // what is further up than a proxy that is further up isn't the same everywhere
    if (!want.includes('up')) is(t + ' with ' + h + ', below', each(Object.create(p)), want.slice(want.indexOf('|') + 2));
  }
}

// each trap alone, own, inherited, from a getter, from another proxy
const answers = {
  ownKeys: [ () => [ 'b', 'a' ], 'b,a | b,a,up' ],
  getOwnPropertyDescriptor: [ (t, k) => ({ value: t[k], enumerable: k !== 'a', configurable: true }), 'b | b,up' ],
  getPrototypeOf: [ () => ({ other: 1 }), 'a,b | a,b,other' ]
};
const target = () => Object.assign(Object.create({ up: 1 }), { a: 1, b: 2 });
for (const trap in answers) {
  const [ f, want ] = answers[trap];
  class Handler {}
  Handler.prototype[trap] = f;
  const ways = {
    own: { [trap]: f },
    inherited: new Handler(),
    'two up': Object.create(Object.create({ [trap]: f })),
    'from a getter': { get [trap]() { return f; } },
    'from a proxy': new Proxy({}, { get: (t, k) => k === trap ? f : undefined }),
    'below a proxy': Object.create(new Proxy({}, { get: (t, k) => k === trap ? f : undefined })),
    'from a dictionary': (() => { const h = {}; for (let i = 0; i < 40; i++) h['k' + i] = i; delete h.k3; h[trap] = f; return h; })()
  };
  for (const w in ways) for (let i = 0; i < 2; i++) {
    is(trap + ' ' + w, both(new Proxy(target(), ways[w])), want);
    is(trap + ' ' + w + ', inside', both(new Proxy(new Proxy(target(), ways[w]), {})), want);
  }

  // one that comes and goes
  const h = {}, p = new Proxy(target(), h);
  for (let i = 0; i < 3; i++) {
    is(trap + ' not yet', both(p), 'a,b | a,b,up');
    h[trap] = f;
    is(trap + ' there', both(p), want);
    delete h[trap];
  }
  Object.prototype[trap] = f;
  is(trap + ' in Object.prototype', Object.keys(p).join(), want.slice(0, want.indexOf(' ')));
  delete Object.prototype[trap];
  is(trap + ' gone', both(p), 'a,b | a,b,up');
  h[trap] = 5;
  is(trap + ' no function', both(p), 'TypeError');
}

// what else can go wrong
{
  const { proxy, revoke } = Proxy.revocable({ a: 1 }, {});
  const outer = new Proxy(proxy, {}), below = Object.create(proxy);
  is('before', [ both(proxy), both(outer), each(below) ].join(), 'a | a,a | a,a');
  revoke();
  is('revoked', [ both(proxy), both(outer), fails(() => each(below)) ].join(), 'TypeError,TypeError,TypeError');
  is('left', [ fails(() => Object.keys(new Proxy({}, { ownKeys() { throw new RangeError(); } }))), fails(() => each(new Proxy({}, { getPrototypeOf() { throw new SyntaxError(); } }))) ].join(), 'RangeError,SyntaxError');
}

// the list is the caller's own
{
  const t = { a: 1, b: 2 }, p = new Proxy(t, {}), first = Object.keys(p);
  first.push('c');
  first[0] = 'z';
  is('its own list', Object.keys(p).join() + Object.keys(t).join(), 'a,ba,b');
  t.c = 3;
  is('later keys', both(p), 'a,b,c | a,b,c');
}
if (count < 700) throw new Error('only ' + count);
