// typed arrays whose buffer was moved away, next to ones that keep theirs
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what + ' (' + e + ')'); return; }
  throw new Error(what + ': did not throw');
};
const enc = new TextEncoder(), dec = new TextDecoder();
const kept = new Uint8Array([ 1, 2, 3 ]);

const make = () => {
  const a = new Uint8Array(8).fill(7);
  return { a, part: new Uint8Array(a.buffer, 2, 4), wide: new Float64Array(a.buffer), view: new DataView(a.buffer, 1) };
};
const ways = {
  transfer: x => x.transfer(),
  fixed: x => x.transferToFixedLength(),
  clone: x => structuredClone(x, { transfer: [ x ] })
};
for (const how in ways) {
  const { a, part, wide, view } = make();
  a.set(kept, 1);
  eq(a.join(), '7,1,2,3,7,7,7,7', how + ', set before');
  eq([ a.byteLength, part.byteLength, part.byteOffset, wide.byteLength, view.byteLength ].join(), '8,4,2,8,7', how + ', sizes before');
  const moved = ways[how](a.buffer);
  eq(moved.byteLength, 8, how + ', new buffer');
  eq(new Uint8Array(moved).join(), '7,1,2,3,7,7,7,7', how + ', its bytes');
  eq(a.buffer.detached, true, how + ', detached');
  eq([ a.byteLength, part.byteLength, part.byteOffset, wide.byteLength ].join(), '0,0,0,0', how + ', sizes after');
  throws(() => view.byteLength, TypeError, how + ', DataView');
  throws(() => a.set(kept, 1), TypeError, how + ', set');
  throws(() => a.subarray(1, 3), TypeError, how + ', subarray');
  throws(() => a.slice(1, 3), TypeError, how + ', slice');
  eq(enc.encodeInto('hello', a).written, 0, how + ', encodeInto');
  eq(dec.decode(part), '', how + ', decode');
}

// others stay as they were
const x = new Uint8Array(4);
x.set(kept, 1);
eq(x.join(), '0,1,2,3', 'set');
eq(x.subarray(1).join(), '1,2,3', 'subarray');
eq(enc.encodeInto('hello', x).written, 4, 'encodeInto');
eq(dec.decode(x), 'hell', 'decode');
eq([ x.byteLength, kept.byteLength ].join(), '4,3', 'byteLength');

const buffer = new ArrayBuffer(4, { maxByteLength: 16 }), all = new Uint8Array(buffer), some = new Uint8Array(buffer, 1, 3);
const sizes = () => [ all.byteLength, all.length, some.byteLength, some.length ].join();
eq(sizes(), '4,4,3,3', 'resizable');
buffer.resize(12);
eq(sizes(), '12,12,3,3', 'grown');
buffer.resize(2);
eq(sizes(), '2,2,0,0', 'shrunk');
buffer.resize(4);
eq(sizes(), '4,4,3,3', 'grown again');
buffer.transfer();
eq(sizes(), '0,0,0,0', 'moved');
