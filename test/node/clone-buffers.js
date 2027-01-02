// structuredClone makes the language's own buffers and typed arrays, whatever the class of the first ones
const never = () => Math.random() > 2, any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (got, want, name) => { if (String(got) !== String(want)) throw new Error(`${name}: ${got}, not ${want}`); };
const attempt = f => { try { return String(f()); } catch (e) { return `${e.name}: ${e.message}`; } };
const of = x => [ Object.getPrototypeOf(x).constructor.name, x.length, x.byteLength, x.more ];

{
  class Odd extends Uint8Array { get length() { return 1; } }
  class Lies extends Uint8Array { get byteOffset() { return 2; } get byteLength() { return 1; } get buffer() { return new ArrayBuffer(1); } }
  class Far extends DataView { get byteOffset() { return 2; } get byteLength() { return 1; } get buffer() { return new ArrayBuffer(1); } }
  class Small extends ArrayBuffer { get byteLength() { return 1; } get resizable() { return true; } get maxByteLength() { return 2; } get detached() { return true; } }
  class Words extends Float64Array { constructor(...x) { super(...x); this.more = 1; } }
  class View extends DataView {}
  class Room extends ArrayBuffer {}
  for (const f of [ x => x, any ]) {
    eq(of(structuredClone(f(new Odd([ 1, 2, 3 ])))), 'Uint8Array,3,3,', 'own length');
    eq(of(structuredClone(f(new Words([ 1, 2 ])))), 'Float64Array,2,16,', 'own property');
    eq(of(structuredClone(f(new Lies([ 1, 2, 3 ])))), 'Uint8Array,3,3,', 'own places');
    eq(of(structuredClone(f(new Far(new ArrayBuffer(8), 1, 4)))), 'DataView,,4,', 'own places of a view');
    eq(of(structuredClone(f(new Small(4)))), 'ArrayBuffer,,4,', 'own sizes of a buffer');
    eq(of(structuredClone(f(new View(new ArrayBuffer(8), 2, 4)))), 'DataView,,4,', 'view');
    eq(of(structuredClone(f(new Room(4)))), 'ArrayBuffer,,4,', 'buffer');
    eq(of(structuredClone(f(Buffer.from('abc')))), 'Uint8Array,3,3,', 'Buffer');
  }
  const other = new Uint32Array([ 1, 2 ]), none = new Uint32Array([ 1, 2 ]);
  other.constructor = Uint8Array;
  Object.setPrototypeOf(none, null);
  eq(of(structuredClone(other)), 'Uint32Array,2,8,', 'other constructor');
  eq(of(structuredClone(none)), 'Uint32Array,2,8,', 'no prototype');

  const pair = { a: new Uint8Array([ 1, 2, 3, 4 ]) };
  pair.b = new Uint16Array(pair.a.buffer, 2, 1);
  const copy = structuredClone(pair);
  copy.a[2] = 9;
  eq([ copy.b[0], pair.b[0], copy.a.buffer === copy.b.buffer ], '1033,1027,true', 'one buffer');
}

// resizable ones
{
  const r = new ArrayBuffer(4, { maxByteLength: 8 });
  new Uint8Array(r).set([ 1, 2, 3, 4 ]);
  const resized = (x, k) => { const y = structuredClone(x), n = y[k]; y.buffer.resize(6); return [ n, y[k], x[k], y.byteOffset ]; };
  const y = structuredClone(r);
  eq([ y.resizable, y.maxByteLength, y.byteLength, ...new Uint8Array(y) ], 'true,8,4,1,2,3,4', 'resizable');
  eq(resized(new Uint8Array(r), 'length'), '4,6,4,0', 'follows');
  eq(resized(new Uint8Array(r, 1, 2), 'length'), '2,2,2,1', 'length of its own');
  eq(resized(new DataView(r, 1), 'byteLength'), '3,5,3,1', 'view follows');
  const moved = structuredClone({ r, x: new Uint8Array(r) }, { transfer: [ r ] });
  eq([ moved.r.resizable, moved.r.maxByteLength, moved.x.length, moved.x.buffer === moved.r, r.detached ], 'true,8,4,true,true', 'transferred');
}

// what can't be cloned or transferred
{
  const gone = new ArrayBuffer(4), views = [ gone, new Uint8Array(gone), new DataView(gone) ], kept = new ArrayBuffer(4);
  gone.transfer();
  for (const x of views) for (const f of [ x => x, any ]) eq(attempt(() => structuredClone(f(x))), 'DataCloneError: An ArrayBuffer is detached and could not be cloned.', 'detached');
  eq(attempt(() => structuredClone(1, { transfer: [ gone ] })), 'DataCloneError: Cannot transfer object of unsupported type.', 'transfer of a detached one');
  eq(attempt(() => structuredClone(1, { transfer: [ {} ] })), 'DataCloneError: Found invalid value in transferList.', 'transfer of an object');
  eq(attempt(() => structuredClone(1, { transfer: [ kept, kept ] })) + kept.detached, 'DataCloneError: Transfer list contains duplicate ArrayBufferfalse', 'transferred twice');
}
