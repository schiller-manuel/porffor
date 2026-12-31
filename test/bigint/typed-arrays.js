// elements of BigInt64Array and BigUint64Array and what a DataView has of them are read and written in place
const run = JSON.parse('true');
let failed = 0;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const attempt = f => { try { return f(); } catch (e) { return e.constructor.name; } };
// numbers of a size that nobody knows, and what 64 bits keep of them
const any = x => BigInt(`${x}`), W = any(2n ** 64n);
const unsigned = x => { const r = any(x) % W; return r < 0n ? r + W : r; }, signed = x => { const r = unsigned(x); return r >= any(2n ** 63n) ? r - W : r; };
const all = [];
for (const x of [ '0', '1', '5', '4294967296', '4611686018427387903', '4611686018427387904', '9223372036854775807', '9223372036854775808', '9223372036854775809', '18446744073709551615', '18446744073709551616', '1237940039285380274899124229' ]) if (run) all.push(BigInt(x), -BigInt(x));
const make = n => [ new BigInt64Array(run ? n : 1), new BigUint64Array(run ? n : 1) ];

// written and read
const putSigned = (a, i, x) => { a[i] = x; return a[i]; }, putUnsigned = (a, i, x) => { a[i] = x; return a[i]; }, putBoth = (a, i, x) => { a[i] = x; return a[i]; };
const kept = (a, i, x) => { const y = a[i] = x; return y - a[i]; };
{
  const [ s, u ] = make(4);
  let i = 0;
  for (const x of all) {
    i = i + 1 & 3;
    check(`signed ${x}`, putSigned(s, i, x), signed(x));
    check(`unsigned ${x}`, putUnsigned(u, i, x), unsigned(x));
    check(`both ${x}`, `${putBoth(s, i, x)} ${putBoth(u, i, x)}`, `${signed(x)} ${unsigned(x)}`);
    check(`${x} stays what it was`, `${kept(s, i, x)} ${kept(u, i, x)}`, `${x - signed(x)} ${x - unsigned(x)}`);
  }
}
// other places keep all of it
{
  const [ s, u ] = make(1), object = { x: 0n }, list = [ 0n, 1n ];
  let outside = 0n;
  const put = (a, x, y) => { a[0] = x * y; object.x = x * y + 1n; list[0] = x * y + 2n; outside = x * y + 3n; return a[0]; };
  for (const x of all) for (const a of [ s, u ]) {
    const p = x * any(x - any(9));
    check(`stored everywhere ${x}`, `${put(a, x, x - 9n)} ${object.x} ${list} ${outside}`, `${a === s ? signed(p) : unsigned(p)} ${p + any(1)} ${p + any(2)},1 ${p + any(3)}`);
  }
}
const steps = (a, x) => { const l = []; for (let i = 0; i < a.length; i++) { a[i] += x; l.push(a[i]); a[i] *= x; l.push(a[i]--, ++a[i], a[i] ^= -1n, a[i] <<= 3n, a[i] >>= 1n, a[i]); } return l.join(); };
const stepped = (a, x, cut) => {
  const l = [];
  for (let i = 0; i < a.length; i++) {
    let y = cut(a[i]);
    y = cut(y + x); l.push(y); y = cut(y * x); l.push(y);
    let z = cut(y - 1n) + 1n; l.push(z); y = cut(z); z = -1n - y; l.push(z); y = cut(z); z = y * 8n; l.push(z); y = cut(z); z = (y - (y & 1n)) / 2n; l.push(z); l.push(cut(z));
  }
  return l.join();
};
for (const x of all) {
  const s = new BigInt64Array(all), u = new BigUint64Array(all);
  check(`steps of signed by ${x}`, steps(s, x), stepped(all, x, signed));
  check(`steps of unsigned by ${x}`, steps(u, x), stepped(all, x, unsigned));
}

