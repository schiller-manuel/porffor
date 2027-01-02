// Array.from, spread, push of many and for...of over typed arrays step the usual lists in C, without iterators
const show = v => Array.isArray(v) ? '[' + Array.from({ length: v.length }, (_, i) => i in v ? show(v[i]) : '-').join(' ') + ']' :
  ArrayBuffer.isView(v) ? v.constructor.name + show(Array.prototype.slice.call(v)) : Object.is(v, -0) ? '-0' :
  typeof v === 'string' ? `'${v}'` : typeof v === 'bigint' ? `${v}n` : typeof v === 'object' && v ? '{' + Object.keys(v).map(k => `${k}:${show(v[k])}`).join(' ') + '}' : String(v);
let checks = 0;
const check = (name, got, want) => {
  checks++;
  if (show(got) !== want) throw new Error(`${name}: got ${show(got)}, want ${want}`);
};
const fails = (name, f, want) => {
  let got = 'nothing';
  try {
    f();
  } catch (e) {
    got = e instanceof Error ? e.name : show(e);
  }
  check(name, got, `'${want}'`);
};

const KINDS = [ Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Uint32Array, Int32Array, Float16Array, Float32Array, Float64Array ];
const pair = (x, i) => [ x, i ];
const letters = 'aé€😀\ud800b';
const holes = [ 1, , 'x', , ];
const map = new Map([ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ], [ 'd', 4 ] ]);
map.delete('b');
const set = new Set([ 5, 6, 7, 8 ]);
set.delete(5);
set.delete(8);
function* counter(n) { try { for (let i = 0; i < n; i++) yield i; } finally { log.push('end'); } }
let log = [];
const steps = (n, extra) => ({
  [Symbol.iterator]() {
    log.push('open');
    let i = 0;
    return { next() { log.push('next'); return { done: i === n, value: i++ }; }, return() { log.push('return'); return {}; }, ...extra };
  }
});
const logged = f => {
  log = [];
  let out;
  try {
    out = show(f());
  } catch (e) {
    out = String(e);
  }
  return out + ' ' + log.join();
};

