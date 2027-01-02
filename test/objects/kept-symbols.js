
// symbols that never leave the code of this program: nothing has a property of that name, so a read of it is undefined or what the
// trap of a proxy gives. these stay such symbols to the end of the file, secret-symbols.js has those that get out
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x; // nobody knows what that is
const thrown = f => { try { return f(); } catch (e) { return e.name; } };
const STATE = Symbol('state'), RAW = Symbol('raw'), MARK = Symbol('mark'), CALL = Symbol('call'), NOBODY = Symbol('nobody has that');
class Point { constructor(x) { this.x = x; } twice() { return this.x * 2; } }
class Far extends Point { constructor(x) { super(x); this.z = x + 1; } }
const things = [ 'text', 1.5, true, 12n, Symbol('state'), () => 1, [ 1 ], new Map(), /a/, new Date(0), { a: 1 }, class { static b = 1; }, Object.create({ c: 1 }), new Point(1), new Uint8Array(2), new Error('no') ];

let reads = 0;
const rest = {
  has: (t, k) => k in t.base, set(t, k, v) { t.base[k] = v; return true; }, deleteProperty: (t, k) => delete t.base[k], ownKeys: t => Reflect.ownKeys(t.base),
  getOwnPropertyDescriptor: (t, k) => Reflect.getOwnPropertyDescriptor(t.base, k), defineProperty: (t, k, d) => Reflect.defineProperty(t.base, k, d),
  getPrototypeOf: t => Reflect.getPrototypeOf(t.base), setPrototypeOf: () => false
};
const traps = {
  ...rest,
  get(t, k, r) {
    reads++;
    if (k === STATE) return t;
    if (k === RAW) return t.base;
    if (typeof k === 'symbol' && k === MARK) return r === t ? 1 : 2;
    return t.base[k];
  }
};
const wrap = base => any(new Proxy({ base, touched: false }, traps));
const is = x => !!x && !!x[STATE], stateOf = x => x[STATE], raw = x => is(x) ? raw(x[RAW]) : x;

