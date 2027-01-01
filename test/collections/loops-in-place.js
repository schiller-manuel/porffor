// loops and patterns over maps, sets, arrays and typed arrays of a known type, and over what their keys(), values() and
// entries() give
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
const text = v => typeof v === 'string' ? '"' + v + '"' : typeof v === 'bigint' ? v + 'n' : Object.is(v, -0) ? '-0' :
  Array.isArray(v) ? '[' + v.map(text).join(' ') + ']' : typeof v === 'object' && v !== null ? '{' + Object.keys(v) + '}' : String(v);
const eq = (name, actual, expected) => check(name, text(actual), expected);
const failure = f => { try { f(); } catch (e) { return e.name; } return 'nothing'; };
const three = Math.random() < 2 ? 3 : 0;

const mapOf = n => { const m = new Map(); for (let i = 0; i < n; i++) m.set('k' + i, i / 2); return m; };
const setOf = n => { const s = new Set(); for (let i = 0; i < n; i++) s.add(i * 10); return s; };
const listOf = n => { const l = []; for (let i = 0; i < n; i++) l.push(i + 0.5); return l; };
const bytesOf = n => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = 253 + i; return b; };

// each kind on its own
{
  const m = mapOf(three), s = setOf(three), l = listOf(three), b = bytesOf(three), out = [];
  for (const [ k, v ] of m) out.push(k, v);
  for (const k of m.keys()) out.push(k);
  for (const v of m.values()) out.push(v);
  for (const e of m.entries()) out.push(e);
  eq('map', out, '["k0" 0 "k1" 0.5 "k2" 1 "k0" "k1" "k2" 0 0.5 1 ["k0" 0] ["k1" 0.5] ["k2" 1]]');
  out.length = 0;
  for (const v of s) out.push(v);
  for (const v of s.keys()) out.push(v);
  for (const v of s.values()) out.push(v);
  for (const [ a, b ] of s.entries()) out.push(a, b);
  eq('set', out, '[0 10 20 0 10 20 0 10 20 0 0 10 10 20 20]');
  out.length = 0;
  for (const i of l.keys()) out.push(i);
  for (const v of l.values()) out.push(v);
  for (const [ i, v ] of l.entries()) out.push(i, v);
  for (const [ , v ] of l.entries()) out.push(v);
  for (const e of l.entries()) out.push(e);
  eq('array', out, '[0 1 2 0.5 1.5 2.5 0 0.5 1 1.5 2 2.5 0.5 1.5 2.5 [0 0.5] [1 1.5] [2 2.5]]');
  out.length = 0;
  for (const v of b) out.push(v);
  for (const i of b.keys()) out.push(i);
  for (const v of b.values()) out.push(v);
  for (const [ i, v ] of b.entries()) out.push(i, v);
  for (const e of b.entries()) out.push(e);
  eq('typed array', out, '[253 254 255 0 1 2 253 254 255 0 253 1 254 2 255 [0 253] [1 254] [2 255]]');
}

// what typed arrays hold
{
  const sum = a => { let r = 0; for (const v of a) r += v; for (const [ i, v ] of a.entries()) r += i * v; return r; };
  const fill = a => { for (let i = 0; i < a.length; i++) a[i] = 1000.75 * i - 100; return a; };
  const got = [
    sum(fill(new Int8Array(three))), sum(fill(new Uint8Array(three))), sum(fill(new Uint8ClampedArray(three))), sum(fill(new Int16Array(three))), sum(fill(new Uint16Array(three))),
    sum(fill(new Int32Array(three))), sum(fill(new Uint32Array(three))), sum(fill(new Float32Array(three))), sum(fill(new Float64Array(three)))
  ];
  eq('sums', got, '[-21 747 1275 7403 72939 7403 4294974699 7406 7406]');
  let big = 0n;
  const wide = new BigInt64Array(three).fill(-5n);
  for (const v of wide) big += v;
  for (const [ i, v ] of wide.entries()) big += v * BigInt(i);
  check('BigInt64Array', big, -30n);
  const odd = new Float64Array([ NaN, -0, Infinity ]), seen = [];
  for (const v of odd) seen.push(v);
  eq('odd numbers', seen, '[NaN -0 Infinity]');
}