// what each kind of source gives
for (const [ name, source, want, mapped ] of [
  [ 'array', () => [ 1, 'x', null, undefined ], `[1 'x' null undefined]`, `[[1 0] ['x' 1] [null 2] [undefined 3]]` ],
  [ 'holes', () => holes, `[1 undefined 'x' undefined]`, `[[1 0] [undefined 1] ['x' 2] [undefined 3]]` ],
  [ 'longer than its memory', () => { const a = [ 1 ]; a.length = 3; return a; }, '[1 undefined undefined]', '[[1 0] [undefined 1] [undefined 2]]' ],
  [ 'empty array', () => [], '[]', '[]' ],
  [ 'one-byte text', () => 'abé', `['a' 'b' 'é']`, `[['a' 0] ['b' 1] ['é' 2]]` ],
  [ 'two-byte text', () => letters, `['a' 'é' '€' '😀' '\ud800' 'b']`, `[['a' 0] ['é' 1] ['€' 2] ['😀' 3] ['\ud800' 4] ['b' 5]]` ],
  [ 'empty text', () => '', '[]', '[]' ],
  [ 'String object', () => new String('hi'), `['h' 'i']`, `[['h' 0] ['i' 1]]` ],
  [ 'map', () => map, `[['a' 1] ['c' 3] ['d' 4]]`, `[[['a' 1] 0] [['c' 3] 1] [['d' 4] 2]]` ],
  [ 'set', () => set, '[6 7]', '[[6 0] [7 1]]' ],
  [ 'empty map', () => new Map(), '[]', '[]' ],
  [ 'generator', () => counter(3), '[0 1 2]', '[[0 0] [1 1] [2 2]]' ],
  [ 'iterable', () => steps(2), '[0 1]', '[[0 0] [1 1]]' ],
  [ 'array.keys()', () => holes.keys(), '[0 1 2 3]', '[[0 0] [1 1] [2 2] [3 3]]' ],
  [ 'array.values()', () => holes.values(), `[1 undefined 'x' undefined]`, `[[1 0] [undefined 1] ['x' 2] [undefined 3]]` ],
  [ 'array.entries()', () => holes.entries(), `[[0 1] [1 undefined] [2 'x'] [3 undefined]]`, `[[[0 1] 0] [[1 undefined] 1] [[2 'x'] 2] [[3 undefined] 3]]` ],
  [ 'map.keys()', () => map.keys(), `['a' 'c' 'd']`, `[['a' 0] ['c' 1] ['d' 2]]` ],
  [ 'map.values()', () => map.values(), '[1 3 4]', '[[1 0] [3 1] [4 2]]' ],
  [ 'map.entries()', () => map.entries(), `[['a' 1] ['c' 3] ['d' 4]]`, `[[['a' 1] 0] [['c' 3] 1] [['d' 4] 2]]` ],
  [ 'set.values()', () => set.values(), '[6 7]', '[[6 0] [7 1]]' ],
  [ 'set.entries()', () => set.entries(), '[[6 6] [7 7]]', '[[[6 6] 0] [[7 7] 1]]' ],
  [ 'text iterator', () => letters[Symbol.iterator](), `['a' 'é' '€' '😀' '\ud800' 'b']`, `[['a' 0] ['é' 1] ['€' 2] ['😀' 3] ['\ud800' 4] ['b' 5]]` ],
  [ 'started iterator', () => { const it = map.keys(); it.next(); return it; }, `['c' 'd']`, `[['c' 0] ['d' 1]]` ],
  [ 'finished iterator', () => { const it = set.keys(); [ ...it ]; return it; }, '[]', '[]' ],
  [ 'arguments', () => (function () { return arguments; })(1, 'b'), `[1 'b']`, `[[1 0] ['b' 1]]` ],
  [ 'BigInts', () => new BigInt64Array([ 1n, -2n, 2n ** 62n ]), '[1n -2n 4611686018427387904n]', '[[1n 0] [-2n 1] [4611686018427387904n 2]]' ],
  [ 'large BigInts', () => new BigUint64Array([ -1n ]), '[18446744073709551615n]', '[[18446744073709551615n 0]]' ],
  [ 'typed.keys()', () => new Uint8Array(3).keys(), '[0 1 2]', '[[0 0] [1 1] [2 2]]' ],
  [ 'typed.values()', () => new Int16Array([ 9, -9 ]).values(), '[9 -9]', '[[9 0] [-9 1]]' ],
  [ 'typed.entries()', () => new Float32Array([ 0.5, -0 ]).entries(), '[[0 0.5] [1 -0]]', '[[[0 0.5] 0] [[1 -0] 1]]' ],
  ...KINDS.map(K => [ K.name, () => K.from([ 1, 200, -3, 0 ]), show([ ...K.from([ 1, 200, -3, 0 ]).toString().split(',').map(Number) ]), show([ ...K.from([ 1, 200, -3, 0 ]).toString().split(',').map(Number) ].map(pair)) ]),
  ...KINDS.map(K => [ `part of ${K.name}`, () => K.from([ 1, 2, 3, 4 ]).subarray(1, 3), '[2 3]', '[[2 0] [3 1]]' ]),
  ...KINDS.map(K => [ `empty ${K.name}`, () => new K(), '[]', '[]' ])
]) {
  check(`from ${name}`, Array.from(source()), want);
  check(`from ${name} and undefined`, Array.from(source(), undefined), want);
  check(`map ${name}`, Array.from(source(), pair), mapped);
  check(`map ${name} with this`, Array.from(source(), function (x, i) { return arguments.length === 2 && this.k === 9 ? [ x, i ] : 0; }, { k: 9 }), mapped);
  check(`spread ${name}`, [ ...source() ], want);
  check(`spread ${name} behind`, [ 0, ...source() ], want === '[]' ? '[0]' : '[0 ' + want.slice(1));
  check(`spread ${name} in between`, [ 0, ...source(), ...source(), 1 ], (want === '[]' ? '[0' : '[0 ' + want.slice(1, -1) + ' ' + want.slice(1, -1)) + ' 1]');
  const out = [ 0 ];
  check(`push ${name}`, out.push(...source()), String(out.length));
  check(`pushed ${name}`, out, want === '[]' ? '[0]' : '[0 ' + want.slice(1));
  check(`arguments from ${name}`, ((...all) => all)(...source()), want);
  check(`last arguments from ${name}`, ((first, ...rest) => rest)(0, ...source()), want);
  check(`loop over ${name}`, (() => { const all = []; for (const x of source()) all.push(x); return all; })(), want);
  const [ ...rest ] = source();
  check(`pattern ${name}`, rest, want);
}
check('nan and signs', Array.from(new Float64Array([ NaN, -0, Infinity, 1e-300, 1.5 ])).map(x => Object.is(x, -0) ? 'minus' : x).join(), `'NaN,minus,Infinity,1e-300,1.5'`);
check('half', [ ...new Float16Array([ 0.1, 70000, -0 ]) ], '[0.0999755859375 Infinity -0]');