// all of an element is used, at both ends of what there can be
const ofSigned = (a, i) => `${a[i] + 1n} ${a[i] - 1n} ${-a[i]} ${a[i] * 3n} ${a[i] ** 2n} ${a[i] / -1n} ${~a[i]} ${a[i] << 1n} ${a[i] === 0n} ${a[i] < 0n} ${a[i] >= 1n} ${a[i] > 0x7ffffffffffffffen} ${a[i] < -0x7fffffffffffffffn}`;
const ofUnsigned = (a, i) => `${a[i] + 1n} ${a[i] - 1n} ${-a[i]} ${a[i] * 3n} ${a[i] ** 2n} ${a[i] / -1n} ${~a[i]} ${a[i] << 1n} ${a[i] === 0n} ${a[i] < 0n} ${a[i] >= 1n} ${a[i] > 0xfffffffffffffffen} ${a[i] < 1n}`;
const added = (a, b, i) => `${a[i] + b[i]} ${a[i] - b[i]} ${b[i] - a[i]} ${a[i] * b[i]} ${a[i] === b[i]} ${a[i] < b[i]} ${a[i] > b[i]}`;
{
  const s = new BigInt64Array(all), u = new BigUint64Array(all);
  const wide = v => `${v + any(1)} ${v - any(1)} ${any(0) - v} ${v * any(3)} ${v * v} ${v * any(-1)} ${any(-1) - v} ${v * any(2)}`, below = v => `${v}`[0] === '-';
  all.forEach((x, i) => {
    const y = signed(x), z = unsigned(x), is = (v, w) => `${v}` === w;
    check(`all of signed ${x}`, ofSigned(s, i), `${wide(y)} ${is(y, '0')} ${below(y)} ${!is(y, '0') && !below(y)} ${is(y, '9223372036854775807')} ${is(y, '-9223372036854775808')}`);
    check(`all of unsigned ${x}`, ofUnsigned(u, i), `${wide(z)} ${is(z, '0')} false ${!is(z, '0')} ${is(z, '18446744073709551615')} ${is(z, '0')}`);
    check(`both of ${x}`, added(s, u, i), `${y + z} ${y - z} ${z - y} ${y * z} ${!below(y)} ${below(y)} false`);
  });
}

// what else can be stored
const store = (a, i, v) => { a[i] = v; return a[i]; }, storeNumber = (a, i, v) => { a[i] = v; return a[i]; }, storeText = (a, i, v) => { a[i] = v; return a[i]; };
{
  const [ s, u ] = make(3), texts = [], numbers = [];
  for (const x of [ '7', '-7', ' 0x10 ', '', '18446744073709551617' ]) if (run) texts.push(x);
  for (const x of [ 0, 1, -1, 1.5, NaN ]) if (run) numbers.push(x);
  for (const x of texts) check(`text '${x}'`, `${storeText(s, 0, x)} ${storeText(u, 1, x)}`, `${signed(BigInt(x))} ${unsigned(BigInt(x))}`);
  for (const x of numbers) for (const i of [ 0, 5, -1 ]) check(`number ${x} at ${i}`, `${attempt(() => storeNumber(s, i, x))} ${attempt(() => storeNumber(u, i, x))}`, 'TypeError TypeError');
  const order = [], object = { valueOf() { order.push('value'); return -3n; } };
  for (const [ x, want ] of [ [ true, '1 1' ], [ false, '0 0' ], [ object, '-3 18446744073709551613' ], [ undefined, 'TypeError TypeError' ], [ null, 'TypeError TypeError' ], [ Symbol(), 'TypeError TypeError' ], [ 'x', 'SyntaxError SyntaxError' ], [ {}, 'SyntaxError SyntaxError' ] ])
    check(`what is ${typeof x}`, `${attempt(() => store(s, 0, x))} ${attempt(() => store(u, 1, x))}`, want);
  check('converted', order.join(), 'value,value');
  store(s, 7, object);
  check('converted for an element that is not there', order.length, 3);
}

