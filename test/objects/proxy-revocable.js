
// Proxy.revocable: what it gives, revoking, functions of a program that take part
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const thrown = f => { try { return f(); } catch (e) { return e.name; } };

{
  const r = Proxy.revocable({ a: 1 }, {});
  check('result', Object.keys(r).join() + (Object.getPrototypeOf(r) === Object.prototype), 'proxy,revoketrue');
  check('revoke', r.revoke.name + r.revoke.length + typeof r.revoke + thrown(() => new r.revoke()), '0functionTypeError');
  check('proxy', r.proxy.a, 1);
  check('revoked', r.revoke(), undefined);
  check('again', r.revoke(), undefined);
  check('afterwards', thrown(() => r.proxy.a) + typeof r.proxy, 'TypeErrorobject');
}

{
  const traps = {
    get: (t, k) => t.values[k], set(t, k, v) { t.values[k] = v; t.sets++; return true; }, has: (t, k) => k in t.values, deleteProperty: (t, k) => delete t.values[k], ownKeys: t => Reflect.ownKeys(t.values),
    getOwnPropertyDescriptor: (t, k) => Reflect.getOwnPropertyDescriptor(t.values, k), defineProperty: () => false, getPrototypeOf: t => Reflect.getPrototypeOf(t.values), setPrototypeOf: () => false
  };
  const make = values => {
    const state = { values, sets: 0, revoke: null }, { proxy, revoke } = Proxy.revocable(state, traps);
    state.revoke = revoke;
    return [ proxy, state ];
  };
  const [ first, state ] = make(unknown({ a: 1, b: 2 })), [ second ] = make(unknown([ 1, 2 ])), p = unknown(first);
  p.c = 5;
  delete p.a;
  check('through traps', [ p.a, p.b, p.c, Object.keys(p), 'a' in p, state.sets ].join(), ',2,5,b,c,false,1');
  state.revoke();
  state.revoke();
  for (const f of [ () => p.b, () => { p.b = 1; }, () => 'b' in p, () => delete p.b, () => Object.keys(p), () => Object.getPrototypeOf(p), () => JSON.stringify(p), () => Array.isArray(p) ]) check(String(f), thrown(f), 'TypeError');
  check('the other one', second.length + second[1], 4);
  check('what was written', state.values.b + state.values.c + state.sets, 8);
}

{
  // given on, called by others, replaced
  const all = [ 1, 2, 3 ].map(n => Proxy.revocable({ n }, { get: (t, k) => k === 'n' ? t.n * 2 : undefined }));
  const sum = () => all.reduce((r, { proxy }) => r + proxy.n, 0);
  check('sum', sum(), 12);
  all.map(x => x.revoke).forEach(f => f());
  check('all revoked', thrown(sum), 'TypeError');
  const { revocable } = Proxy, { proxy, revoke } = revocable({}, unknown({ get: () => 'unknown' }));
  check('unknown handler', proxy.x, 'unknown');
  revoke();
  check('unknown handler', thrown(() => proxy.x), 'TypeError');
  check('no objects', thrown(() => Proxy.revocable(1, {})) + thrown(() => Proxy.revocable({}, unknown(null))), 'TypeErrorTypeError');
  const own = Proxy.revocable;
  Proxy.revocable = (t, h) => ({ ...own(t, h), mine: true });
  check('replaced', Proxy.revocable({}, {}).mine, true);
  Proxy.revocable = own;
  check('put back', Proxy.revocable({}, {}).mine, undefined);
}
console.log('fine');
