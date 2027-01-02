
// objects that inherit from a proxy with every trap. It is the only kind of proxy here: process.env is one of the other kind
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const unknown = x => Math.random() > 2 ? null : x;

const log = [];
const traps = {
  get(t, k, r) { log.push('get ' + String(k)); return k === 'n' ? t.n : k === 'twice' ? function () { return this.own * 2; } : undefined; },
  set(t, k, v, r) { log.push('set ' + k); if (k === 'n') { t.n = v; t.last = r; return true; } return k !== 'no'; },
  has(t, k) { log.push('has ' + String(k)); return k === 'n'; },
  deleteProperty(t, k) { log.push('delete ' + k); return true; },
  ownKeys() { log.push('ownKeys'); return [ 'n', 'm' ]; },
  getOwnPropertyDescriptor(t, k) { log.push('describe ' + k); return k === 'n' ? { value: t.n, writable: true, enumerable: true, configurable: true } : undefined; },
  defineProperty(t, k) { log.push('define ' + k); return true; },
  getPrototypeOf() { return null; },
  setPrototypeOf() { return false; }
};
const said = () => log.splice(0).join();

const target = { n: 1, last: null }, proxy = new Proxy(target, traps);
const o = Object.create(proxy);
o.n = 5;
check('write', [ said(), target.n, target.last === o, Object.hasOwn(o, 'n') ].join(), 'set n,5,true,false');
check('read', o.n + said(), '5get n');
check('missing', o.zap + said(), 'undefinedget zap');
check('in', [ 'n' in o, 'zap' in o, said() ].join(), 'true,false,has n,has zap');
check('refused', (() => { 'use strict'; try { o.no = 1; } catch (e) { return e.name; } })() + said(), 'TypeErrorset no');
Object.defineProperty(o, 'own', { value: 21, writable: true, enumerable: true, configurable: true });
check('own names', [ o.own++, o.own--, said() ].join(), '21,22,');
check('method', o.twice() + said(), '42get twice');
check('delete', [ delete o.own, delete o.n, said() ].join(), 'true,true,');
const seen = [];
for (const k in o) seen.push(k);
check('for in', seen.join() + ' ' + said(), 'n ownKeys,describe n,describe m');

// given later, to an object and to what a class makes
const later = unknown({ own: 4 });
Object.setPrototypeOf(later, proxy);
later.n = 6;
later[unknown('n')] += 1;
check('given later', [ target.n, later.n, later.twice(), said() ].join(), '7,7,8,set n,get n,set n,get n,get twice');
class Below { own = 3; }
Object.setPrototypeOf(Below.prototype, proxy);
const below = new Below();
below.n = 9;
check('class', [ below.n, below.twice(), 'n' in below, target.last === below, said() ].join(), '9,6,true,true,set n,get n,get twice,has n');
console.log('fine');