// nothing else in there can throw
{
  const [ s, u ] = make(3), number = (a, v) => { let r = 'stored'; try { a[0] = v; } catch (e) { r = e.constructor.name; } return r; }, text = (a, v) => { let r = 'stored'; try { a[0] = v; } catch (e) { r = e.constructor.name; } return r; };
  const nothing = a => { let r = 'stored'; try { a[0] = undefined; } catch (e) { r = e.constructor.name; } return r; }, absent = (a, l) => { let r = 'stored'; try { a[0] = l[99]; } catch (e) { r = e.constructor.name; } return r; };
  const signedOf = l => { let r = 'made'; try { new BigInt64Array(l); } catch (e) { r = e.constructor.name; } return r; }, unsignedOf = l => { let r = 'made'; try { new BigUint64Array(l); } catch (e) { r = e.constructor.name; } return r; };
  const numbers = [], texts = [], either = [];
  for (const x of [ 1, 2 ]) if (run) numbers.push(x);
  for (const x of [ '1', 'x' ]) if (run) texts.push(x);
  for (const x of [ 3n, undefined ]) if (run) either.push(x);
  for (const x of numbers) check(`stores ${x}`, `${number(s, x)} ${number(u, x)}`, 'TypeError TypeError');
  for (const x of texts) check(`stores '${x}'`, `${text(s, x)} ${text(u, x)}`, x === '1' ? 'stored stored' : 'SyntaxError SyntaxError');
  check('stores nothing', `${nothing(s)} ${nothing(u)} ${absent(s, all)} ${absent(u, all)} ${s} ${u}`, 'TypeError TypeError TypeError TypeError 1,0,0 1,0,0');
  check('makes', `${signedOf(numbers)} ${unsignedOf(numbers)} ${signedOf(texts)} ${unsignedOf(texts)} ${signedOf(either)} ${unsignedOf(either)} ${signedOf(all)} ${unsignedOf(all)}`, 'TypeError TypeError SyntaxError SyntaxError TypeError TypeError made made');
}

// indexes that are none, and other keys
const read = (a, i) => a[i], write = (a, i, x) => { a[i] = x; return x; };
{
  const [ s, u ] = make(3);
  s.fill(1n); u.fill(2n);
  for (const i of [ 3, 100, -1, 1.5, NaN, Infinity, 2 ** 32, 2 ** 53 ]) {
    check(`written at ${i}`, `${write(s, i, 9n)} ${write(u, i, 9n)} ${s} ${u}`, '9 9 1,1,1 2,2,2');
    check(`read at ${i}`, `${read(s, i)} ${read(u, i)}`, 'undefined undefined');
  }
  check('at -0', `${write(s, -0, 9n)} ${read(s, -0)} ${s}`, '9 9 9,1,1');
  const far = any(2n ** 80n), named = (a, k, x) => { a[k] = x; return a[k]; };
  check('by a name', `${named(u, 'one', far)} ${named(u, '1', far + 5n)} ${named(u, '-0', 4n)} ${named(u, '1.5', 4n)} ${u} ${Object.keys(u)}`, `${far} 5 undefined undefined 2,5,2 0,1,2,one`);
  let sum = 0n;
  const add = (a, n) => { let r = 0n; for (let i = 0; i < n; i++) { const x = a[i]; if (x === undefined) return -r; r += x; } return r; };
  check('until there is none', `${add(s, 3)} ${add(s, 4)} ${add(u, 2)} ${add(u, 9)}`, '11 -11 7 -9');
}

// the same bytes as other kinds
{
  const buffer = new ArrayBuffer(run ? 64 : 8), s = new BigInt64Array(buffer), u = new BigUint64Array(buffer), f = new Float64Array(buffer), b = new Uint8Array(buffer), later = new BigInt64Array(buffer, 8, 6);
  const bits = x => { f[0] = x; return u[0]; }, number = x => { u[1] = x; return f[1]; }, both = x => { u[2] = x; return s[2]; };
  for (const [ x, want ] of [ [ 1.5, '3ff8000000000000' ], [ -0, '8000000000000000' ], [ 1 / 3, '3fd5555555555555' ], [ -Infinity, 'fff0000000000000' ], [ 5e-324, '1' ] ]) {
    check(`bits of ${x}`, bits(x).toString(16), want);
    check(`number of ${want}`, number(BigInt('0x' + want)), x);
  }
  for (const x of all) { check(`${x} as signed`, both(x), signed(x)); check(`lowest byte of ${x}`, BigInt(b[16]), unsigned(x) % 256n); }
  // each element is read after the one before it was written
  const shift = (to, from) => { for (let i = 0; i < to.length; i++) to[i] = from[i] + 1n; };
  s.fill(0n);
  s[0] = 5n;
  shift(later, s);
  check('overlapping', s.join(), '5,6,7,8,9,10,11,0');
  const swap = (a, x, y) => { const t = a[x]; a[x] = a[y]; a[y] = t; };
  swap(s, 0, 6); swap(u, 1, 5);
  check('swapped', u.join(), '11,10,7,8,9,6,5,0');
}

