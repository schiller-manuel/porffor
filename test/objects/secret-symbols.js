
// symbols that only this program's own code sees, the way libraries know their proxies: a read of that name is undefined or what a
// trap gives, whatever it is read of. each block lets its symbols out in another way, kept-symbols.js has those that never get out
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x; // nobody knows what that is
const thrown = f => { try { return f(); } catch (e) { return e.name; } };
const KEPT = Symbol('kept'), AWAY = Symbol('given away'), OBJECT = Symbol('in an object'), ARRAY = Symbol('in an array');
const NAME = Symbol('name'), LITERAL = Symbol('in a literal'), DEFINED = Symbol('defined'), FIELD = Symbol('field'), METHOD = Symbol('method');
const HAS = Symbol('has'), DELETED = Symbol('deleted'), REFLECTED = Symbol('reflected'), WRITTEN = Symbol('written');
const DEFAULT = Symbol('default'), UNSET = Symbol('can be unset'), THROWN = Symbol('thrown'), AWAITED = Symbol('awaited'), YIELDED = Symbol('yielded');
const ARGUMENTS = Symbol('arguments'), REST = Symbol('rest'), BOUND = Symbol('bound'), CALLED = Symbol('called'), APPLIED = Symbol('applied');
const KEY = Symbol('key of a map'), MEMBER = Symbol('member'), CHOSEN = Symbol('chosen'), OTHER = Symbol('or this'), LOOSELY = Symbol('loosely'), SWITCHED = Symbol('switched');
const CHANGING = Symbol('changing'), CLOSED = Symbol('closed over'), RESULT = Symbol('result'), GIVEN = Symbol('given by a trap');
const STATE = Symbol('state'), RAW = Symbol('raw'), LATE = Symbol('waiting'), STEP = Symbol('stepping'), names = { made: Symbol('made before') };
const things = [ 'text', 1.5, true, 12n, Symbol('kept'), () => 1, [ 1 ], new Map(), /a/, new Date(0), { a: 1 }, class { static b = 1; }, Object.create({ c: 1 }) ];
const others = {
  set(t, k, v) { t.base[k] = v; return true; }, has: (t, k) => k in t.base, deleteProperty: (t, k) => delete t.base[k], ownKeys: t => Reflect.ownKeys(t.base),
  getOwnPropertyDescriptor: (t, k) => Reflect.getOwnPropertyDescriptor(t.base, k), defineProperty: (t, k, d) => Reflect.defineProperty(t.base, k, d),
  getPrototypeOf: t => Reflect.getPrototypeOf(t.base), setPrototypeOf: () => false
};

