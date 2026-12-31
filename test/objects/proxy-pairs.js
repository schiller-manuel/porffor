
// a target and its handler are chosen together: each trap only gets the targets it is made for, whichever way they come together
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const unknown = x => Math.random() > 2 ? null : x, never = () => Math.random() > 2;
const read = (p, k) => unknown(p)[unknown(k)];
const all = { set: () => true, deleteProperty: () => true, defineProperty: () => true, getOwnPropertyDescriptor: () => undefined, ownKeys: () => [], getPrototypeOf: () => null, setPrototypeOf: () => true };
// what a target is missing would be read from somewhere else
const one = { ...all, get: (t, k) => 'one ' + t.a + t.b + k, has: (t, k) => k === t.a };
const two = { ...all, get: (t, k) => 'two ' + t.length + t[0].a + k, has: (t, k) => k === 'two' };
const three = { ...all, get: (t, k) => 'three ' + t.c.d.toFixed(1) + k, has: () => false };

const lists = (base, list) => {
  const state = { a: base, b: 2 };
  let target = state, traps = one;
  if (list) { target = [ state ]; traps = two; }
  const { proxy, revoke } = Proxy.revocable(target, traps);
  return [ proxy, revoke, state ];
};
const [ p1, r1, s1 ] = lists('x', false), [ p2, r2, s2 ] = lists('y', true);
check('one', read(p1, 'k'), 'one x2k');
check('two', read(p2, 'k'), 'two 1yk');
s1.a = 'z';
s2.a = 'w';
check('one, changed', read(p1, 'k') + ('z' in unknown(p1)) + ('x' in unknown(p1)), 'one z2ktruefalse');
check('two, changed', read(p2, 'k') + ('two' in unknown(p2)), 'two 1wktrue');
r1();
check('revoked', (() => { try { return read(p1, 'k'); } catch (e) { return e.name; } })() + read(p2, 'k'), 'TypeErrortwo 1wk');

const ways = n => {
  let t, h;
  if (n === 0) { t = { a: 'p', b: 1 }; h = one; } else if (n === 1) { t = [ { a: 'q' } ]; h = two; } else { t = { c: { d: 3 } }; h = three; }
  return new Proxy(t, h);
};
check('three ways', [ 0, 1, 2 ].map(n => read(ways(n), 'k')).join(), 'one p1k,two 1qk,three 3.0k');

const chosen = n => new Proxy(n ? { a: 'r', b: 3 } : { c: { d: 4 } }, n ? one : three);
check('chosen one by one', read(chosen(1), 'k') + read(chosen(0), 'k'), 'one r3kthree 4.0k');

// they change places while a loop runs
const loops = () => {
  let t = { a: 's', b: 4 }, h = one, t2 = { c: { d: 5 } }, h2 = three;
  const l = [];
  for (let i = 0; i < 3; i++) {
    l.push(new Proxy(t, h));
    [ t, t2 ] = [ t2, t ];
    [ h, h2 ] = [ h2, h ];
  }
  return l;
};
check('in a loop', loops().map(p => read(p, 'k')).join(), 'one s4k,three 5.0k,one s4k');

// one of the two stays behind
const late = { ...all, get: (t, k) => 'late ' + (t.a ?? t.c.d) + k, has: () => true };
const lags = () => {
  let t = { a: 'u', b: 5 }, h = late;
  const l = [];
  for (let i = 0; i < 4; i++) {
    l.push(new Proxy(t, h));
    if (i === 1) t = { c: { d: 6 } }; else if (i === 2) { t = { a: 'v', b: 6 }; h = one; }
  }
  return l;
};
check('one stays', lags().map(p => read(p, 'k')).join(), 'late uk,late uk,late 6k,one v6k');

// other ways to call it
const pick = n => n ? [ { a: 'm', b: 7 }, one ] : [ { c: { d: 8 } }, three ];
const applied = (n, how) => {
  let t = { a: 'm', b: 7 }, h = one;
  if (!n) { t = { c: { d: 8 } }; h = three; }
  return how === 0 ? Proxy.revocable.call(h, t, h).proxy : how === 1 ? Reflect.apply(Proxy.revocable, t, [ t, h ]).proxy : how === 2 ? Proxy.revocable(...pick(n)).proxy
    : how === 3 ? Reflect.construct(Proxy, [ t, h ]) : how === 4 ? new Proxy(...pick(n)) : how === 5 ? new (Proxy.bind(null, t))(h) : (0, Proxy.revocable)(t, h, never(), 1).proxy;
};
for (let how = 0; how < 7; how++) check('way ' + how, read(applied(1, how), 'k') + read(applied(0, how), 'k'), 'one m7kthree 8.0k');

// a handler that leaves something to its target gives it away, the others keep theirs
const some = { get: (t, k) => 'some ' + t.e + k };
const part = n => {
  let t = { a: 'n', b: 9 }, h = one;
  if (!n) { t = { e: 10 }; h = some; }
  return new Proxy(t, h);
};
check('one leaves', read(part(1), 'k') + read(part(0), 'k') + Object.keys(unknown(part(0))) + Object.keys(unknown(part(1))), 'one n9ksome 10ke');
console.log('fine');