// one function for numbers and big integers
const copy = (to, from) => { let n = 0; for (let i = 0; i < from.length; i++) { to[i] = from[i]; n++; } return n; };
{
  const [ s, u ] = make(3), n = new Int16Array(run ? 3 : 1), f = new Float64Array(run ? 3 : 1);
  s.fill(-2n); n.fill(-3);
  check('copied', `${copy(u, s)} ${copy(f, n)} ${u} ${f}`, '3 3 18446744073709551614,18446744073709551614,18446744073709551614 -3,-3,-3');
  check('copied into the other', `${attempt(() => copy(n, s))} ${attempt(() => copy(s, n))} ${n} ${s}`, 'TypeError TypeError -3,-3,-3 -2,-2,-2');
}

// buffers that go and change their size
{
  const buffer = new ArrayBuffer(run ? 32 : 8, { maxByteLength: 64 }), whole = new BigUint64Array(buffer), part = new BigInt64Array(buffer, 8, 2);
  const total = a => { let r = 0n; for (let i = 0; i < a.length; i++) r += a[i]; return r; };
  const grow = (a, x) => { let n = 0; for (let i = 0; i < a.length; i++) { a[i] = x; if (i === 3) buffer.resize(64); n++; } return n; };
  check('grown', `${grow(whole, 3n)} ${whole} ${total(whole)} ${total(part)}`, '8 3,3,3,3,3,3,3,3 24 6');
  const shrink = (a, x) => { let l = []; for (let i = 0; i < 8; i++) { a[i] = x; l.push(a[i]); if (i === 2) buffer.resize(16); } return l.join(); };
  check('shrunk', `${shrink(whole, 4n)} ${whole} ${total(whole)} ${total(part)} ${read(part, 0)}`, '4,4,4,,,,, 4,4 8 0 undefined');
  buffer.resize(40);
  check('large enough again', `${whole} ${part} ${read(part, 1)}`, '4,4,0,0,0 4,0 0');
  const moved = (a, x) => { const l = []; for (let i = 0; i < 4; i++) { a[i] = x; l.push(a[i]); if (i === 1) buffer.transfer(); } return l.join(); };
  check('taken away', `${moved(whole, 7n)} ${whole.length} ${total(whole)} ${attempt(() => store(whole, 0, run ? 5 : 5n))} ${write(whole, 0, 5n)} ${read(whole, 0)}`, '7,7,, 0 0 TypeError 5 undefined');
}

