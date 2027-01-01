// calls of what new Promise and Promise.withResolvers give are written out where nothing else can be called
import assert from 'node:assert';

const one = Number(JSON.parse('1')), same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)} instead of ${JSON.stringify(want)}`); };
const [ hidden ] = JSON.parse('[1]').map(() => ({ call: (f, x) => f(x), keep: [], self(resolve) { resolve(this === undefined); } }));
const states = async (list, want, what) => same((await Promise.allSettled(list)).map(x => x.status === 'fulfilled' ? [ 'ok', x.value ] : [ 'no', x.reason instanceof Error ? x.reason.constructor.name : x.reason ]), want, what);

const values = async () => {
  const got = [];
  for (let i = 0; i < 3; i++) {
    new Promise(resolve => { got.push(resolve(i + one)); }).then(x => { got.push(x); });
    new Promise(resolve => { resolve('a' + i); resolve('b' + i); }).then(x => { got.push(x + x.length); });
    new Promise(resolve => { resolve({ v: i + one }); }).then(x => { got.push(x.v); });
    new Promise(resolve => { resolve([ i, one ]); }).then(x => { got.push(x.length + x[0]); });
    new Promise(resolve => { resolve(i % 2 === 0); }).then(x => { got.push(x === true); });
    new Promise((resolve, reject) => { got.push(reject(i - one)); }).catch(x => { got.push(x); });
    await null;
  }
  same(got, [ undefined, undefined, 1, 'a02', 1, 2, true, -1, undefined, undefined, 2, 'a12', 2, 3, false, 0, undefined, undefined, 3, 'a22', 3, 4, true, 1 ], 'values');
  await states([ new Promise(resolve => resolve()), new Promise(resolve => resolve(undefined)), new Promise(resolve => resolve(null)), new Promise((resolve, reject) => reject()), new Promise(resolve => resolve(one, 2, 3)), new Promise(resolve => resolve(10n ** BigInt(one * 20))).then(String) ],
    [ [ 'ok', undefined ], [ 'ok', undefined ], [ 'ok', null ], [ 'no', undefined ], [ 'ok', 1 ], [ 'ok', '100000000000000000000' ] ], 'nothing');
};

const thenables = async () => {
  const order = [];
  class Later { constructor(v) { this.v = v; } then(ok) { order.push('then' + this.v); ok(this.v); } }
  const a = new Promise(resolve => { resolve(new Later(one)); order.push('resolved'); });
  const b = new Promise(resolve => { resolve({ v: 5, then(ok, no) { order.push('own'); no(this.v); } }); });
  const c = new Promise(resolve => { resolve(Promise.resolve(one + 1)); });
  const d = new Promise(resolve => { resolve(new Promise((ok, no) => { no(one + 2); })); });
  let e;
  const f = new Promise(resolve => { e = resolve; });
  e(f);
  order.push('end');
  await states([ a, b, c, d, f ], [ [ 'ok', 1 ], [ 'no', 5 ], [ 'ok', 2 ], [ 'no', 3 ], [ 'no', 'TypeError' ] ], 'thenables');
  same(order, [ 'resolved', 'end', 'then1', 'own' ], 'order of thenables');
};

const later = async () => {
  // the promise waits already, one function can be either of two
  let go, no;
  const p = new Promise((a, b) => { go = a; no = b; }), got = [];
  p.then(x => { got.push('first', x); });
  p.then(x => { got.push('second', x); });
  await null;
  go(one + 5);
  no(0);
  go(0);
  got.push('settled');
  await p;
  same(got, [ 'settled', 'first', 6, 'second', 6 ], 'later');

  const either = k => new Promise((a, b) => { (k & 1 ? a : b)(k + one); });
  await states([ either(1), either(2) ], [ [ 'ok', 2 ], [ 'no', 3 ] ], 'either');

  const { promise, resolve, reject } = Promise.withResolvers(), d = Promise.withResolvers();
  setTimeout(() => { assert(reject(one) === undefined); resolve(0); d.resolve(one + 6); d.reject(0); }, 1);
  await states([ promise, d.promise ], [ [ 'no', 1 ], [ 'ok', 7 ] ], 'resolvers');
};

const odd = async () => {
  // no function yet
  let go, early;
  const make = () => new Promise(r => { go = r; });
  try { go(one); } catch (e) { early = e; }
  assert(early instanceof TypeError && /is not a function$/.test(early.message));
  const p = make();
  go(one);
  let gone = null;
  const q = new Promise(r => { gone = r; });
  const stop = gone;
  gone(one + 1);
  gone = null;
  assert.throws(() => gone(1), TypeError);
  // what gives the value can throw and settle it itself
  const fail = () => { throw new RangeError('no value'); };
  const r = new Promise(resolve => { resolve(fail()); });
  let inner;
  const s = new Promise(resolve => { inner = resolve; }), first = () => { inner(one + 2); return one + 3; };
  inner(first());
  // other ways to call one
  const list = [ one + 3, 5 ];
  const t = new Promise(resolve => { resolve(...list); }), u = new Promise(resolve => { resolve.call(null, one + 4); }), v = new Promise((resolve, reject) => { reject.apply(undefined, list); }), w = new Promise(resolve => { [ one + 5, 7 ].forEach(resolve); });
  const x = new Promise(resolve => { hidden.keep.push(resolve); resolve(one + 6); hidden.call(resolve, 0); }), y = new Promise(resolve => { hidden.keep.push(resolve); hidden.call(resolve, one + 7); resolve(0); });
  await states([ p, q, r, s, t, u, v, w, x, y ], [ [ 'ok', 1 ], [ 'ok', 2 ], [ 'no', 'RangeError' ], [ 'ok', 3 ], [ 'ok', 4 ], [ 'ok', 5 ], [ 'no', 4 ], [ 'ok', 6 ], [ 'ok', 7 ], [ 'ok', 8 ] ], 'odd');
  assert(typeof stop === 'function' && hidden.keep.length === 2);
  const unhandled = [];
  process.on('unhandledRejection', why => { unhandled.push(why); });
  new Promise((resolve, reject) => { reject(one + 8); });
  new Promise((resolve, reject) => { resolve(one + 8); reject(0); });
  await new Promise(resolve => { setTimeout(resolve, 2); });
  same(unhandled, [ 9 ], 'unhandled');
};

const executors = async () => {
  // what runs at once: its this, what it throws, and that a try around it goes on
  const seen = [], fail = k => { if (k > 0) throw new RangeError('fail ' + k); return k; };
  let kept, held;
  const a = new Promise(function (resolve) { seen.push(this === undefined, arguments.length); resolve(one); });
  const b = new Promise(resolve => { kept = resolve; fail(one); });
  const c = new Promise((resolve, reject) => { held = reject; resolve(one + 1); fail(one); });
  const d = new Promise(() => { fail(one + 1); });
  kept(0);
  held(0);
  for (let i = 0; i < 300; i++) {
    try {
      new Promise(resolve => { resolve(i); });
      new Promise(() => { fail(one); }).catch(() => {});
      fail(i % 3);
      seen.push(i % 3);
    } catch (e) { if (i > 294) seen.push(e.message); }
  }
  const e = new Promise(resolve => { resolve(new Promise(() => { throw one + 2; })); });
  const f = new Promise(fail), g = new Promise(hidden.self);
  same(seen.filter((x, i) => i < 4 || i > 99), [ true, 2, 0, 0, 0, 'fail 1', 'fail 2', 0, 'fail 1', 'fail 2' ], 'executors');
  await states([ a, b, c, d, e, g ], [ [ 'ok', 1 ], [ 'no', 'RangeError' ], [ 'ok', 2 ], [ 'no', 'RangeError' ], [ 'no', 3 ], [ 'ok', true ] ], 'thrown');
  assert(await Promise.race([ f, null ]) === null);
};

values().then(thenables).then(later).then(odd).then(executors).then(() => console.log('ok'), e => { console.log(e); process.exit(1); });
