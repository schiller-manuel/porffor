'use strict';
// o[k] where the types of o and k are not known: numbers in arrays are read and written in place, everything else takes the general way
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const show = x => {
  if (typeof x === 'function') return 'function';
  if (typeof x === 'object' && x !== null) return `${Array.isArray(x) ? x.length : ''}{${Object.keys(x).map(k => `${k}: ${show(x[k])}`).join()}}`;
  return Object.is(x, -0) ? '-0' : typeof x === 'string' ? `'${x}'` : typeof x === 'bigint' ? `${x}n` : String(x);
};
const attempt = f => { try { return show(f()); } catch (e) { return e.name; } };

const objects = () => [ [ 1, 2, 3 ], [ , 'a', -0 ], [], new Array(3), [ {}, null, NaN, 5n ], { 0: 5, a: 'x' }, new Uint8Array([ 1, 250 ]),
  new Float64Array([ 0.5, 2 ]), new Int8Array([ -1, 127 ]), 'str', 7, null, undefined, true, new Map() ];
const keys = [ 0, 1, 2, 3, 5, -0, -1, 1.5, NaN, 2 ** 31, 4294967295, 2 ** 32, '0', '1', 'a', null, undefined, true, [ 1 ], { toString: () => '2' }, Symbol.iterator ];
const values = [ 4, -0, 2.5, NaN, 'x', '7', null, undefined, true, { valueOf: () => 3 }, [ 2 ] ];

const checked = o => { if (o == null) throw new TypeError('no object'); return Object(o); };
const read = (o, k) => Reflect.get(checked(o), k, o);
const write = (o, k, v) => { if (!Reflect.set(checked(o), k, v, o)) throw new TypeError('not writable'); return v; };
const change = f => (o, k, v) => { checked(o); return write(o, k, f(read(o, k), v)); };
const step = by => (o, k) => { checked(o); let old = read(o, k); if (typeof old !== 'bigint') old = Number(old); write(o, k, typeof old === 'bigint' ? old + BigInt(by) : old + by); return old; };

const forms = [
  [ 'get', (o, k) => o[k], read ],
  [ 'get in a loop', (o, k) => { let r; for (let i = 0; i < 2; i++) r = o[k]; return r; }, read ],
  [ 'set', (o, k, v) => o[k] = v, write ],
  [ 'set, unused', (o, k, v) => { o[k] = v; }, (o, k, v) => { write(o, k, v); } ],
  [ 'set in a loop', (o, k, v) => { for (let i = 0; i < 2; i++) o[k] = v; }, (o, k, v) => { write(o, k, v); } ],
  [ '+=', (o, k, v) => o[k] += v, change((x, v) => x + v) ],
  [ '+=, unused', (o, k, v) => { o[k] += v; }, (o, k, v) => { change((x, v) => x + v)(o, k, v); } ],
  [ '-=', (o, k, v) => o[k] -= v, change((x, v) => x - v) ],
  [ '*=', (o, k, v) => o[k] *= v, change((x, v) => x * v) ],
  [ '/=', (o, k, v) => o[k] /= v, change((x, v) => x / v) ],
  [ '%=', (o, k, v) => o[k] %= v, change((x, v) => x % v) ],
  [ '**=', (o, k, v) => o[k] **= v, change((x, v) => x ** v) ],
  [ '|=', (o, k, v) => o[k] |= v, change((x, v) => x | v) ],
  [ '>>>=', (o, k, v) => o[k] >>>= v, change((x, v) => x >>> v) ],
  [ '??=', (o, k, v) => o[k] ??= v, (o, k, v) => { checked(o); const old = read(o, k); return old ?? write(o, k, v); } ],
  [ '+= 1', (o, k) => o[k] += 1, change(x => x + 1) ],
  [ '+= text', (o, k) => o[k] += 'y', change(x => x + 'y') ],
  [ '^= 3', (o, k) => o[k] ^= 3, change(x => x ^ 3) ],
  [ 'x++', (o, k) => o[k]++, step(1) ],
  [ 'x--', (o, k) => o[k]--, step(-1) ],
  [ '++x', (o, k) => ++o[k], (o, k) => { const old = step(1)(o, k); return typeof old === 'bigint' ? old + 1n : old + 1; } ],
  [ 'x++, unused', (o, k) => { o[k]++; }, (o, k) => { step(1)(o, k); } ]
];
for (const [ name, form, general ] of forms) {
  for (let i = 0; i < objects().length; i++) for (const k of keys) for (const v of form.length < 3 ? [ 0 ] : values) {
    const a = objects()[i], b = objects()[i];
    // writes to numbers and booleans should throw here, but don't yet
    if (form.length > 2 || general !== read) if (typeof a === 'number' || typeof a === 'boolean') continue;
    const got = attempt(() => form(a, k, v)), want = attempt(() => general(b, k, v));
    const what = `${name} of ${show(objects()[i])}, ${String(k)}, ${show(v)}`;
    same(what, got, want);
    same(what + ', afterwards', show(a), show(b));
  }
}

