
// targets of proxies whose handler is known: only traps see them, whatever is done to the proxy
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const thrown = f => { try { return f(); } catch (e) { return e.name; } };

{
  const others = [];
  const traps = {
    get(t, k) { t.seen++; return k === 'name' ? t.name : k === 'n' ? t.n : k === 'inner' ? t.inner.a : undefined; },
    set(t, k, v) { t.seen++; if (k === 'n') t.n = +v; else others.push(k); return true; },
    has: (t, k) => k === 'n',
    deleteProperty(t) { t.n = 0; return true; },
    ownKeys: () => [ 'n', 'name' ],
    getOwnPropertyDescriptor: t => ({ value: t.n, writable: true, enumerable: true, configurable: true }),
    defineProperty(t, k, d) { t.n = d.value; return true; },
    getPrototypeOf: () => Array.prototype,
    setPrototypeOf: () => false
  };
  const state = { name: 'one', n: 5, seen: 0, inner: { a: 6 } }, p = unknown(new Proxy(state, traps));
  check('get', [ p.name, p.n, p.inner, p.other ].join(), 'one,5,6,');
  p.n = 7;
  p.zap = 1;
  check('set', p.n, 7);
  check('has', 'n' in p && !('x' in p), true);
  check('ownKeys', Object.keys(p).join(), 'n,name');
  check('delete', delete p.n && p.n, 0);
  check('getPrototypeOf', p instanceof Array, true);
  check('kind', Array.isArray(p) + typeof p + Object.prototype.toString.call(p), 'falseobject[object Object]');
  Object.defineProperty(p, 'n', { value: 11 });
  check('defineProperty', p.n, 11);
  check('setPrototypeOf', thrown(() => Object.setPrototypeOf(p, null)), 'TypeError');
  check('JSON', JSON.stringify(p), '{"n":11,"name":"one"}');
  check('spread', { ...p }.n, 11);
  check('what traps wrote', state.seen > 5 ? others.join() : state.seen, 'zap');
  check('no function', thrown(() => p()) + thrown(() => new p()), 'TypeErrorTypeError');
}

{
  // what the language answers itself
  const h = {
    get: (t, k) => t[k === 'x' ? 'a' : 'b'], set(t, k, v) { t.a = v; return true; }, has: (t, k) => k === 'a', deleteProperty: () => true, ownKeys: () => [ 'a', 'b' ],
    getOwnPropertyDescriptor: (t, k) => ({ value: k === 'a' ? t.a : t.b, configurable: true, enumerable: true, writable: true }), defineProperty: () => true, getPrototypeOf: () => null, setPrototypeOf: () => true
  };
  const make = () => unknown(new Proxy({ a: 1, b: 2 }, h));
  const p = make();
  check('at first', [ Object.isExtensible(p), Object.isFrozen(p), Object.isSealed(p) ].join(), 'true,false,false');
  // the target gets no further names, so other names can't be reported, and its own can't be missing
  const f = make();
  check('preventExtensions', Reflect.preventExtensions(f) && !Object.isExtensible(f), true);
  check('names', Object.keys(f).join() + ('a' in f), 'a,btrue');
  check('missing name', thrown(() => 'b' in f), 'TypeError');
  check('deleted name', thrown(() => delete f.a), 'TypeError');
  check('new name', thrown(() => Reflect.defineProperty(f, 'z', { value: 1 })), 'TypeError');
  check('other prototype', thrown(() => Reflect.getPrototypeOf(f)), 'TypeError');
  check('freeze', thrown(() => Object.freeze(make())), 'TypeError');
}