// what is converted in a loop can take the elements away
{
  const buffer = new ArrayBuffer(run ? 32 : 8, { maxByteLength: 32 }), a = new BigInt64Array(buffer), b = new BigUint64Array(buffer), values = [];
  for (const x of [ 1n, { valueOf() { buffer.resize(8); return 3n; } }, 2n, 4n ]) if (run) values.push(x);
  const turned = l => { for (let i = 0; i < 4; i++) a[i] = BigInt(l[i]); }, turn = x => BigInt(x), byCall = l => { for (let i = 0; i < 4; i++) a[i] = turn(l[i]); };
  const put = (b, i, x) => { b[i] = x; }, other = l => { for (let i = 0; i < 4; i++) { put(b, i, l[i]); a[i] = 5n; } }, itself = l => { for (let i = 0; i < 4; i++) a[i] = l[i]; };
  const after = () => { const r = a.join(); buffer.resize(32); const whole = a.join(); a.fill(9n); return `${r} ${whole}`; };
  turned(values); check('turned', after(), '1 1,0,0,0');
  byCall(values); check('turned by a call', after(), '1 1,0,0,0');
  other(values); check('stored by a call', after(), '5 5,0,0,0');
  itself(values); check('stored', after(), '1 1,0,0,0');
  const v = new DataView(buffer), bytes = f => { let r = 'all'; try { f(values); } catch (e) { r = e.constructor.name; } return `${r} ${after()}`; };
  a.fill(9n);
  check('turned for a view', bytes(l => { for (let i = 0; i < 4; i++) v.setBigInt64(i * 8, BigInt(l[i]), true); }), 'RangeError 1 1,0,0,0');
  check('turned by a call for a view', bytes(l => { for (let i = 0; i < 4; i++) v.setBigInt64(i * 8, turn(l[i]), true); }), 'RangeError 1 1,0,0,0');
  check('stored by a call before a view', bytes(l => { for (let i = 0; i < 4; i++) { put(b, i, l[i]); v.setBigInt64(i * 8, 5n, true); } }), 'RangeError 5 5,0,0,0');
  check('stored before a view', bytes(l => { for (let i = 0; i < 4; i++) { b[i] = l[i]; v.setBigInt64(i * 8, 5n, true); } }), 'RangeError 5 5,0,0,0');
  check('stored in a view', bytes(l => { for (let i = 0; i < 4; i++) v.setBigInt64(i * 8, l[i], true); }), 'RangeError 1 1,0,0,0');
}
// or all of the bytes
{
  let buffer = new ArrayBuffer(32), left = 0;
  const other = new BigInt64Array(4), w = new DataView(new ArrayBuffer(8)), values = [], turn = x => BigInt(x), put = (b, i, x) => { b[i] = x; };
  for (const x of [ 1n, { valueOf() { buffer.transfer(); return 3n; } }, 2n, 4n ]) if (run) values.push(x);
  const gone = f => { buffer = new ArrayBuffer(32); left = 0; let r = 'all'; try { f(new DataView(buffer), values); } catch (e) { r = e.constructor.name; } return `${r} ${left}`; };
  check('gone when turned', gone((v, l) => { for (let i = 0; i < 4; i++) { v.setBigInt64(i * 8, BigInt(l[i])); left++; } }), 'TypeError 1');
  check('gone when turned to a number', gone((v, l) => { for (let i = 0; i < 4; i++) { v.setFloat64(i * 8, Number(l[i])); left++; } }), 'TypeError 1');
  check('gone when turned by a call', gone((v, l) => { for (let i = 0; i < 4; i++) { v.setBigInt64(i * 8, turn(l[i])); left++; } }), 'TypeError 1');
  check('gone when stored by a call', gone((v, l) => { for (let i = 0; i < 4; i++) { put(other, i, l[i]); v.setBigUint64(i * 8, 5n); left++; } }), 'TypeError 1');
  check('gone when stored', gone((v, l) => { for (let i = 0; i < 4; i++) { other[i] = l[i]; left += Number(v.getBigInt64(i * 8)) + 1; } }), 'TypeError 1');
  check('gone when set', gone((v, l) => { for (let i = 0; i < 4; i++) { v.setBigInt64(i * 8, l[i]); left++; } }), 'TypeError 1');
  check('gone when set elsewhere', gone((v, l) => { for (let i = 0; i < 4; i++) { w.setBigInt64(0, l[i]); left += Number(v.getBigInt64(i * 8)) + 1; } }), 'TypeError 1');
}