// views that change their length, and one whose buffer goes away
{
  const buffer = new ArrayBuffer(three + 1, { maxByteLength: 16 }), all = new Uint8Array(buffer), two = new Uint8Array(buffer, 1, 2), seen = [];
  for (const i of all.keys()) { seen.push(i); if (i === 1) buffer.resize(6); }
  for (const v of all) { seen.push(v); if (seen.length === 8) buffer.resize(3); }
  eq('resized', seen, '[0 1 2 3 4 5 0 0 0]');
  check('out of bounds', failure(() => { for (const v of two) { seen.push(v); buffer.resize(2); } }), 'TypeError');
  check('out of bounds from the start', failure(() => { for (const v of two.values()) seen.push(v); }), 'TypeError');
  check('in a pattern', failure(() => { const [ a ] = two; seen.push(a); }), 'TypeError');
  check('steps before that', seen.length, 10);
  const gone = new Int16Array(three);
  let steps = 0;
  check('detached', failure(() => { for (const v of gone) { steps++; gone.buffer.transfer(); } }), 'TypeError');
  check('detached after', steps, 1);
}

// lists and tables that change under the loop
{
  const m = mapOf(three), seen = [];
  for (const [ k, v ] of m) { seen.push(v); if (v === 0.5) m.delete(k); if (seen.length < 40) m.set('n' + seen.length, seen.length); }
  check('steps over a growing map', seen.length, 42);
  check('what is left', m.size, 41);
  const s = setOf(20), kept = [];
  for (const v of s) { kept.push(v); for (let i = 0; i < 15; i++) s.delete(v + i * 10); if (v === 150) s.add(5).add(6); }
  eq('set', kept, '[0 150 5 6]');
  const again = setOf(three);
  let n = 0;
  for (const v of again) { again.delete(v); if (n++ < 30) again.add(v); }
  check('taken out and put back', n + ' ' + again.size, '33 0');
  const l = listOf(three), items = [];
  for (const [ i, v ] of l.entries()) { items.push(v); if (i < 2) l.push(9); if (i === 3) l.length = 2; }
  eq('array', items, '[0.5 1.5 2.5 9]');
}

// patterns
{
  const m = mapOf(three), s = setOf(three), b = bytesOf(three);
  const [ [ k, v ], second, , fourth = 'none' ] = m;
  eq('map', [ k, v, second, fourth ], '["k0" 0 ["k1" 0.5] "none"]');
  const [ first, ...others ] = m.values();
  eq('rest of values', [ first, others ], '[0 [0.5 1]]');
  const [ a, , c, d, ...none ] = s;
  eq('set', [ a, c, d, none ], '[0 20 undefined []]');
  const [ [ i, x ], ...pairs ] = b.entries();
  eq('typed array', [ i, x, pairs ], '[0 253 [[1 254] [2 255]]]');
  let p, q;
  [ p, ...[ q ] ] = s.keys();
  eq('assigned', [ p, q ], '[0 10]');
  const swap = ([ x, y ]) => [ y, x ];
  eq('parameter', swap(m.keys()), '["k1" "k0"]');
  eq('parameter, set', swap(new Set([ three, 'b' ])), '["b" 3]');
}
// one at its end stays there
{
  const m = mapOf(0), s = setOf(0), b = new Uint8Array(new ArrayBuffer(0, { maxByteLength: 8 }));
  const [ a = m.set('late', 1).size, c, ...rest ] = m.values();
  eq('map', [ a, c, rest ], '[1 undefined []]');
  const [ d = s.add(1).size, e = 'nothing', ...more ] = s;
  eq('set', [ d, e, more ], '[1 "nothing" []]');
  const [ f = b.buffer.resize(4), g, ...last ] = b;
  eq('typed array', [ f, g, last ], '[undefined undefined []]');
}

