// the iterators of lists, maps, sets and texts, fetched and stepped by hand like compiled for-of loops and spreads do
const n = process.argv.length > 5 ? 2 : 1, S = Symbol.iterator;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
class P { constructor(x) { this.x = x; } }
const points = k => { const l = []; for (let i = 0; i < k; i++) l.push(new P(i * n)); return l; };
const values = function (o) {
  const s = typeof Symbol === 'function' && Symbol.iterator, m = s && o[s];
  let i = 0;
  if (m) return m.call(o);
  if (o && typeof o.length === 'number') return { next: function () { if (o && i >= o.length) o = void 0; return { value: o && o[i++], done: !o }; } };
  throw new TypeError(s ? 'Object is not iterable.' : 'Symbol.iterator is not defined.');
};
const read = function (o, count) {
  let m = typeof Symbol === 'function' && o[Symbol.iterator];
  if (!m) return o;
  const i = m.call(o), list = [];
  let r, e;
  try { while ((count === void 0 || count-- > 0) && !(r = i.next()).done) list.push(r.value); }
  catch (error) { e = { error }; }
  finally { try { if (r && !r.done && (m = i['return'])) m.call(i); } finally { if (e) throw e.error; } }
  return list;
};
const sum = l => { let r = 0, v, s, stop; try { for (v = values(l), s = v.next(); !s.done; s = v.next()) r += s.value.x; } finally { if (s && !s.done && (stop = v.return)) stop.call(v); } return r; };

test('lists', '6 0,0 1,2 2', () => [ sum(points(4)) + ' ' + sum([]), read(points(3), 2).map(p => p.x).join(' '), read([ n, 'x' ]).length + ' ' + read(points(3), 2).length ]);
test('the function itself', 'true true true true values 0,true true entries,true true values', () => {
  const l = points(1), m = new Map(), s = new Set();
  return [ [ l[S] === l.values, l[S] === [][S], l[S] === Array.prototype.values, typeof l[S] === 'function', l[S].name, l[S].length ].join(' '), [ m[S] === m.entries, m[S] !== m.values, m[S].name ].join(' '), [ s[S] === s.values, s[S] === s.keys, s[S].name ].join(' ') ];
});
test('maps and sets', '1a2b,3,k1 k2', () => {
  const m = new Map([ [ n, 'a' ], [ 2, 'b' ] ]), s = new Set(points(3));
  let r = '';
  for (let v = values(m), x = v.next(); !x.done; x = v.next()) r += x.value[0] + x.value[1];
  let keys = '';
  for (let v = new Map([ [ 'k1', 1 ], [ 'k2', 2 ] ]).keys(), x = v.next(); !x.done; x = v.next()) keys += (keys && ' ') + x.value;
  return [ r, sum(s), keys ];
});
test('texts', 'a|\u{1F600}|b|,2,3', () => {
  let r = '';
  for (let v = values([ '', 'a\u{1F600}b', 'x' ][n]), x = v.next(); !x.done; x = v.next()) r += x.value + '|';
  return [ r, read('ab').length, read('abc' + n, 3).length ];
});
test('other things', '0 1 2,TypeError,own', () => {
  const like = { length: 3, 0: 0, 1: 1, 2: 2 }, own = { [S]() { let k = 0; return { next: () => ({ value: 'own', done: k++ > 0 }) }; } };
  const all = o => { const r = []; for (let v = values(o), x = v.next(); !x.done; x = v.next()) r.push(x.value); return r.join(' '); };
  let e;
  try { all({ a: n }); } catch (x) { e = x.constructor.name; }
  return [ all(like), e, all(own) ];
});
test('lists of several kinds', '1 a true x', () => {
  const l = [ [ n ], [ 'a' ], [ true ], new Set([ 'x' ]) ];
  return l.map(o => read(o)[0]).join(' ');
});
test('changed while it is stepped', '0 1 2 3 9,0 1,0', () => {
  const run = (l, change) => { const v = l[S](), r = []; for (let s = v.next(), k = 0; !s.done; s = v.next()) { r.push(s.value); if (k++ === 0) change(l); } return r.join(' '); };
  return [ run([ 0, n, 2, 3 ], l => l.push(9)), run([ 0, n, 2, 3 ], l => { l.length = 2; }), run([ 0, n ], l => { l.length = 0; }) ];
});
test('after the end', 'true true true', () => {
  const l = [ n ], v = l[S]();
  v.next();
  const a = v.next().done;
  l.push(2);
  const b = v.next();
  return [ a, b.done, b.value === undefined ].join(' ');
});
test('holes', 'undefined 1', () => {
  const l = [ , n ], v = l[S](), a = v.next(), b = v.next();
  return `${a.value} ${b.value}`;
});
test('two at once', '0 1 0 2 3', () => {
  const l = [ 0, n, 2, 3 ], a = l[S](), b = l[S](), r = [ a.next().value, a.next().value, b.next().value, a.next().value, a.next().value ];
  return r.join(' ');
});
test('what they are', '[object Array Iterator] true undefined undefined false,[object Map Iterator] [object Set Iterator] [object String Iterator]', () => {
  const v = points(1)[S](), tag = x => Object.prototype.toString.call(x);
  return [ [ tag(v), v[S]() === v, String(v.return), String(v.throw), 'return' in v ].join(' '), [ new Map(), new Set(), 'x' ].map(x => tag(x[S]())).join(' ') ];
});
test('given to others', '1 2,1 2,1,2 1', () => {
  const l = [ n, 2 ], v = l[S](), w = l[S]();
  w.next();
  return [ [ ...l[S]() ].join(' '), Array.from(v).join(' '), [ ...w ].length, new Set(l[S]()).size + ' ' + Math.min(...l[S]()) ];
});
test('with an own return', 'stopped 1', () => {
  const v = [ n, 2 ][S](), r = [];
  v.return = () => { r.push('stopped'); return {}; };
  for (const x of v) { r.push(x); break; }
  return r.reverse().join(' ');
});
test('a return of its own, asked for before', 'none mine,none given,none assigned,none inherited,none defined', () => {
  const stop = v => { const f = v.return; return f ? f.call(v) : 'none'; };
  const give = [ v => { v.return = () => 'mine'; }, v => { v[[ '', 'return' ][n]] = () => 'given'; }, v => { Object.assign(v, { return: () => 'assigned' }); },
    v => { Object.setPrototypeOf(v, { return: () => 'inherited' }); }, v => { Object.defineProperty(v, 'return', { value: () => 'defined' }); } ];
  return give.map(f => { const v = [ n, 2 ][S](), r = [ stop(v) ]; f(v); return r.concat(stop(v)).join(' '); });
});
test('typed lists', '3,7', () => {
  const b = new Uint8Array([ n, 2 ]), all = o => { let r = 0; for (let v = values(o), s = v.next(); !s.done; s = v.next()) r += s.value; return r; };
  return [ all(b), all(new Float64Array([ 3.5, 3.5 ])) ];
});
test('objects put in lists by them', '0 1 2 | 0 1', () => {
  const spread = (to, from) => { for (let i = 0, j = to.length; i < from.length; i++, j++) to[j] = from[i]; return to; };
  const l = spread(spread([], read(points(3))), read(points(2), 1)), m = spread([ new P(0) ], read(points(3), 2).slice(1));
  return l.slice(0, 3).map(p => p.x).join(' ') + ' | ' + m.map(p => p.x).join(' ');
});
process.exit(failed ? 1 : 0);