// made from others
{
  const list = [], mixed = [], none = [], texts = [], numbers = [];
  for (const x of all) if (run) list.push(x);
  for (const x of [ 1n, 2 ]) if (run) mixed.push(x);
  for (const x of [ '5', '-1' ]) if (run) texts.push(x);
  for (const x of [ 1, 2 ]) if (run) numbers.push(x);
  if (!run) none.push(1n);
  const s = l => new BigInt64Array(l), u = l => new BigUint64Array(l);
  check('signed from a list', s(list).join(), all.map(signed).join());
  check('unsigned from a list', u(list).join(), all.map(unsigned).join());
  check('from the other kind', `${s(u(list))} ${u(s(list))}`, `${all.map(signed)} ${all.map(unsigned)}`);
  check('from a set', `${s(new Set(list)).length} ${u(new Set(list))[23]}`, '23 undefined');
  check('from nothing', `${s(none).length} ${u(none).length} ${s([]).length} ${new BigInt64Array().length}`, '0 0 0 0');
  check('from texts', `${s(texts)} ${u(texts)} ${attempt(() => u([ 'x' ]))}`, '5,-1 5,18446744073709551615 SyntaxError');
  check('from numbers', [ () => s(mixed), () => u(numbers), () => s(new Uint8Array(3)), () => u(new Float64Array(run ? 0 : 1)), () => new Uint8Array(s(list)), () => new Float64Array(list), () => u([ , ]) ].map(attempt).join(), 'TypeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError');
  const { buffer } = u(list);
  check('of a part', `${new BigInt64Array(buffer, 16, 2)} ${attempt(() => new BigInt64Array(buffer, 4))} ${attempt(() => new BigUint64Array(buffer, 8, 99))} ${attempt(() => new BigUint64Array(new ArrayBuffer(run ? 12 : 8)))}`, '1,-1 RangeError RangeError RangeError');
  check('from of the other kind', `${BigInt64Array.from(u(list))} ${BigUint64Array.from(s(list))} ${BigUint64Array.from(u(list))}`, `${all.map(signed)} ${all.map(unsigned)} ${all.map(unsigned)}`);
  // new looks at the kinds, from at what is in them
  const few = new Uint8Array(run ? 2 : 1), noBytes = new Uint8Array(run ? 0 : 1), noBigs = new BigInt64Array(run ? 0 : 1);
  check('mixed', [ () => new BigInt64Array(noBytes), () => new Uint8Array(noBigs), () => BigInt64Array.from(few), () => Float64Array.from(s(list)), () => BigUint64Array.from(noBytes).length, () => Uint16Array.from(noBigs).length, () => BigInt64Array.from(few, x => BigInt(x) + 1n), () => Uint8Array.from(s([ 3n ]), Number) ].map(attempt).join(), 'TypeError,TypeError,TypeError,TypeError,0,0,1,1,3');
  check('of and from', `${BigInt64Array.of(...list.slice(8, 10))} ${BigUint64Array.from(list.slice(2, 4), x => x - 1n)} ${attempt(() => BigInt64Array.of(run ? 1 : 1n))}`, '4611686018427387903,-4611686018427387903 0,18446744073709551614 TypeError');
}
// loops that store what such an array doesn't take, also only in the end
{
  const fill = (a, x) => { for (let i = 0; i < a.length; i++) a[i] = x; return a; }, add = (a, x) => { for (let i = 0; i < a.length; i++) a[i] += x; return a; };
  const copy = (to, from) => { for (let i = 0; i < to.length; i++) to[i] = from[i]; return to; }, texts = (a, x) => { for (let i = 0; i < a.length; i++) a[i] = x; return a; };
  const late = (a, x) => { for (let i = 0; i < a.length; i++) a[i] = i === 2 ? x : 5n; return a; }, bigs = (a, x) => { for (let i = 0; i < a.length; i++) a[i] = x; return a; };
  const one = run ? 1 : 2, kept = new BigInt64Array([ 7n, 7n, 7n, 7n ]), bytes = new Uint8Array(run ? 3 : 1);
  check('numbers in loops', [ () => fill(make(2)[0], one), () => add(make(2)[1], one), () => copy(make(2)[0], [ 1, 2 ]), () => late(kept, one), () => bigs(bytes, BigInt(one)) ].map(attempt).join(), 'TypeError,TypeError,TypeError,TypeError,TypeError');
  check('what was stored before', `${kept} ${bytes}`, '5,5,7,7 0,0,0');
  check('texts in loops', `${texts(make(2)[1], run ? '-1' : '1')} ${attempt(() => texts(make(2)[1], run ? 'x' : '1'))}`, '18446744073709551615,18446744073709551615 SyntaxError');
}
const EARLY = new BigUint64Array([ 1n, -1n, 2n ** 64n + 3n ]), EARLIER = new BigInt64Array(3);
EARLIER[1] = 2n ** 63n; EARLIER[2] = EARLY[1];
check('made while compiling', `${EARLY} ${EARLIER} ${read(EARLY, run ? 1 : 0)}`, '1,18446744073709551615,3 0,-9223372036854775808,-1 18446744073709551615');
const EARLIEST = new BigInt64Array(2);
let thrown = 0;
try { EARLIEST[0] = 5; } catch (e) { thrown += e instanceof TypeError; }
try { new BigUint64Array([ 1 ]); } catch (e) { thrown += e instanceof TypeError; }
EARLIEST[1] = '7';
check('other values while compiling', `${thrown} ${EARLIEST} ${typeof read(EARLIEST, run ? 1 : 0)}`, '2 0,7 bigint');