// objects with a length
for (const [ name, source, want ] of [
  [ 'three', () => ({ length: 3 }), '[undefined undefined undefined]' ],
  [ 'none', () => ({ length: 0 }), '[]' ],
  [ 'text', () => ({ length: '2' }), '[undefined undefined]' ],
  [ 'fraction', () => ({ length: 2.9 }), '[undefined undefined]' ],
  [ 'negative', () => ({ length: -5 }), '[]' ],
  [ 'NaN', () => ({ length: NaN }), '[]' ],
  [ 'null', () => ({ length: null }), '[]' ],
  [ 'true', () => ({ length: true }), '[undefined]' ],
  [ 'object', () => ({ length: { valueOf: () => 2 } }), '[undefined undefined]' ],
  [ 'getter', () => ({ get length() { return 2; } }), '[undefined undefined]' ],
  [ 'elements', () => ({ length: 3, 0: 'a', 2: 'c', 3: 'd' }), `['a' undefined 'c']` ],
  [ 'elements before', () => ({ 1: 'b', length: 2 }), `[undefined 'b']` ],
  [ 'nothing', () => ({}), '[]' ],
  [ 'number', () => 5, '[]' ],
  [ 'boolean', () => true, '[]' ],
  [ 'function', () => (a, b) => a, '[undefined undefined]' ],
  [ 'instance', () => new (class { constructor() { this.length = 2; } get 1() { return 'one'; } })(), `[undefined 'one']` ],
  [ 'no prototype', () => Object.assign(Object.create(null), { length: 1 }), '[undefined]' ],
  [ 'inherited', () => Object.create({ length: 2, 0: 'p' }), `['p' undefined]` ],
  [ 'own iterator', () => ({ length: 5, [Symbol.iterator]: () => [ 7 ].values() }), '[7]' ],
  [ 'no own iterator', () => ({ length: 1, [Symbol.iterator]: undefined }), '[undefined]' ]
]) {
  check(`length ${name}`, Array.from(source()), want);
  check(`length ${name}, mapped`, Array.from(source(), (x, i) => i), '[' + Array.from({ length: want === '[]' ? 0 : want.split(' ').length }, (_, i) => i).join(' ') + ']');
  check(`length ${name}, passed on`, Array.from(source(), x => x), want);
}
check('many', Array.from({ length: 100000 }, (_, i) => i).reduce((a, b) => a + b), '4999950000');
check('many undefined', (a => [ a.length, a[0], a[99999], a[100000], 99999 in a, a.indexOf(undefined) ])(Array.from({ length: 100000 })), '[100000 undefined undefined undefined true 0]');
check('has elements', (a => [ 0 in a, 1 in a, 2 in a, a.length ])(Array.from({ length: 2 })), '[true true false 2]');
check('rows', Array.from({ length: 2 }, () => Array.from({ length: 2 }, () => 0)), '[[0 0] [0 0]]');
fails('too long', () => Array.from({ length: 2 ** 32 }), 'RangeError');
fails('too long, mapped', () => Array.from({ length: Infinity }, () => 0), 'RangeError');
fails('length is a symbol', () => Array.from({ length: Symbol() }), 'TypeError');
fails('length is a BigInt', () => Array.from({ length: 2n }), 'TypeError');
fails('null', () => Array.from(null), 'TypeError');
fails('undefined', () => Array.from(), 'TypeError');
fails('mapper is no function', () => Array.from([ 1 ], {}), 'TypeError');
fails('mapper is null', () => Array.from([ 1 ], null), 'TypeError');
fails('mapper is looked at first', () => Array.from(null, 5), 'TypeError');
fails('iterator is no function', () => Array.from({ [Symbol.iterator]: 5 }), 'TypeError');
fails('iterator is no object', () => Array.from({ [Symbol.iterator]: () => 5 }), 'TypeError');
fails('spread of nothing', () => [ ...undefined ], 'TypeError');
fails('spread of an object', () => [ ...{ length: 1 } ], 'TypeError');
fails('spread of a number', () => [].push(...5), 'TypeError');

