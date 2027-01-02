// objects that outgrow their room keep their values elsewhere: every site has to tell them from others with the same keys
import { sites } from './modules/sites.js';

const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};

const fill = (o, from, n, v) => {
  for (let i = from; i < n; i++) o['k' + i] = v + i;
  return o;
};
const grown = (n, v) => fill({}, 0, n, v);
const makers = {
  grown,
  'grown from one': (n, v) => fill({ k0: v }, 1, n, v),
  'grown from nothing': (n, v) => fill({ ...{} }, 0, n, v),
  // these have room for all of them
  copied: (n, v) => ({ ...grown(n, v) }),
  assigned: (n, v) => Object.assign({}, grown(n, v)),
  parsed: (n, v) => JSON.parse(JSON.stringify(grown(n, v)))
};

class Returns { constructor(o) { return o; } }
class Stamp extends Returns {
  #mark;
  constructor(o, mark) { super(o); this.#mark = mark; }
  static read(o) { return o.#mark; }
  static write(o, mark) { o.#mark = mark; }
  static has(o) { return #mark in o; }
}

const list = (n, of) => Array.from({ length: n }, (_, i) => of(i)).join();
// what a site does with an object of n keys, and what that gives
const uses = {
  read: [ o => `${o.k0} ${o.k4}`, (n, v) => `${v} ${n > 4 ? v + 4 : undefined}` ],
  'read elsewhere': [ o => `${sites.first(o)} ${sites.fifth(o)}`, (n, v) => `${v} ${n > 4 ? v + 4 : undefined}` ],
  'computed read': [ (o, n) => o['k' + (n - 1)], (n, v) => v + n - 1 ],
  write: [ o => { o.k0 = 'w'; o.k4 = o.k0 + 4; return `${o.k0} ${o.k4}`; }, () => 'w w4' ],
  'write elsewhere': [ o => { sites.write(o, 'w'); return `${sites.first(o)} ${o.k0}`; }, () => 'w w' ],
  'computed write': [ (o, n) => { o['k' + (n - 1)] = 'w'; return o['k' + (n - 1)]; }, () => 'w' ],
  change: [ o => { o.k0++; o.k0 += 2; return o.k0; }, (n, v) => v + 3 ],
  add: [ o => { o.added = 'x'; return `${o.added} ${o.k0}`; }, (n, v) => `x ${v}` ],
  'add elsewhere': [ o => { sites.add(o, 'x'); return `${sites.added(o)} ${o.k0}`; }, (n, v) => `x ${v}` ],
  'add some': [ o => { o.x = 1; o.y = 'y'; o.z = 3; return `${o.x} ${o.y} ${o.z} ${o.k0}`; }, (n, v) => `1 y 3 ${v}` ],
  'add many': [ o => { for (let i = 0; i < 70; i++) o['m' + i] = i; return `${o.m0} ${o.m69} ${o.k0}`; }, (n, v) => `0 69 ${v}` ],
  in: [ o => `${'k0' in o} ${'k4' in o} ${'k99' in o}`, n => `true ${n > 4} false` ],
  delete: [ o => { delete o.k0; return `${o.k0} ${'k0' in o} ${Object.keys(o).length}`; }, n => `undefined false ${n - 1}` ],
  destructuring: [ ({ k0, k4, ...rest }) => `${k0} ${k4} ${Object.values(rest)}`, (n, v) => `${v} ${n > 4 ? v + 4 : undefined} ${list(n, i => v + i).split(',').filter((_, i) => i !== 0 && i !== 4)}` ],
  call: [ o => { o.fn = function () { return this.k0; }; return `${o.fn()} ${sites.call(o)}`; }, (n, v) => `${v} ${v}` ],
  accessor: [ o => {
    Object.defineProperty(o, 'acc', { get() { return this.k0; }, set(x) { this.k0 = x; }, configurable: true, enumerable: true });
    const before = o.acc;
    o.acc = 'set';
    return `${before} ${o.acc} ${o.k0}`;
  }, (n, v) => `${v} set set` ],
  define: [ o => {
    Object.defineProperty(o, 'k0', { value: 'fixed', writable: false });
    try { o.k0 = 1; } catch (e) { return `${o.k0} ${e instanceof TypeError}`; }
    return 'no error';
  }, () => 'fixed true' ],
  freeze: [ o => {
    Object.freeze(o);
    for (const f of [ () => { o.k0 = 1; }, () => { o.added = 1; }, () => { delete o.k0; } ]) try { f(); return 'no error'; } catch {}
    return `${o.k0} ${o.added}`;
  }, (n, v) => `${v} undefined` ],
  'as prototype': [ o => {
    const child = Object.create(o), seen = [];
    for (let i = 0; i < 2; i++) seen.push(child.k0, sites.first(child));
    fill(o, 200, 230, 0);
    o.k0 = 'later';
    seen.push(child.k0, sites.first(child), child.k229);
    child.k0 = 'own';
    seen.push(child.k0, o.k0);
    return seen.join();
  }, (n, v) => `${v},${v},${v},${v},later,later,229,own,later` ],
  'other prototype': [ o => { Object.setPrototypeOf(o, { inherited: 5, k0: 'hidden' }); return `${o.inherited} ${o.k0}`; }, (n, v) => `5 ${v}` ],
  spread: [ o => Object.entries({ first: 'f', ...o, last: 'l' }).join(), (n, v) => `first,f,${list(n, i => `k${i},${v + i}`)},last,l` ],
  'copy into': [ (o, n) => `${Object.keys(Object.assign(o, { k0: 'a', q: 1, r: 2, s: 3, t: 4, u: 5 })).length - n} ${o.k0}${o.q}${o.r}${o.s}${o.t}${o.u}`, () => '5 a12345' ],
  json: [ o => JSON.stringify(o), (n, v) => `{${list(n, i => `"k${i}":${v + i}`)}}` ],
  'for in': [ o => { let out = ''; for (const k in o) out += (out && ',') + k + o[k]; return out; }, (n, v) => list(n, i => `k${i}${v + i}`) ],
  private: [ o => { new Stamp(o, 'm'); const mark = Stamp.read(o); Stamp.write(o, 'n'); return `${mark} ${Stamp.read(o)} ${Stamp.has(o)} ${o.k0}`; }, (n, v) => `m n true ${v}` ]
};

const names = Object.keys(makers);
for (const n of [ 1, 4, 5, 8, 9, 33, 65 ]) for (const use in uses) {
  const [ run, want ] = uses[use];
  for (const one of names) for (const two of names) for (let i = 0; i < 2; i++) for (const name of [ one, two ]) {
    const v = i * 100;
    check(`${use}, ${n} keys, ${name} between ${one} and ${two}`, run(makers[name](n, v), n), want(n, v));
  }
}

// growing between two visits of a site
for (const name of names) for (const n of [ 1, 4, 5, 8, 16 ]) for (let more = 1; more < 40; more += 6) {
  const o = makers[name](n, 0);
  for (let i = 0; i < 3; i++) sites.write(o, sites.first(o) + 1);
  fill(o, n, n + more, 0);
  sites.write(o, sites.first(o) + 1);
  check(`${name}, ${n} and ${more} keys`, `${o.k0} ${sites.first(o)} ${sites.fifth(o)} ${Object.keys(o).length}`, `4 4 ${n + more > 4 ? 4 : undefined} ${n + more}`);
}

// growing while it is copied into, or from
for (const name of names) for (const n of [ 1, 4, 5, 8 ]) {
  const to = makers[name](n, 0);
  Object.assign(to, { get k0() { fill(to, 100, 120, 0); return 'got'; }, k1: 'next', get k100() { return 'again'; } });
  check(`${name}, ${n} keys, into`, `${to.k0} ${to.k1} ${to.k100} ${to.k119}`, 'got next again 119');

  const from = makers[name](n, 0);
  Object.defineProperty(from, 'grows', { get() { fill(from, 100, 120, 0); return 'got'; }, enumerable: true });
  from.last = 'last';
  check(`${name}, ${n} keys, from`, Object.entries({ ...from }).join(), `${list(n, i => `k${i},${i}`)},grows,got,last,last`);
}