// methods, and what goes over all of them
for (const a of [ new BigInt64Array(all), new BigUint64Array(all) ]) {
  const cut = a instanceof BigInt64Array ? signed : unsigned, want = all.map(x => cut(x)), name = a.constructor.name, sorted = [ ...want ].sort((x, y) => x < y ? -1 : x > y ? 1 : 0);
  const over = l => { let r = ''; for (const x of l) r += x + ','; return r; }, sums = l => { let r = 0n; for (const x of l) r = cut(r * 31n + x); return r; };
  check(`${name} in a loop`, over(a), over(want));
  check(`${name} added up`, sums(a), sums(want));
  check(`${name} listed`, [ ...a ].join(), want.join());
  const [ first, , third, ...more ] = a;
  check(`${name} taken apart`, `${first} ${third} ${more.length} ${more[0]}`, `${want[0]} ${want[2]} 21 ${want[3]}`);
  check(`${name} entries`, [ ...a.entries() ].join(), [ ...want.entries() ].join());
  check(`${name} mapped`, `${a.map(x => x * 3n)} ${a.filter(x => x > 5n)} ${a.reduce((x, y) => x + y)}`, `${want.map(x => cut(x * 3n))} ${want.filter(x => x > 5n)} ${want.reduce((x, y) => x + y)}`);
  let seen = 0n;
  a.forEach((x, i) => { seen += x * BigInt(i); });
  check(`${name} each`, seen, want.reduce((r, x, i) => r + x * BigInt(i), 0n));
  for (const x of all) check(`${x} in ${name}`, `${a.indexOf(x)} ${a.includes(x)} ${a.lastIndexOf(x)}`, `${want.indexOf(x)} ${want.includes(x)} ${want.lastIndexOf(x)}`);
  check(`numbers in ${name}`, `${a.indexOf(1)} ${a.includes(1)} ${a.at(-1)} ${a.at(99)}`, `-1 false ${want.at(-1)} undefined`);
  check(`${name} sorted`, `${a.toSorted()} ${a.toSorted((x, y) => x > y ? -1 : x < y ? 1 : 0)} ${a.slice().sort()}`, `${sorted} ${[ ...sorted ].reverse()} ${sorted}`);
  check(`${name} changed`, `${a.with(1, 2n ** 64n + 7n).slice(0, 3)} ${a.toReversed()} ${a.slice(3, 6).reverse()} ${a.slice(0, 4).copyWithin(0, 2)}`, `0,7,1 ${[ ...want ].reverse()} ${want.slice(3, 6).reverse()} ${want.slice(2, 4)},${want.slice(2, 4)}`);
  check(`${name} filled`, `${a.slice(0, 4).fill(all[23], 1, 3)} ${attempt(() => a.fill(run ? 1 : 1n))}`, `0,${cut(all[23])},${cut(all[23])},${want[3]} TypeError`);
  const to = new a.constructor(30);
  to.set(all.slice(0, 5), 2); to.set(a.subarray(20), 10);
  check(`${name} set`, `${to.subarray(0, 14)} ${attempt(() => to.set([ run ? 1 : 1n ]))} ${attempt(() => to.set(a, 10))}`, `0,0,${want.slice(0, 5)},0,0,0,${want.slice(20)} TypeError RangeError`);
}

