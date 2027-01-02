// methods of DataViews where the object, the place and the value are only known when it runs
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const show = x => typeof x === 'bigint' ? x + 'n' : Object.is(x, -0) ? '-0' : String(x);
const eq = (a, b, what) => { if (typeof a !== typeof b || show(a) !== show(b)) throw new Error(`${what}: ${show(a)}, not ${show(b)}`); };
const failed = f => { try { f(); } catch (e) { return e instanceof RangeError ? 'RangeError' : e instanceof TypeError ? 'TypeError' : e instanceof SyntaxError ? 'SyntaxError' : String(e); } return 'nothing'; };

const get = {
  Uint8: (v, at) => v.getUint8(at), Int8: (v, at) => v.getInt8(at),
  Uint16: (v, at, le) => v.getUint16(at, le), Int16: (v, at, le) => v.getInt16(at, le),
  Uint32: (v, at, le) => v.getUint32(at, le), Int32: (v, at, le) => v.getInt32(at, le),
  Float32: (v, at, le) => v.getFloat32(at, le), Float64: (v, at, le) => v.getFloat64(at, le),
  BigUint64: (v, at, le) => v.getBigUint64(at, le), BigInt64: (v, at, le) => v.getBigInt64(at, le)
};
const set = {
  Uint8: (v, at, x) => v.setUint8(at, x), Int8: (v, at, x) => v.setInt8(at, x),
  Uint16: (v, at, x, le) => v.setUint16(at, x, le), Int16: (v, at, x, le) => v.setInt16(at, x, le),
  Uint32: (v, at, x, le) => v.setUint32(at, x, le), Int32: (v, at, x, le) => v.setInt32(at, x, le),
  Float32: (v, at, x, le) => v.setFloat32(at, x, le), Float64: (v, at, x, le) => v.setFloat64(at, x, le),
  BigUint64: (v, at, x, le) => v.setBigUint64(at, x, le), BigInt64: (v, at, x, le) => v.setBigInt64(at, x, le)
};
// the same without views: what is there, from the first byte to the last
const sizes = { Uint8: 1, Int8: 1, Uint16: 2, Int16: 2, Uint32: 4, Int32: 4, Float32: 4, Float64: 8, BigUint64: 8, BigInt64: 8 };
const bytesOf = (name, x, le) => {
  const n = sizes[name], list = [];
  if (name[0] === 'F') for (const b of new Uint8Array((name === 'Float32' ? new Float32Array([ x ]) : new Float64Array([ x ])).buffer)) list.push(b);
  else {
    let rest = typeof x === 'bigint' ? x : BigInt(Number.isFinite(+x) ? Math.trunc(+x) : 0);
    for (let k = 0; k < n; k++) { list.push(Number(BigInt.asUintN(8, rest))); rest >>= 8n; }
  }
  return le ? list : list.reverse();
};
const valueOf = (name, list, le) => {
  const own = le ? list : [ ...list ].reverse();
  if (name[0] === 'F') { const b = new Uint8Array(own).buffer; return name === 'Float32' ? new Float32Array(b)[0] : new Float64Array(b)[0]; }
  const all = own.reduceRight((n, b) => n << 8n | BigInt(b), 0n), bits = own.length * 8, whole = /Uint/.test(name) ? all : BigInt.asIntN(bits, all);
  return name[0] === 'B' ? whole : Number(whole);
};

const numbers = [ 0, -0, 1, -1, 1.5, -1.5, 127, 128, 255, 256, -129, 65535, 65536, 2 ** 31, 2 ** 32 + 5, -(2 ** 33) - 3, 2 ** 53, 1e300, NaN, Infinity, -Infinity, 3.4028235e38, 1e-45 ];
const others = [ undefined, null, true, '7', ' 12.5 ', 'x', [ 3 ], { valueOf: () => 9 } ];
const bigs = [ 0n, 1n, -1n, 2n ** 63n, 2n ** 64n + 7n, -(2n ** 70n) - 1n, 0x1122334455667788n, true, '12' ];
const turned = x => typeof x === 'object' && x !== null ? Number(Array.isArray(x) ? x[0] : x.valueOf()) : Number(x);

for (const offset of [ 0, 3 ]) for (const name in sizes) {
  const all = new Uint8Array(32), view = any(new DataView(all.buffer, offset, 24)), size = sizes[name], model = new Array(32).fill(0), here = `${name} from ${offset}`;
  let n = 0;
  for (const x of name[0] === 'B' ? bigs : [ ...numbers, ...others ]) for (const le of [ undefined, true, false, 0, 1, '', 'x', {} ]) {
    const at = n++ % (25 - size), y = typeof x === 'bigint' ? x : name[0] === 'B' ? BigInt(x) : turned(x), list = bytesOf(name, y, le);
    eq(set[name](view, any(at), any(x), any(le)), undefined, here + ' gives');
    // which NaN is written is left open
    list.forEach((b, k) => model[offset + at + k] = y !== y && name[0] === 'F' ? all[offset + at + k] : b);
    eq(all.join(), model.join(), `${here}: ${show(typeof x === 'object' ? 'object' : x)} at ${at}, ${String(le)}`);
    eq(get[name](view, any(at), any(le)), valueOf(name, list, le), `${here}: back from ${at}, ${String(le)}`);
  }
}