{
  // arrays that hold what the traps work on, together with objects
  const objects = {
    get(s, k) { return (s.copy ?? s.base)[k]; },
    has(s, k) { return k in (s.copy ?? s.base); },
    ownKeys(s) { return Reflect.ownKeys(s.copy ?? s.base); },
    set(s, k, v) { s.copy ??= { ...s.base }; s.copy[k] = v; return true; },
    deleteProperty(s, k) { s.copy ??= { ...s.base }; return delete s.copy[k]; },
    getOwnPropertyDescriptor(s, k) { const d = Reflect.getOwnPropertyDescriptor(s.copy ?? s.base, k); if (d) d.configurable = true; return d; },
    defineProperty() { throw new Error('define'); },
    getPrototypeOf: s => Object.getPrototypeOf(s.base),
    setPrototypeOf() { throw new Error('prototype'); }
  };
  const arrays = {
    get: ([ s ], k) => objects.get(s, k), has: ([ s ], k) => objects.has(s, k), ownKeys: ([ s ]) => objects.ownKeys(s),
    set([ s ], k, v) { s.copy ??= s.base.slice(); s.copy[k] = v; return true; }, deleteProperty: (t, k) => arrays.set(t, k, undefined),
    getOwnPropertyDescriptor([ s ], k) { const d = Reflect.getOwnPropertyDescriptor(s.copy ?? s.base, k); if (d && k !== 'length') d.configurable = true; return d; },
    defineProperty: () => false, getPrototypeOf: () => Array.prototype, setPrototypeOf: () => false
  };
  const states = [];
  const make = base => {
    const s = { base, copy: null };
    states.push(s);
    let target = s, traps = objects;
    if (Array.isArray(base)) { target = [ s ]; traps = arrays; }
    return unknown(new Proxy(target, traps));
  };
  const a = make(unknown([ 1, 2, 3 ])), o = make(unknown({ x: 1, y: { z: 2 } }));
  a.push(4);
  a[0] = 'first';
  check('array', [ a.length, a.join(), Array.isArray(a), JSON.stringify(a), a.indexOf(3), [ ...a ].length, a.concat([ 5 ]).length ].join(' '), '4 first,2,3,4 true ["first",2,3,4] 2 4 5');
  a.length = 2;
  check('shorter', a.join() + (1 in a) + (3 in a), 'first,2truefalse');
  a.reverse();
  a.splice(0, 1, 'p', 'q');
  check('spliced', a.join() + a.shift() + a.pop() + a.length, 'p,q,firstpfirst1');
  o.x++;
  o.w = [ 1 ];
  delete o.y;
  check('object', JSON.stringify(o) + Object.keys(o) + ('y' in o) + Array.isArray(o), '{"x":2,"w":[1]}x,wfalsefalse');
  check('error of a trap', (() => { try { Object.defineProperty(o, 'k', { value: 1 }); } catch (e) { return e.message; } })(), 'define');
  check('states', states.map(s => s.copy.length ?? s.copy.x).join(), '1,2');

  // many, with collections
  let sum = 0;
  const kept = [];
  for (let i = 0; i < 60000; i++) {
    const p = make(unknown(i & 1 ? [ i, i + 1 ] : { x: i, text: 'n' + i }));
    if (i & 1) { p[1] = i; sum += p[0] + p[1] + p.length; } else { p.x += 1; sum += p.x + p.text.length; }
    if (i % 4000 === 0) kept.push(p); else states.pop();
  }
  check('many', [ sum, kept.length, kept[9].text, kept[9].x, states.length, states[11].copy.text ].join(), '2700234445,15,n36000,36001,17,n36000');
}

{
  // handlers made by a class, one for all targets
  class Reads { constructor(n) { this.n = n; this.calls = 0; } get(t, k) { this.calls++; return k === 'n' ? this.n : k === 'sum' ? t.a + t.b : t.a; } has(t, k) { this.calls++; return k === 'a'; } }
  class Writes extends Reads {
    set(t, k, v) { this.calls++; if (k === 'a') t.a = v; else t.b = v; return true; }
    deleteProperty(t) { this.calls++; t.a = 0; return true; }
    ownKeys() { return [ 'a' ]; }
    getOwnPropertyDescriptor(t) { return { value: t.b, configurable: true, enumerable: true, writable: true }; }
    defineProperty(t, k, d) { t.b = d.value; return true; }
    getPrototypeOf() { return Reads.prototype; }
    setPrototypeOf(t, p) { return p === null; }
  }
  const h = new Writes(40), targets = [];
  for (let i = 0; i < 3; i++) {
    const t = { a: i, b: i * 2 }, p = unknown(new Proxy(t, h));
    targets.push(t);
    p.a = p.sum + 1;
    p.other = p.n;
    if (i === 1) delete p.x;
    check('of a class', p instanceof Reads && Reflect.setPrototypeOf(p, null) && 'a' in p, true);
  }
  check('targets', targets.map(t => t.a + ' ' + t.b).join(), '1 40,0 40,7 40');
  check('calls', h.calls, 16);
}

