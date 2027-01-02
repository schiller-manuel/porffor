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
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
// elements, one after the other, asked for in every way
const walked = v => { const out = []; for (let i = 0; i < v.length; i++) out.push(v[i]); return out.join(); };
const counted = v => { let n = 0; for (let i = 0; i < v.length; i++) n += v[i]; return n; };
const filled = v => { for (let i = 0; i < 4; i++) v[i] = 9; return v[0] + ',' + v.at?.name; };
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
  eq([ a.length, part.length, wide.length, any(a).length, any(wide).length ].join(), '0,0,0,0,0', how + ', lengths after');
  eq([ a[0], part[1], wide[0], any(a)[0], any(a)['1'] ].join(), ',,,,', how + ', elements after');
  eq([ walked(a), walked(any(part)), counted(a), counted(wide), 1 in a, Object.keys(part).length ].join('|'), '||0|0|false|0', how + ', all elements after');
  filled(a); filled(any(part)); wide[0] = 1;
  eq([ a[0], part[0], wide[0] ].join(), ',,', how + ', written after');
  eq(new Uint8Array(moved).join(), '7,1,2,3,7,7,7,7', how + ', not written');
  throws(() => [ ...a ], TypeError, how + ', spread');
  throws(() => { for (const x of any(a)) eq(x, 0, how); }, TypeError, how + ', for of');
  throws(() => a.fill(1), TypeError, how + ', fill');
  throws(() => a.set(kept, 1), TypeError, how + ', set');
  throws(() => a.subarray(1, 3), TypeError, how + ', subarray');
  throws(() => a.slice(1, 3), TypeError, how + ', slice');
  eq(enc.encodeInto('hello', a).written, 0, how + ', encodeInto');
  eq(dec.decode(part), '', how + ', decode');
}

// one whose size is known, moved away while it is read
const table = new Uint8Array(16).fill(5), words = new Uint32Array([ 1, 2, 3, 4 ]), two = words.subarray(1, 3);
const at = i => table[i & 15];
const both = () => [ at(3), words[3], two[1], table.length, words.length, two.length, words.byteLength, two.byteOffset, words.length > 3 ].join();
eq(both(), '5,4,3,16,4,2,16,4,true', 'known sizes');
let sum = 0;
for (let i = 0; i < table.length; i++) { sum += table[i]; if (i === 3) table.buffer.transfer(); }
eq(sum, 20, 'moved in the loop');
words.buffer.transfer();
eq(both(), ',,,0,0,0,0,0,false', 'known sizes after');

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
eq([ all[0], some[0], walked(all), walked(some) ].join(), ',,,', 'elements moved');