{
  const p = any(new Proxy({ base: { a: 1 }, reads: 0 }, { ...others, get(t, k) { t.reads++; return k === KEPT ? t : t.base[k]; } }));
  const is = x => !!x && !!x[KEPT];
  check('things', things.filter(x => is(x) || any(x)[KEPT] !== undefined || x === KEPT || any(x) === KEPT).length, 0);
  check('proxy', is(p) && p[KEPT].base.a, 1);
  check('reads', p[KEPT].reads, 3);
  check('nothing', thrown(() => any(null)[KEPT]) + thrown(() => any(undefined)[KEPT]) + is(any(null)) + is(any(undefined)), 'TypeErrorTypeErrorfalsefalse');
  check('nothing at all', thrown(() => (never() ? 1 : null)[KEPT]), 'TypeError');
  check('optional', any(null)?.[KEPT], undefined);
  check('above', any(Object.create(p))[KEPT].base.a, 1);
  check('of a state', p[KEPT][KEPT], undefined);
  check('itself', [ typeof KEPT, KEPT.description, p.a ].join(), 'symbol,kept,1');
  p[KEPT].base = { a: 2 };
  check('changed', p.a + p[KEPT].base.a, 4);
}
{
  const p = any(new Proxy({ base: { a: 1 } }, { ...others, get: (t, k) => k === AWAY || k === OBJECT || ARRAY === k || k === names.made ? t : t.base[k] }));
  let seen;
  any(x => { seen = x; })(AWAY);
  check('given away', seen === AWAY && p[seen].base.a, 1);
  const o = any({ OBJECT }), l = any([ ARRAY ]);
  check('in an object', p[o.OBJECT].base.a, 1);
  check('in an array', l.indexOf(ARRAY) + p[l[0]].base.a, 1);
  check('made before', p[any(names).made].base.a + p[names.made].base.a, 2);
  for (const k of [ seen, o.OBJECT, l[0], any(names).made ]) things[10][k] = k.description;
  check('as names', [ AWAY, OBJECT, ARRAY, names.made ].map(k => things[10][k]).join(), 'given away,in an object,in an array,made before');
}
{
  const p = any(new Proxy({ base: { a: 1 } }, { ...others, get: (t, k) => k === NAME || k === LITERAL || k === DEFINED || k === FIELD || k === METHOD || k === WRITTEN ? t : t.base[k] }));
  const o = any({}), l = any({ [LITERAL]: 2 });
  class A { [FIELD] = 3; [METHOD]() { return 4; } }
  o[NAME] = 1;
  Object.defineProperty(o, DEFINED, { value: 5 });
  check('names', [ o[NAME], l[LITERAL], any(new A())[FIELD], any(new A())[METHOD](), o[DEFINED], o[LITERAL] ].join(), '1,2,3,4,5,');
  check('names of a proxy', p[NAME].base.a + p[LITERAL].base.a + p[DEFINED].base.a + p[FIELD].base.a + p[METHOD].base.a, 5);
  p[WRITTEN] = 6;
  check('written', p[WRITTEN].base[WRITTEN], 6);
}
{
  const asked = [];
  const p = any(new Proxy({ base: { a: 1 } }, { ...others, get: (t, k) => k === HAS || k === DELETED || k === REFLECTED ? t : t.base[k], has(t, k) { asked.push(k); return k === HAS; }, deleteProperty(t, k) { asked.push(k); return true; } }));
  check('in', HAS in p, true);
  check('deleted', delete p[DELETED] && p[DELETED].base.a, 1);
  check('reflected', Reflect.has(p, REFLECTED) + Reflect.get(p, REFLECTED).base.a, 1);
  check('asked', asked[0] === HAS && asked[1] === DELETED && asked[2] === REFLECTED, true);
}
{
  const p = any(new Proxy({ base: { a: 1 } }, { ...others, get: (t, k) => k === DEFAULT || k === UNSET || k === THROWN || k === AWAITED || k === YIELDED ? t : t.base[k] }));
  const read = (x, k = DEFAULT) => x[k];
  let k;
  if (!never()) k = UNSET;
  check('default', read(p).base.a + read(p, 'a'), 2);
  check('can be unset', p[k].base.a, 1);
  try { throw THROWN; } catch (e) { check('thrown', e === THROWN && p[e].base.a, 1); }
  const keys = function* () { yield YIELDED; };
  for (const k of keys()) check('yielded', k === YIELDED && p[k].base.a, 1);
  (async () => { const k = await AWAITED; check('awaited', k === AWAITED && p[k].base.a, 1); console.log('awaited'); })();
}
{
  const p = any(new Proxy({ base: { a: 1 } }, { ...others, get: (t, k) => k === ARGUMENTS || k === REST || k === BOUND || k === CALLED || k === APPLIED ? t : t.base[k] }));
  const first = function () { return p[arguments[0]]; }, last = (...k) => p[k[0]], read = (x, k) => x[k];
  check('arguments', first(ARGUMENTS).base.a, 1);
  check('rest', last(REST).base.a, 1);
  check('bound', read.bind(null, p, BOUND)().base.a, 1);
  check('called', read.call(null, p, CALLED).base.a + read.apply(null, [ p, APPLIED ]).base.a, 2);
}
{
  const p = any(new Proxy({ base: { a: 1 } }, { ...others, get(t, k) { switch (k) { case KEY: case MEMBER: case CHOSEN: case OTHER: return t; case SWITCHED: return t.base; } return k == LOOSELY ? t : t.base[k]; } }));
  const m = new Map([ [ KEY, 1 ] ]), s = new Set();
  s.add(MEMBER);
  for (const [ k ] of m) check('key', m.get(KEY) + p[k].base.a, 2);
  for (const k of any(s)) check('member', s.has(MEMBER) && p[k].base.a, 1);
  for (const x of [ true, false ]) check('chosen', p[x ? CHOSEN : OTHER].base.a, 1);
  check('loosely', p[any(LOOSELY)].base.a + p[LOOSELY].base.a, 2);
  check('switched', p[SWITCHED].a, 1);
}
{
  // a variable that changes, one in a closure, results
  const p = any(new Proxy({ base: { a: 1 } }, { ...others, get: (t, k) => k === CHANGING || k === CLOSED || k === RESULT ? t : k === GIVEN ? GIVEN : t.base[k] }));
  let k = CHANGING;
  const read = () => p[k], own = (t => x => x[t])(CLOSED), name = () => RESULT;
  const before = read();
  k = 'a';
  check('changing', before.base.a + read(), 2);
  check('closed over', own(p).base.a, 1);
  check('result', p[name()].base.a + p[any(name)()].base.a, 2);
  check('given by a trap', p[GIVEN] === GIVEN && things[10][p[GIVEN]], undefined);
}
{
  // functions that call themselves with it, several at once, async ones and generators
  const get = function get(t, k) { return t.inner ? get(t.inner, k) : k === STATE ? t : k === RAW ? t.base : k === LATE ? t.base.a : k === STEP ? t.base.a + 1 : t.base[k]; };
  const p = any(new Proxy({ base: { a: 1 }, inner: null }, { ...others, get })), q = any(new Proxy({ base: { a: 7 }, inner: { base: { a: 3 }, inner: null } }, { ...others, get }));
  const both = (x, one, two, n) => n ? both(x, one, two, n - 1) : [ x[one]?.base?.a, x[two]?.a ].join();
  check('itself', p[STATE].base.a + q[STATE].base.a + q.a, 7);
  check('two', [ both(p, STATE, RAW, 2), both(q, STATE, RAW, 0), both(any({}), STATE, RAW, 1), both(q, RAW, STATE, 1) ].join(' '), '1,1 3,3 , ,');
  const waits = async (x, k) => { await null; return x[k]; }, steps = function* (x, k) { yield x[k]; yield x[k]; };
  check('generator', [ ...steps(q, STEP) ].join() + [ ...steps(any({}), STEP) ].join(), '4,4,');
  (async () => { check('async', await waits(q, LATE) + '' + await waits(any([]), LATE), '3undefined'); console.log('async'); })();
}
console.log('fine');