{
  // traps that change later or are gone, a trap that hands the target out, natives as traps
  const h = { get: t => t.a, set(t, k, v) { t.a = v; return true; }, has: () => true, deleteProperty: () => true, ownKeys: () => [], getOwnPropertyDescriptor: () => undefined, defineProperty: () => true, getPrototypeOf: () => null, setPrototypeOf: () => true };
  const p = unknown(new Proxy({ a: 1, b: 2 }, h));
  p.z = 5;
  check('before', p.z, 5);
  h.get = t => t.b;
  check('changed', p.z, 2);
  delete h.get;
  check('gone', [ p.a, p.b, p.z ].join(), '5,2,');
  h.get = Reflect.get;
  check('native', p.a, 5);

  const shows = { ...h, get: (t, k) => k === 'raw' ? t : t[k] }, q = unknown(new Proxy({ c: 3 }, shows));
  check('the target', q.raw.c + q.c + q.raw.raw, NaN);
  q.raw.d = 4;
  check('changed target', q.d, 4);

  const list = unknown(new Proxy([ 1, 2, 3 ], { get: (t, k) => k === 'length' ? 2 : t[k] }));
  check('without the others', list.join() + Array.isArray(list) + Object.keys(list), '1,2true0,1,2');
}

{
  // targets that have a layout beside others that don't
  const h = {
    get: (t, k) => k === 'raw' ? t.n : t.n + k, set(t, k, v) { t.n = v; return true; }, has: (t, k) => k === t.n, deleteProperty(t) { t.n = 'gone'; return true; }, ownKeys: t => [ t.n ],
    getOwnPropertyDescriptor: (t, k) => ({ value: t.n + k, configurable: true, enumerable: true }), defineProperty: () => false, getPrototypeOf: () => null, setPrototypeOf: () => false
  };
  for (const [ target, want ] of [ [ null, 'own' ], [ { n: 'other' }, 'other' ], [ Object.assign(new Map(), { n: 'map' }), 'map' ] ]) {
    const state = { n: 'own' }, p = new Proxy(unknown(target) ?? state, h);
    check('which', p.raw + p.x + (want in p) + Object.keys(p), `${want}${want}xtrue${want}`);
    p.y = 'set';
    check('written', p.raw + state.n, target ? 'setown' : 'setset');
    delete p.y;
    check('kind', p.raw + Array.isArray(p) + typeof p, 'gonefalseobject');
    check('revocable', Proxy.revocable(unknown(target) ?? state, h).proxy.raw, 'gone');
  }
  const lists = { ...h, get: (t, k) => k === 'length' ? t.length : t[0].n, set(t, k, v) { t[0].n = v; return true; }, ownKeys: () => [ 'length' ], getOwnPropertyDescriptor: Reflect.getOwnPropertyDescriptor };
  for (const target of [ null, [ { n: 'other' }, 2 ] ]) {
    const state = { n: 'own' }, p = new Proxy(unknown(target) ?? [ state ], lists);
    check('list', p[0] + p.length + Array.isArray(p), target ? 'other2true' : 'own1true');
    p[5] = 'set';
    check('written list', p[7] + state.n, target ? 'setown' : 'setset');
  }
}

{
  // no handler
  check('null', thrown(() => new Proxy({}, unknown(null))) + thrown(() => new Proxy({ a: 1 }, null)), 'TypeErrorTypeError');
  check('no target', thrown(() => new Proxy(1, {})), 'TypeError');
}
console.log('fine');
