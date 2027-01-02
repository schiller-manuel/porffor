// the bytes of new buffers are 0, also in memory that others had before
const later = String(Date.now()).slice(99);
const zero = (bytes, what) => {
  for (let i = 0; i < bytes.length; i++) if (bytes[i] !== 0) throw new Error(`${what} of ${bytes.length}: ${bytes[i]} at ${i}`);
  bytes.fill(255);
};

for (let i = 0; i < 180; i++) {
  const size = [ 1, 7, 16, 100, 1000, 9000 ][i % 6] + later.length;
  // so that the collector runs
  zero(new Uint8Array(4e5 + size).subarray(-size), 'a large one');
  new Uint8Array(4e5).fill(255);
  zero(new Uint8Array(size), 'Uint8Array');
  zero(new Uint8Array(new ArrayBuffer(size)), 'ArrayBuffer');
  zero(new Uint8Array(new SharedArrayBuffer(size)), 'SharedArrayBuffer');
  zero(Buffer.alloc(size), 'Buffer.alloc');
  zero(new Float64Array(size), 'Float64Array');

  const some = new ArrayBuffer(size, { maxByteLength: size * 3 }), bytes = new Uint8Array(some);
  zero(bytes, 'a resizable one');
  some.resize(0);
  some.resize(size * 3);
  zero(bytes, 'one that grew');

  const moved = new Uint8Array(new Uint8Array(size).buffer.transfer(size * 2));
  zero(moved, 'one moved to more');
}
console.log('ok');