// places that are no whole numbers in front of the end
const places = [ [ 0, 0 ], [ -0, 0 ], [ 1.9, 1 ], [ -0.5, 0 ], [ NaN, 0 ], [ undefined, 0 ], [ null, 0 ], [ true, 1 ], [ '2', 2 ], [ 'x', 0 ], [ [ 3 ], 3 ], [ { valueOf: () => 1 }, 1 ], [ { toString: () => '2' }, 2 ] ];
const outside = [ -1, -1.5, 9, 9.5, 2 ** 31, 2 ** 32, 2 ** 32 + 1, 2 ** 53, Infinity, -Infinity, '9', { valueOf: () => -3 } ];
for (const name in sizes) {
  const view = any(new DataView(new ArrayBuffer(8 + sizes[name]))), x = name[0] === 'B' ? 5n : 5, zero = name[0] === 'B' ? 0n : 0;
  for (const [ k, at ] of places) {
    eq(set[name](view, any(k), any(x), any(true)), undefined, `set ${name} at ${String(k)}`);
    eq(get[name](view, at, true), x, `set ${name} at ${String(k)} is at ${at}`);
    eq(get[name](view, any(k), any(true)), x, `get ${name} at ${String(k)}`);
    set[name](view, at, zero, true);
  }
  for (const k of outside) {
    eq(failed(() => set[name](view, any(k), any(x), any(true))), 'RangeError', `set ${name} at ${String(k)}`);
    eq(failed(() => get[name](view, any(k), any(true))), 'RangeError', `get ${name} at ${String(k)}`);
  }
  for (let k = 0; k < view.byteLength; k++) eq(view.getUint8(k), 0, name + ' left ' + k);
  for (const k of [ 1n, Symbol('s') ]) eq(failed(() => get[name](view, any(k))), 'TypeError', `get ${name} at a ${typeof k}`);
}

// places that are known to be whole numbers, but not how large
const far = { Uint8: (v, n) => v.getUint8((n | 0) * 2 - 1), Uint16: (v, n) => v.getUint16((n | 0) * 2 - 1), Float64: (v, n) => v.getFloat64((n | 0) * 2 - 1), Int32: (v, n) => v.setInt32((n | 0) * 2 - 1, 7) };
for (const name in far) {
  const view = any(new DataView(new ArrayBuffer(24), 8)), last = 16 - sizes[name], results = [];
  for (const n of [ 0, -1, -3, 1, 4, 5, 6, 7, 8, 9, 2 ** 30, 2 ** 31 - 1, -(2 ** 31) ]) {
    const at = n * 2 - 1;
    eq(failed(() => results.push(far[name](view, any(n)))), at >= 0 && at <= last ? 'nothing' : 'RangeError', `${name} at ${at}`);
  }
  eq(results.every(x => x === (name === 'Int32' ? undefined : 0)), true, name + ' between them');
}

// values of the other kind, and what comes first when more than one thing is wrong
const view = any(new DataView(new ArrayBuffer(8))), order = [], told = (name, x) => ({ valueOf() { order.push(name); return x; } });
eq(failed(() => set.Uint8(view, any(0), any(1n))), 'TypeError', 'a BigInt as a number');
eq(failed(() => set.Float64(view, any(0), any(Symbol('s')))), 'TypeError', 'a symbol as a number');
eq(failed(() => set.BigInt64(view, any(0), any(1))), 'TypeError', 'a number as a BigInt');
eq(failed(() => set.BigInt64(view, any(0), any(undefined))), 'TypeError', 'undefined as a BigInt');
eq(failed(() => set.BigUint64(view, any(0), any('x'))), 'SyntaxError', 'a text as a BigInt');
eq(failed(() => set.Uint8(view, any(99), any(1n))), 'TypeError', 'the value is turned into a number before the place is looked at');
eq(failed(() => set.Uint8(view, any(-1), any(1n))), 'RangeError', 'but not in front of the first byte');
set.Uint32(view, any(told('place', 2)), any(told('value', 77)), any(told('order', 1)));
eq(order.join(), 'place,value', 'what is asked');
eq(get.Uint32(view, 2, true), 77, 'what was written');
eq(failed(() => set.Int16(view, any(told('place', 7)), any(told('value', 1)))), 'RangeError', 'one byte too far');
eq(order.join(), 'place,value,place,value', 'what is asked before that');
for (const x of [ undefined, null, 1, 'text', {}, [], new Uint8Array(8), new ArrayBuffer(8), () => 1, 1n, Symbol('s') ]) {
  eq(failed(() => get.Uint8(any(x), any(0))), 'TypeError', 'get of a ' + typeof x);
  eq(failed(() => set.Uint8(any(x), any(0), any(1))), 'TypeError', 'set of a ' + typeof x);
}

// too few and too many
const few = { get: v => v.getUint8(), set: v => v.setUint8(1), none: v => v.setInt16(), more: (v, a, b, c, d, e) => v.setUint16(a, b, c, d, e), reads: (v, a, b, c, d) => v.getUint16(a, b, c, d) };
eq(set.Uint8(view, 0, 200) ?? few.get(view), 200, 'without a place');
set.Uint8(view, 1, 9); few.set(view); eq(get.Uint8(view, 1), 0, 'without a value');
few.none(view); eq(get.Uint16(view, 0), 0, 'without anything');
eq(few.more(view, any(3), any(513), any(true), any(1), any(2)) ?? few.reads(view, any(3), any(true), any(1), any(2)), 513, 'with more');
let count = 0;
few.more(view, 0, 1, true, count++, count++);
eq(count, 2, 'the others are still made');
