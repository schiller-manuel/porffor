// what doesn't fit into a view entirely isn't written at all, also when its first half would fit
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;

const writes = {
  setBigUint64: (v, at, le) => v.setBigUint64(at, 0x1122334455667788n, le),
  setBigInt64: (v, at, le) => v.setBigInt64(at, -2n, le),
  setFloat64: (v, at, le) => v.setFloat64(at, 1.1, le),
  setUint32: (v, at, le) => v.setUint32(at, 0x11223344, le),
  setFloat32: (v, at, le) => v.setFloat32(at, 1.1, le),
  setUint16: (v, at, le) => v.setUint16(at, 0x1122, le)
};
const known = {
  setBigUint64: (v, at, le) => { if (v instanceof DataView) v.setBigUint64(at, 0x1122334455667788n, le); },
  setBigInt64: (v, at, le) => { if (v instanceof DataView) v.setBigInt64(at, -2n, le); },
  setFloat64: (v, at, le) => { if (v instanceof DataView) v.setFloat64(at, 1.1, le); }
};
const reads = {
  getBigUint64: (v, at, le) => v.getBigUint64(at, le),
  getBigInt64: (v, at, le) => v.getBigInt64(at, le),
  getFloat64: (v, at, le) => v.getFloat64(at, le)
};

for (const le of [ false, true ]) for (let length = 0; length < 12; length++) {
  const all = new Uint8Array(length + 8).fill(7), view = new DataView(all.buffer, 4, length);
  for (const [ group, size ] of [ [ writes, null ], [ known, 8 ], [ reads, 8 ] ]) for (const name in group) {
    const bytes = size ?? Number(name.match(/\d+/)[0]) / 8;
    for (let at = 0; at < length + 2; at++) {
      if (at + bytes <= length) continue;
      const what = `${name}(${at}, …, ${le}) with ${length} bytes`;
      let error = null;
      try { group[name](any(view), any(at), any(le)); } catch (e) { error = e; }
      eq(error instanceof RangeError, true, what);
      eq(all.every(x => x === 7), true, what + ': bytes');
    }
  }
}

// both orders of bytes and both signs still come back
for (const le of [ false, true, undefined ]) {
  const view = any(new DataView(new ArrayBuffer(12), 1));
  for (const x of [ 0n, 1n, -1n, 0x1122334455667788n, -0x1122334455667788n, 2n ** 63n, 2n ** 64n + 3n ]) {
    view.setBigUint64(2, x, le);
    eq(view.getBigUint64(2, le), BigInt.asUintN(64, x), 'unsigned ' + x);
    eq(view.getBigInt64(2, le), BigInt.asIntN(64, x), 'signed ' + x);
    eq(view.getUint8(le ? 2 : 9), Number(BigInt.asUintN(8, x)), 'lowest byte of ' + x);
  }
  for (const x of [ 0, -0, 1.5, -1e300, Infinity, NaN ]) {
    view.setFloat64(3, x, le);
    eq(view.getFloat64(3, le), x, 'double ' + x);
  }
}