// views
const LITTLE = !!run;
const setSigned = (v, i, x, little) => { v.setBigInt64(i, x, little); return v.getBigInt64(i, little); }, setUnsigned = (v, i, x, little) => { v.setBigUint64(i, x, little); return v.getBigUint64(i, little); };
{
  const v = new DataView(new ArrayBuffer(run ? 24 : 8), 3), bytes = new Uint8Array(v.buffer);
  for (const x of all) for (const i of [ 0, 5, 13 ]) {
    check(`${x} in a view`, `${setSigned(v, i, x, LITTLE)} ${setUnsigned(v, i, x, LITTLE)} ${setSigned(v, i, x)} ${setUnsigned(v, i, x)} ${setUnsigned(v, i, x, !LITTLE)}`, `${signed(x)} ${unsigned(x)} ${signed(x)} ${unsigned(x)} ${unsigned(x)}`);
    v.setBigUint64(i, x);
    check(`${x} in bytes`, bytes.slice(i + 3, i + 11).reduce((r, b) => r * 256n + BigInt(b), 0n), unsigned(x));
    check(`${x} turned round`, v.getBigUint64(i, LITTLE), bytes.slice(i + 3, i + 11).reduceRight((r, b) => r * 256n + BigInt(b), 0n));
  }
  for (const i of [ 14, 100, -1, Infinity, 2 ** 40 ]) check(`at ${i}`, `${attempt(() => setSigned(v, i, 1n))} ${attempt(() => v.getBigUint64(i))}`, 'RangeError RangeError');
  bytes.fill(0);
  check('other values', `${attempt(() => v.setBigInt64(0, run ? 5 : 5n))} ${attempt(() => v.setBigInt64(0))} ${attempt(() => v.setBigInt64())} ${v.setBigUint64(0, run ? '258' : 1n)} ${v.getBigUint64()} ${v.setBigUint64(1.9, run, true)} ${v.getBigInt64(1, true)} ${v.getBigInt64(NaN)}`, 'TypeError TypeError TypeError undefined 258 undefined 1 281474976710656');
  const order = [], at = { valueOf() { order.push('at'); return 99; } }, value = { valueOf() { order.push('value'); return 1n; } };
  check('converted before the range is looked at', `${attempt(() => v.setBigInt64(at, value, { valueOf() { order.push('never'); } }))} ${order}`, 'RangeError at,value');
  const mix = (v, n) => { let h = 0n; for (let i = 0; i < n; i++) { v.setBigUint64(i & 7, h ^ 0x9e3779b97f4a7c15n, LITTLE); h = v.getBigUint64(i + 1 & 7, LITTLE) * 0x100000001b3n; } return BigInt.asUintN(64, h); };
  let h = 0n;
  const l = new Array(24).fill(0);
  for (let i = 0; i < 100; i++) {
    const at = i % 8, from = (i + 1) % 8;
    let x = any(unsigned(h) ^ 0x9e3779b97f4a7c15n), y = 0n;
    for (let k = 0; k < 8; k++) { l[at + k] = Number(x % 256n); x /= 256n; }
    for (let k = 8; k--;) y = y * 256n + BigInt(l[from + k]);
    h = y * 0x100000001b3n;
  }
  bytes.fill(0);
  check('mixed', mix(v, 100), unsigned(h));
}
{
  class Whole { setBigInt64(i, x) { this.x = x; } setBigUint64(i, x) { this.y = x; } }
  const both = (v, x, y) => { v.setBigInt64(0, x * y); v.setBigUint64(0, x + y); return v; }, o = both(new Whole(), W, W + 1n);
  check('own methods', `${o.x} ${o.y} ${both(new DataView(new ArrayBuffer(8)), W + 5n, W + 1n).getBigUint64(0)}`, '340282366920938463481821351505477763072 36893488147419103233 6');
}
{
  const buffer = new ArrayBuffer(run ? 16 : 8, { maxByteLength: 32 }), v = new DataView(buffer), part = new DataView(buffer, 8, 8);
  v.setBigUint64(8, 77n);
  check('part of a view', part.getBigUint64(0), 77n);
  buffer.resize(12);
  check('of less', `${attempt(() => v.getBigUint64(8))} ${attempt(() => part.getBigUint64(0))} ${attempt(() => part.setBigUint64(0, 1n))} ${v.getBigUint64(4)}`, 'RangeError TypeError TypeError 0');
  buffer.resize(32);
  check('of more', `${v.getBigUint64(24)} ${attempt(() => v.getBigUint64(25))} ${part.getBigUint64(0)}`, '0 RangeError 0');
  structuredClone(buffer, { transfer: [ buffer ] });
  check('of nothing', `${attempt(() => v.getBigUint64(0))} ${attempt(() => setUnsigned(v, 0, 1n))}`, 'TypeError TypeError');
}

if (failed) throw new Error(`${failed} wrong`);
console.log('ok');