// the mapper changes what is still to come
check('keys added', (o => Array.from(o, (x, i) => { o[i + 1] = i; return x; }))({ length: 3 }), '[undefined 0 1]');
check('getter added', (o => Array.from(o, (x, i) => { if (i === 0) Object.defineProperty(o, 2, { get: () => 'g' }); return x; }))({ length: 3 }), `[undefined undefined 'g']`);
check('prototype replaced', (o => Array.from(o, (x, i) => { if (i === 0) Object.setPrototypeOf(o, { 1: 'q' }); return x; }))({ length: 3 }), `[undefined 'q' undefined]`);
check('length changed', (o => Array.from(o, () => o.length = 9))({ length: 2 }), '[9 9]');
check('length adds keys', (() => { const o = { length: { valueOf() { o[1] = 'late'; return 2; } } }; return Array.from(o); })(), `[undefined 'late']`);
check('length replaces the prototype', (() => { const o = { length: { valueOf() { Object.setPrototypeOf(o, { 0: 'late' }); return 1; } } }; return Array.from(o); })(), `['late']`);
check('array grows', (a => Array.from(a, x => { if (a.length < 5) a.push(a.length); return x; }))([ 0, 1 ]), '[0 1 2 3 4]');
check('array shrinks', (a => Array.from(a, x => { a.length = 2; return x; }))([ 0, 1, 2, 3 ]), '[0 1]');
check('array element', (a => Array.from(a, (x, i) => { a[i + 1] = 'n'; if (i > 1) a.length = 0; return x; }))([ 0, 1, 2 ]), `[0 'n' 'n']`);
check('map grows', (m => Array.from(m, ([ k ]) => { if (m.size < 4) m.set(m.size, 0); return k; }))(new Map([ [ 'a', 0 ] ])), `['a' 1 2 3]`);
check('set shrinks', (s => Array.from(s, x => { s.delete(x + 1); return x; }))(new Set([ 1, 2, 3, 4 ])), '[1 3]');
check('set cleared', (s => Array.from(s, x => { s.clear(); if (x < 3) s.add(x + 1); return x; }))(new Set([ 1, 7 ])), '[1 2 3]');
check('bytes written', (b => Array.from(b, (x, i) => { b[i + 1] = x + 1; return x; }))(new Uint8Array(4)), '[0 1 2 3]');
const resizable = (n, most) => new Uint8Array(new ArrayBuffer(n, { maxByteLength: most }));
check('buffer grows', (b => Array.from(b, (x, i) => { if (i === 0) b.buffer.resize(4); return i; }))(resizable(2, 8)), '[0 1 2 3]');
check('buffer shrinks', (b => Array.from(b, (x, i) => { b.buffer.resize(3); return i; }))(resizable(6, 8)), '[0 1 2]');
fails('buffer goes', () => { const b = new Uint8Array(4); Array.from(b, () => structuredClone(b.buffer, { transfer: [ b.buffer ] })); }, 'TypeError');
fails('out of bounds', () => { const b = new Uint8Array(new ArrayBuffer(8, { maxByteLength: 8 }), 4, 4); Array.from(b, () => b.buffer.resize(5)); }, 'TypeError');
check('spread of a view that grew', (b => { b.buffer.resize(3); b[2] = 9; return [ ...b, ...b.keys() ]; })(resizable(1, 4)), '[0 0 9 0 1 2]');

