// copies from, to and past proxies run their traps
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
function throws(name, type, fn) {
  try { fn(); } catch (e) { check(name, e instanceof type, true); return; }
  throw new Error(name + ': did not throw');
}
const text = v => typeof v === 'function' ? 'function' : typeof v === 'object' && v !== null ? 'object' : String(v);
const show = o => Reflect.ownKeys(o).map(k => {
  const d = Object.getOwnPropertyDescriptor(o, k);
  return String(k) + '=' + ('value' in d ? text(d.value) : 'accessor') + (d.writable ? 'w' : '') + (d.enumerable ? 'e' : '') + (d.configurable ? 'c' : '');
}).join() + (Object.getPrototypeOf(o) === Object.prototype ? '' : ' with a prototype');

const logged = target => {
  const log = [];
  const traps = {};
  for (const x of [ 'ownKeys', 'getOwnPropertyDescriptor', 'get', 'set', 'defineProperty' ]) traps[x] = (...args) => {
    log.push(x === 'ownKeys' ? x : x + ' ' + String(args[1]));
    return Reflect[x](...args);
  };
  return { proxy: new Proxy(target, traps), log };
};
const reads = 'ownKeys;getOwnPropertyDescriptor a;get a;getOwnPropertyDescriptor b;get b';
for (let i = 0; i < 5; i++) {
  const target = Object.defineProperty({ a: i, b: 2 }, 'hidden', { value: 3, configurable: true });
  const reading = f => { const { proxy, log } = logged(target); return show(f(proxy)) + ' ' + log.join(';').replace(';getOwnPropertyDescriptor hidden', ''); };
  check('spread', reading(p => ({ ...p })), 'a=' + i + 'wec,b=2wec ' + reads);
  check('spread, keys', reading(p => ({ z: 1, ...p, b: i, c: 3 })), 'z=1wec,a=' + i + 'wec,b=' + i + 'wec,c=3wec ' + reads);
  check('assign', reading(p => Object.assign({ b: 0 }, p)), 'b=2wec,a=' + i + 'wec ' + reads);
  check('rest', reading(p => { const { a, ...rest } = p; return rest; }), 'b=2wec get a;ownKeys;getOwnPropertyDescriptor b;get b');

  const to = logged({ b: 0 });
  check('returns the target', Object.assign(to.proxy, { a: i, b: 2 }) === to.proxy, true);
  check('to a proxy', to.log.filter(x => x.startsWith('set')).join(), 'set a,set b');

  const chain = logged({});
  const child = Object.assign(Object.create(chain.proxy), { a: i, b: 2 });
  check('past a proxy', show(child) + ' ' + chain.log.join(';'), 'a=' + i + 'wec,b=2wec with a prototype set a;set b');

  const target2 = {};
  check('plain ones too', show(Object.assign(target2, { a: i, b: 2 }, { c: 3 })) + show({ ...target2, d: 4 }), 'a=' + i + 'wec,b=2wec,c=3wec' + 'a=' + i + 'wec,b=2wec,c=3wec,d=4wec');
}
throws('ownKeys throws', RangeError, () => ({ ...new Proxy({}, { ownKeys() { throw new RangeError(); } }) }));
