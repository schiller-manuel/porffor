// buffers that can't change say so, also where the program doesn't know what they are
const later = String(Date.now()).slice(99);
const same = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`);
};
const throws = (f, what) => {
  try {
    f();
  } catch (e) {
    return same(e.constructor, TypeError, what);
  }
  throw new Error(`${what} didn't throw`);
};

const buffer = new ArrayBuffer(4 + later.length);
new Uint8Array(buffer).set([ 1, 2, 3, 4 ]);
same(buffer.immutable, false, 'a plain one');
same('immutable' in buffer, true, 'has it');
const part = buffer.sliceToImmutable(1, 3), all = buffer.transferToImmutable();
same(part.immutable, true, 'a slice');
same(all.immutable, true, 'a moved one');
same(all.resizable, false, 'resizable');
same([ part, all, new Map([ [ 'x', all ] ]).get('x') ].map(x => x.immutable + ' ' + x.byteLength).join(), 'true 2,true 4,true 4', 'out of a list');
same(new Uint8Array(part).join(), '2,3', 'bytes of the slice');
same(buffer.detached, true, 'the old one is gone');
same(buffer.immutable, false, 'and still not immutable');
throws(() => new Uint8Array(all).fill(1), 'fill');
throws(() => new DataView(all).setInt8(0, 1), 'setInt8');
throws(() => all.transfer(), 'transfer');
throws(() => all.resize(2), 'resize');
same(new Uint8Array(all).join(), '1,2,3,4', 'its bytes');
console.log('ok');