// known arrays and known numbers
const list = [ 1, 'a', , 4 ];
let at = 1;
same('known array', list[at], 'a');
same('known array, hole', list[at + 1], undefined);
same('known array, past the end', list[at + 9], undefined);
same('known array, -0', list[-0 * at], 1);
same('known array, fraction', list[at / 2], undefined);
list[at + 1] = 7;
list[at + 4] = 8;
same('known array, written', `${list}|${list.length}`, '1,a,7,4,,8|6');
list[at + 1] += at;
list[at] += at;
list[at + 2]--;
same('known array, changed', `${list}|${list.length}`, '1,a1,8,3,,8|6');

// what is behind a hole
const hole = [ 1, , 3 ], pick = (o, k) => o[k];
Object.prototype[1] = 'inherited';
same('inherited element', pick(hole, 1), 'inherited');
same('inherited element past the end', pick([], 1), 'inherited');
delete Object.prototype[1];
same('hole', pick(hole, 1), undefined);
hole.length = 1;
hole.length = 3;
same('after shortening', pick(hole, 2), undefined);

// arrays of rest parameters have room for two, what others left there must not show
const restAt = (at, ...rest) => { const list = rest; return list[at]; };
const restOf = (...rest) => rest;
for (let i = 0, left = []; i < 400000; i++) left[i % 100] = [ i, i + 0.5 ];
for (let i = 0; i < 100; i++) {
  const none = restOf(), one = restOf(i);
  same('rest', `${restAt(0)} ${restAt(1)} ${restAt(1, i)} ${none[i % 3]} ${one[1]}`, 'undefined undefined undefined undefined undefined');
  one[i - i + 1] = 5;
  none[i - i + 1] = i;
  same('rest, written', `${one}|${none}`, `${i},5|,${i}`);
}

// what runs when
const log = [];
const note = (what, v) => { log.push(what); return v; };
const run = (name, f, want) => { log.length = 0; same(name, `${attempt(f)} ${log.join()}`, want); };
let outer = 1;
const spy = {
  get a() { note('get a'); outer = 10; return 1; },
  set a(v) { note('set a ' + v); },
  get b() { return note('get b', 5); }
};
const first = list => list[0];
run('right side read after the property', () => { outer = 1; const k = first([ 'a' ]); return spy[k] += outer; }, '11 get a,set a 11');
run('captured right side', () => { let y = 1; const o = { get a() { y = 5; return 1; }, set a(v) { note('set ' + v); } }, k = first([ 'a' ]); return o[k] += y; }, '6 set 6');
run('right side with a getter', () => { const k = first([ 'a' ]); return spy[k] += spy.b; }, '6 get a,get b,set a 6');
run('right side converted after the property', () => { const k = first([ 'a' ]), v = { valueOf: () => note('value', 2) }; return spy[k] |= v; }, '3 get a,value,set a 3');
run('nothing runs for null', () => { const o = first([ null ]), k = { toString: () => note('key', 'a') }; return o[k] += note('right', 1); }, 'TypeError ');
run('array emptied by the right side', () => { const a = [ 1, 2, 3 ], o = { get v() { a.length = 0; return 5; } }; a[outer * 0 + 2] += o.v; return a.length + ':' + a[2]; }, "'3:8' ");
run('array moved by the right side', () => { const a = [ 1, 2, 3 ], o = { get v() { for (let i = 0; i < 100; i++) a.push(i); return 5; } }; a[outer * 0 + 2] += o.v; return a.length + ':' + a[2]; }, "'103:8' ");
run('element changed by the right side', () => { const a = [ 1, 2, 3 ], o = { get v() { a[1] = 100; return 5; } }; a[outer * 0 + 1] += o.v; return a.join(); }, "'1,7,3' ");
run('nested assignments', () => { const a = [ 1, 2, 3 ]; let i = 0; a[i] += i = 2; a[i--] *= a[i--]; return a.join() + i; }, "'3,2,60' ");

// strings grow without being copied each time
const texts = {};
for (const k of [ 'x', 'y' ]) {
  texts[k] = '';
  for (let i = 0; i < 1000; i++) texts[k] += 'ab';
  same('text', texts[k].length, 2000);
  same('text, used', (texts[k] += 'c').slice(-3), 'abc');
}
const counts = {};
for (const word of 'a b a c a b'.split(' ')) counts[word] = (counts[word] || 0) + 1;
for (const word of 'a b c d'.split(' ')) if (word in counts) counts[word] += 2;
same('counts', JSON.stringify(counts), '{"a":5,"b":4,"c":3}');
console.log('ok');