const detached = K => { const x = new K(4); structuredClone(x.buffer, { transfer: [ x.buffer ] }); return x; };
for (const K of [ ...KINDS, BigInt64Array ]) {
  const gone = detached(K);
  fails(`detached ${K.name}, from`, () => Array.from(gone), 'TypeError');
  fails(`detached ${K.name}, mapped`, () => Array.from(gone, x => x), 'TypeError');
  fails(`detached ${K.name}, spread`, () => [ ...gone ], 'TypeError');
  fails(`detached ${K.name}, second spread`, () => [ 1, ...gone ], 'TypeError');
  fails(`detached ${K.name}, push`, () => [].push(...gone), 'TypeError');
  fails(`detached ${K.name}, call`, () => Math.max(...gone), 'TypeError');
  fails(`detached ${K.name}, loop`, () => { for (const x of gone) log.push(x); }, 'TypeError');
  fails(`detached ${K.name}, entries`, () => { for (const [ i, x ] of gone.entries()) log.push(i, x); }, 'TypeError');
  fails(`detached ${K.name}, set`, () => new Set(gone), 'TypeError');
}

// iterators are opened once, stepped in order and closed when the mapper throws
check('order', logged(() => Array.from(steps(2), x => { log.push('map' + x); return x; })), `'[0 1] open,next,map0,next,map1,next'`);
check('mapper throws', logged(() => Array.from(steps(2), x => { throw 'no'; })), `'no open,next,return'`);
check('return throws too', logged(() => Array.from(steps(2, { return() { log.push('r'); throw 'other'; } }), x => { throw 'no'; })), `'no open,next,r'`);
check('next throws', logged(() => Array.from(steps(2, { next() { throw 'next'; } }), x => x)), `'next open'`);
check('done throws', logged(() => Array.from(steps(2, { next: () => ({ get done() { throw 'done'; } }) }), x => x)), `'done open'`);
check('value throws', logged(() => Array.from(steps(2, { next: () => ({ done: false, get value() { throw 'value'; } }) }), x => x)), `'value open'`);
check('generator, mapper throws', logged(() => Array.from(counter(3), x => { throw 'no'; })), `'no end'`);
check('generator to its end', logged(() => Array.from(counter(1), x => x)), `'[0] end'`);
check('generator throws', logged(() => Array.from((function* () { yield 1; throw 'gen'; })(), x => x)), `'gen '`);
check('getters', logged(() => Array.from({ get [Symbol.iterator]() { log.push('get iterator'); return () => ({ get next() { log.push('get next'); let i = 0; return () => ({ get done() { log.push('done'); return i++ === 1; }, get value() { log.push('value'); return 5; } }); } }); } })), `'[5] get iterator,get next,done,value,done'`);
check('length and keys', logged(() => Array.from({ get length() { log.push('length'); return 2; }, get 0() { log.push('0'); return 'a'; }, get 1() { log.push('1'); return 'b'; } }, x => { log.push('map'); return x; })), `'['a' 'b'] length,0,map,1,map'`);
check('one iterator, two arrays', (it => [ Array.from(it, x => x), Array.from(it) ])(set.values()), '[[6 7] []]');
check('mapper throws, iterator goes on', (it => { try { Array.from(it, x => { throw x; }); } catch (e) { return [ e, ...it ]; } })([ 1, 2, 3 ].values()), '[1 2 3]');