{
  const p = wrap({ a: 1 });
  check('is one', is(p) && p[STATE] !== undefined && STATE !== p, true);
  check('is none', things.filter(x => is(x) || any(x)[STATE] !== undefined || x === STATE || any(x) === STATE || any(x)[RAW] || any(x)[NOBODY]).length, 0);
  check('each', things.map(x => typeof any(x)[MARK]).filter(x => x !== 'undefined').length, 0);
  check('state', stateOf(p).base.a + p[RAW].a + p[MARK] + p.a, 5);
  check('of a state', stateOf(p)[STATE] === undefined && p[RAW][RAW] === undefined && stateOf(stateOf(p)) === undefined, true);
  check('nobody', p[NOBODY] === undefined && any({})[NOBODY] === undefined, true);
  check('reads', reads, 10);
  stateOf(p).touched = true;
  stateOf(p).base = { a: 5, b: 'more' };
  check('changed', [ p.a, p.b, stateOf(p).touched, raw(p).b ].join(), '5,more,true,more');
  check('raw', raw(wrap(wrap(wrap({ deep: 'yes' })))).deep, 'yes');
}
{
  // of nothing
  for (const f of [ x => x[STATE], x => x[NOBODY], x => x[MARK], stateOf ]) check('nothing', `${thrown(() => f(any(null)))} ${thrown(() => f(any(undefined)))}`, 'TypeError TypeError');
  const none = never() ? { a: 1 } : null, maybe = never() ? null : new Point(3);
  check('known to be nothing', [ thrown(() => none[STATE]), thrown(() => none[NOBODY]), thrown(() => { none[NOBODY]; return 'went on'; }) ].join(), 'TypeError,TypeError,TypeError');
  check('optional', any(null)?.[STATE] === undefined && none?.[RAW] === undefined && maybe?.[STATE] === undefined && any(undefined)?.[STATE]?.[RAW] === undefined, true);
  check('of what is there', maybe[STATE] === undefined && maybe.twice() === 6, true);
}
{
  // of objects the program knows, alone and together with others
  const point = new Point(never() ? 1 : 4), far = new Far(never() ? 1 : 5), list = [ point, far, never() ? null : { x: 6 } ];
  check('known', [ point, far, list ].filter(x => x[STATE] === undefined && x[MARK] === undefined).length, 3);
  let sum = 0;
  for (const x of list) sum += x[STATE] ? 100 : x.x;
  check('some known', sum, 15);
  const p = wrap(point), either = never() ? point : p;
  check('or a proxy', either[STATE].base === point && either[RAW].twice() + either.x + either.twice(), 20);
  check('kinds', [ 'text', 1.5, never() ? 1 : true ].map(x => x[STATE] === undefined && x[RAW] === undefined).join(), 'true,true,true');
}
{
  // what inherits from one asks it
  const p = wrap({ a: 1 }), child = Object.create(p), known = { __proto__: p, own: 1 }, grandchild = any({ __proto__: child });
  check('inherited', [ any(child)[STATE].base.a, known[STATE].base.a, grandchild[RAW].a, child[MARK], known[MARK] ].join(), '1,1,1,2,2');
  check('inherited, nobody', child[NOBODY] === undefined && known[NOBODY] === undefined, true);
  class Below { }
  Object.setPrototypeOf(Below.prototype, p);
  check('of a class', new Below()[RAW].a + any(new Below())[STATE].base.a, 2);
}
{
  // a trap that calls itself, traps that ask those of other handlers, traps called by the program itself
  const deep = { ...rest, get: function get(t, k) { return t.inner ? get(t.inner, k) : k === STATE ? t : k === RAW ? t.base : t.base[k]; } };
  const q = any(new Proxy({ base: { a: 7 }, inner: { base: { a: 3 }, inner: { base: { a: 4 }, inner: null } } }, deep));
  check('itself', q[STATE].base.a + q[RAW].a + q.a, 12);
  const lists = { ...rest, get(t, k, r) { return k === 'length' ? 3 : traps.get(t[0], k, r); }, has(t, k) { return traps.has.call(this, t[0], k); } };
  const l = any(new Proxy([ { base: [ 1, 2, 3 ], touched: false } ], lists));
  check('of a list', [ l[STATE].touched, l[RAW].length, l.length, l[1], l[MARK], 1 in l ].join(), 'false,3,3,2,2,true');
  const t = { base: { a: never() ? 1 : 8 }, touched: true };
  check('called', traps.get(t, STATE) === t && traps.get.call(null, t, RAW).a + traps.get(t, MARK, t) + traps.get(t, 'a'), 17);
  check('of this', new Proxy(t, { get(t, k) { return k === CALL ? x => x + this.more : undefined; }, more: 5 })[CALL](1), 6);
}
{
  // two of them in one call
  const both = (x, one, two, n) => n ? both(x, one, two, n - 1) : x[one]?.base === x[two];
  const p = wrap({ a: 1 });
  check('two', [ both(p, STATE, RAW, 0), both(p, STATE, RAW, 3), both(p, RAW, STATE, 1), both(any({}), STATE, RAW, 1), both(p, STATE, STATE, 1), both(p, 'a', RAW, 1) ].join(), 'true,true,false,true,false,false');
}
{
  // handlers of other kinds
  class Handler { constructor(n) { this.n = n; } get(t, k) { return k === MARK ? this.n : k === RAW ? t : t[k]; } }
  const h = new Handler(never() ? 1 : 20), p = any(new Proxy({ a: 1 }, h));
  check('of a class', p[MARK] + p.a + p[RAW].a, 22);
  h.n = 30;
  check('changed', p[MARK], 30);
  h.get = (t, k) => k === MARK ? 'other' : k === STATE ? h : t[k];
  check('another trap', [ p[MARK], p[STATE] === h, p.a, p[RAW] ].join(), 'other,true,1,');
  const none = any(new Proxy({ a: 1 }, {})), over = any(new Proxy(wrap({ a: 9 }), {}));
  check('no trap', none[STATE] === undefined && none[MARK] === undefined && none.a === 1, true);
  check('over another', over[STATE].base.a + over[RAW].a + over[MARK], 20);
  const { proxy, revoke } = Proxy.revocable({ base: { a: 1 } }, traps), r = any(proxy);
  check('before', r[STATE].base.a + r[RAW].a, 2);
  revoke();
  check('revoked', [ thrown(() => r[STATE]), thrown(() => is(r)), thrown(() => r[NOBODY]), thrown(() => Object.create(r)[RAW]) ].join(), 'TypeError,TypeError,TypeError,TypeError');
  const throws = any(new Proxy({}, { get(t, k) { if (k === STATE) throw new RangeError('no'); return k === RAW ? null : 1; } }));
  check('throws', [ thrown(() => throws[STATE]), throws[RAW], throws.x, thrown(() => throws[RAW][RAW]) ].join(), 'RangeError,,1,TypeError');
}
{
  // many, with things made in between
  let sum = 0;
  const kept = [];
  for (let n = 0; n < 40000; n++) {
    const p = wrap({ a: n, text: 'n' + n });
    if (n % 1000 === 0) kept.push(p);
    sum += is(p) && !is(p[STATE]) ? stateOf(p).base.a + p[RAW].text.length : NaN;
    stateOf(p).base = { a: p[MARK], text: `${p.text}!` };
    if (p[RAW].a !== 2 || any(kept[n % 40 * 0]).text !== 'n0!') throw new Error('lost ' + n);
  }
  check('many', sum, 800208890);
  check('kept', kept.every((p, n) => p[STATE].base === raw(p) && p.text === `n${n * 1000}!`), true);
}
console.log('fine');