// more than one kind in the same place, nothing at all, and what has no such method
{
  const m = mapOf(three), s = setOf(three), l = listOf(three), b = bytesOf(three);
  const values = n => { const out = []; for (const v of (n === 0 ? m : n === 1 ? s : n === 2 ? l : b).values()) out.push(v); return out; };
  const entries = n => { const out = []; for (const [ k, v ] of (n === 0 ? m : n === 1 ? s : n === 2 ? l : b).entries()) out.push(k, v); return out; };
  const own = n => { const out = []; for (const v of n === 0 ? m : n === 1 ? s : n === 2 ? l : b) out.push(v); return out; };
  const two = n => { const out = [], names = []; for (let i = 0; i < three; i++) names.push('n' + i); for (const [ i, v ] of (n ? names : b).entries()) out.push(i, v); return out; };
  eq('values', [ 0, 1, 2, 3 ].map(n => values(n)), '[[0 0.5 1] [0 10 20] [0.5 1.5 2.5] [253 254 255]]');
  eq('entries', [ 0, 1, 2, 3 ].map(n => entries(n)), '[["k0" 0 "k1" 0.5 "k2" 1] [0 0 10 10 20 20] [0 0.5 1 1.5 2 2.5] [0 253 1 254 2 255]]');
  eq('own', [ 0, 1, 2, 3 ].map(n => own(n)), '[[["k0" 0] ["k1" 0.5] ["k2" 1]] [0 10 20] [0.5 1.5 2.5] [253 254 255]]');
  eq('two kinds', [ two(three - 2), two(three - 3) ], '[[0 "n0" 1 "n1" 2 "n2"] [0 253 1 254 2 255]]');
  const maybe = n => { let r = 0; for (const v of (n ? m : undefined).values()) r += v; return r; };
  check('something', maybe(1), 1.5);
  check('nothing', failure(() => maybe(0)), 'TypeError');
  const either = n => { let r = 0; for (const v of n ? s : null) r += v; return r; };
  check('some set', either(1), 30);
  check('no set', failure(() => either(0)), 'TypeError');
  let n = 0;
  for (const [ k, v ] of new Map()) n++;
  for (const v of new Set().values()) n++;
  for (const [ i, v ] of [].entries()) n++;
  for (const v of new Uint8Array(0)) n++;
  check('empty ones', n, 0);
  for (const [] of m) n++;
  for (const [] of l.entries()) n++;
  check('empty patterns', n, 6);
  for (const [ [] ] of m) n++;
  check('text in an empty pattern', n, 9);
  check('numbers in an empty pattern', failure(() => { for (const [ , [] ] of m) n++; }), 'TypeError');
}

// ways out, loops in loops, closures
{
  const m = mapOf(5), s = setOf(5), seen = [];
  const find = want => { for (const [ k, v ] of m.entries()) if (v === want) return k; return 'none'; };
  eq('return', [ find(1), find(9) ], '["k2" "none"]');
  outer: for (const a of s) {
    for (const [ k, v ] of m) {
      if (v > 1) continue outer;
      if (a > 20) break outer;
      seen.push(a + v);
    }
  }
  eq('labels', seen, '[0 0.5 1 10 10.5 11 20 20.5 21]');
  let caught = '';
  try { for (const k of m.keys()) if (k === 'k3') throw k; } catch (e) { caught = e; }
  check('throw', caught, 'k3');
  let pairs = 0;
  for (const a of s.values()) for (const b of s.values()) if (a < b) pairs++;
  check('the same set twice', pairs, 10);
  const later = [];
  for (let [ k, v ] of m) { later.push(() => k + v); v++; }
  eq('closures', later.map(f => f()), '["k01" "k11.5" "k22" "k32.5" "k43"]');
}

// left open over a yield or an await
function* each(m, s) { for (const [ k, v ] of m) for (const x of s.values()) yield k + v + x; }
const total = async (b, l) => { let r = 0; for (const [ i, v ] of b.entries()) for (const x of l) r += await (i * v + x); return r; };
{
  const m = mapOf(2), s = setOf(2), it = each(m, s), out = [ it.next().value ];
  m.set('more', 1);
  s.delete(10);
  out.push(...it);
  eq('generator', out, '["k000" "k10.50" "more10"]');
}
total(bytesOf(three), listOf(three)).then(r => {
  check('async', r, 3 * (254 + 510) + 3 * 4.5);
  console.log('ok');
});