// other constructors
class List extends Array { constructor(...x) { super(...x); this.args = x.length; } }
class Log { constructor(...x) { log.push('new' + x.length); } }
check('subclass', (l => [ l instanceof List, l.length, l.args, ...l ])(List.from([ 7, 8 ])), '[true 2 0 7 8]');
check('subclass, mapped', (l => [ l instanceof List, l.length, l.args, ...l ])(List.from({ length: 2 }, (_, i) => i)), '[true 2 1 0 1]');
check('constructor', logged(() => Array.from.call(Log, [ 7, 8 ], x => x * 2)), `'{0:14 1:16 length:2} new0'`);
check('constructor with a length', logged(() => Array.from.call(Log, { length: 1, 0: 5 })), `'{0:5 length:1} new1'`);
check('no constructor', Array.from.call({}, [ 7 ]), '[7]');
check('arrow', Array.from.call(() => 5, new Set([ 7 ])), '[7]');
check('no this', (0, Array.from)('ab'), `['a' 'b']`);
fails('cannot set', () => Array.from.call(function () { return Object.freeze({}); }, [ 1 ]), 'TypeError');
check('typed from typed', Int16Array.from(new Uint8Array([ 1, 255 ])), 'Int16Array[1 255]');

// push of many
check('push itself', (a => [ a.push(...a), a ])([ 1, 2, 3 ]), '[6 [1 2 3 1 2 3]]');
check('push of holes', (a => [ a.push(...holes), a ])([ , 1 ]), `[6 [- 1 1 undefined 'x' undefined]]`);
check('push behind a long length', (a => { a.length = 20; a.push(...[ 1, 2 ]); return [ a.length, a[20], a[21], 5 in a ]; })([ 0 ]), '[22 1 2 false]');
check('push many', (a => { for (let i = 0; i < 100; i++) a.push(...[ i, i, i ]); return [ a.length, a[299], a[0], a[150] ]; })([]), '[300 99 0 50]');
check('push texts and objects', (a => { a.push(...[ 'x', { a: 1 }, null ]); a.push(1, 'y', { b: 2 }); return a; })([]), `['x' {a:1} null 1 'y' {b:2}]`);
check('push nothing', (a => [ a.push(...[]), a.push(), a ])([ 5 ]), '[1 1 [5]]');
check('push onto an object', (o => [ Array.prototype.push.call(o, ...[ 'a', 'b' ]), o ])({ length: 1 }), `[3 {1:'a' 2:'b' length:3}]`);
fails('push onto a frozen one', () => Object.freeze([ 1 ]).push(...[ 1, 2 ]), 'TypeError');
check('push onto a fixed length', (a => { Object.defineProperty(a, 'length', { writable: false }); try { a.push(...[ 1, 2 ]); } catch (e) { return [ e.name, a.length ]; } })([ 9 ]), `['TypeError' 1]`);
check('push of nothing onto a fixed length', (a => { Object.defineProperty(a, 'length', { writable: false }); try { a.push(...[]); } catch (e) { return [ e.name, a.length ]; } })([ 9 ]), `['TypeError' 1]`);
check('greatest of many', Math.max(...new Uint16Array([ 3, 900, 7 ]), 5, ...set), '900');
check('new with many', new (class { constructor(...all) { this.all = all; } })(...set, ...'ab').all, `[6 7 'a' 'b']`);

// a set and a map of a typed array
check('set of bytes', new Set(new Uint8Array([ 3, 1, 3, 2, 1 ])).size, '3');
check('set of floats', [ ...new Set(new Float32Array([ -0, 0, NaN, NaN, 0.5 ])) ], '[0 NaN 0.5]');
check('map of entries', [ ...new Map(new Int8Array([ -1, 5 ]).entries()) ], '[[0 -1] [1 5]]');

// for...of over the parts of a typed array, with a known and an unknown type
const parts = list => {
  const all = [];
  for (const [ i, x ] of list.entries()) all.push(i, x);
  for (const i of list.keys()) all.push(i);
  for (const x of list.values()) all.push(x);
  for (const [ i ] of list.entries()) all.push(i);
  for (const [ , x ] of list.entries()) all.push(x);
  for (const [ i, x = 5 ] of list.entries()) all.push(i + ':' + x);
  for (const e of list.entries()) all.push(e);
  return all;
};
for (const K of KINDS) check(`parts of ${K.name}`, parts(K.from([ 7, 8 ])), `[0 7 1 8 0 1 7 8 0 1 7 8 '0:7' '1:8' [0 7] [1 8]]`);
check('parts of an array', parts([ 7, , 'x' ]), `[0 7 1 undefined 2 'x' 0 1 2 7 undefined 'x' 0 1 2 7 undefined 'x' '0:7' '1:5' '2:x' [0 7] [1 undefined] [2 'x']]`);
check('parts of a set', parts(set), `[6 6 7 7 6 7 6 7 6 7 6 7 '6:6' '7:7' [6 6] [7 7]]`);
check('parts of a map', parts(new Map([ [ 'k', 1 ] ])), `['k' 1 'k' 1 'k' 1 'k:1' ['k' 1]]`);
check('parts of BigInts', parts(new BigInt64Array([ -7n ])), `[0 -7n 0 -7n 0 -7n '0:-7' [0 -7n]]`);
check('parts of something else', parts({ entries: () => [ [ 'e', 1 ] ], keys: () => 'k', values: () => new Set([ 'v' ]) }), `['e' 1 'k' 'v' 'e' 1 'e:1' ['e' 1]]`);
const known = () => {
  const b = new Uint8Array([ 7, 8 ]), all = [];
  for (const [ i, x ] of b.entries()) all.push(i, x);
  for (const i of b.keys()) all.push(i);
  for (const x of b.values()) all.push(x);
  for (const [ , x ] of b.entries()) all.push(x);
  for (const e of b.entries()) all.push(e);
  let i, x;
  for ([ i, x ] of b.entries()) all.push(i * x);
  const o = {};
  for ([ o.i, o.x ] of b.entries()) all.push(o.i + o.x);
  for (var [ v, w ] of b.entries()) if (v === 0) continue; else break;
  const f = [];
  for (const [ n, m ] of b.entries()) f.push(() => n + ':' + m);
  return [ ...all, i, x, o.x, v, w, ...f.map(g => g()) ];
};
check('known type', known(), `[0 7 1 8 0 1 7 8 7 8 [0 7] [1 8] 0 8 7 9 1 8 8 1 8 '0:7' '1:8']`);
check('floats of a known type', (() => { const f = new Float64Array([ -0, 0.5 ]), all = []; for (const [ i, x ] of f.entries()) all.push(i, x); return all; })(), '[0 -0 1 0.5]');
check('BigInts of a known type', (() => { const f = new BigUint64Array([ -1n ]), all = []; for (const [ i, x ] of f.entries()) all.push(i, x); for (const x of f) all.push(x); return all; })(), '[0 18446744073709551615n 18446744073709551615n]');
check('written in the loop', (b => { const all = []; for (const [ i, x ] of b.entries()) { b[i + 1] = x + 1; all.push(x); } return all; })(new Uint8Array(4)), '[0 1 2 3]');
check('grown in the loop', (b => { let n = 0; for (const [ i ] of b.entries()) { if (i === 0) b.buffer.resize(5); n++; } return n; })(resizable(2, 8)), '5');
check('grown in a loop over values', (b => { let n = 0; for (const x of b) { if (n === 0) b.buffer.resize(5); n++; } return n; })(resizable(2, 8)), '5');
fails('gone in the loop', () => { const b = new Uint8Array(4); for (const [ i ] of b.entries()) structuredClone(b.buffer, { transfer: [ b.buffer ] }); }, 'TypeError');
fails('gone in a loop over values', () => { const b = new Float16Array(4); for (const x of b) structuredClone(b.buffer, { transfer: [ b.buffer ] }); }, 'TypeError');

console.log(checks > 1000 ? 'ok' : `only ${checks} checks`);
