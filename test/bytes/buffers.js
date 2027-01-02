// views on buffers that are resized, detached, shared or replaced in the middle of a call
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what + ' (' + e + ')'); return; }
  throw new Error(what + ': did not throw');
};
const text = x => Array.from(x).join();
const count = n => { const x = new Uint8Array(n); for (let i = 0; i < n; i++) x[i] = i; return x; };

for (let round = 0; round < 3; round++) {
  // of changing length
  const grows = new ArrayBuffer(8, { maxByteLength: 32 });
  const all = new Uint8Array(grows), four = new Uint8Array(grows, 2, 4), rest = new Uint16Array(grows, 4);
  for (let i = 0; i < 8; i++) all[i] = i;
  eq(all.byteLength, 8, 'tracking byteLength');
  eq(rest.length, 2, 'tracking length');
  const tail = all.subarray(6), middle = all.subarray(1, 5), copy = all.slice(1, 5);
  eq(text(tail), '6,7', 'subarray of tracking');
  eq(text(middle), '1,2,3,4', 'fixed subarray of tracking');
  eq(text(copy), '1,2,3,4', 'slice of tracking');

  grows.resize(12);
  eq(all.length, 12, 'grown length');
  eq(all.byteLength, 12, 'grown byteLength');
  eq(rest.byteLength, 8, 'grown rest');
  eq(tail.length, 6, 'tracking subarray grows');
  eq(middle.length, 4, 'fixed subarray stays');
  eq(four.byteLength, 4, 'fixed view stays');
  eq(text(all.subarray(7)), '7,0,0,0,0', 'subarray after growing');

  grows.resize(5);
  eq(four.length, 0, 'out of bounds length');
  eq(four.byteLength, 0, 'out of bounds byteLength');
  eq(four.byteOffset, 0, 'out of bounds byteOffset');
  eq(tail.byteOffset, 0, 'out of bounds tracking byteOffset');
  eq(rest.length, 0, 'half an element');
  eq(rest.byteOffset, 4, 'half an element, byteOffset');
  throws(() => four.slice(0, 1), TypeError, 'slice out of bounds');
  throws(() => four.set([ 1 ]), TypeError, 'set out of bounds');
  throws(() => all.set(four), TypeError, 'set from out of bounds');
  eq(text(middle), '1,2,3,4', 'still inside');

  grows.resize(32);
  eq(four.byteLength, 4, 'inside again');
  eq(four.byteOffset, 2, 'inside again, byteOffset');
  eq(text(four), '2,3,4,0', 'inside again, bytes');
  four.set(count(3), 1);
  eq(text(all.subarray(2, 6)), '2,0,1,2', 'set in resizable');
  all.set(four, 10);
  eq(text(all.slice(9, 15)), '0,2,0,1,2,0', 'set in tracking');
  all.set(all.subarray(10, 14), 11);
  eq(text(all.slice(9, 16)), '0,2,2,0,1,2,0', 'overlapping set in tracking');

  // detached
  const buffer = new ArrayBuffer(16), view = new Uint8Array(buffer, 4, 8), doubles = new Float64Array(buffer);
  view.set(count(8));
  eq(text(view.subarray(2, 4)), '2,3', 'before transfer');
  const moved = buffer.transfer();
  eq(moved.byteLength, 16, 'transferred');
  eq(view.byteLength, 0, 'detached byteLength');
  eq(view.byteOffset, 0, 'detached byteOffset');
  eq(doubles.byteLength, 0, 'detached doubles');
  eq(view.buffer, buffer, 'detached buffer');
  throws(() => view.subarray(0, 0), TypeError, 'subarray of detached');
  throws(() => view.subarray(1, 2), TypeError, 'subarray of detached');
  throws(() => view.slice(), TypeError, 'slice of detached');
  throws(() => view.set(count(1)), TypeError, 'set of detached');
  throws(() => count(9).set(view), TypeError, 'set from detached');
  throws(() => new Uint8Array(view), TypeError, 'new from detached');
  throws(() => new Uint8Array(buffer), TypeError, 'new on detached');
  throws(() => new Uint8Array(buffer, 0, 0), TypeError, 'new on detached');
  eq(text(new Uint8Array(moved, 4, 8)), '0,1,2,3,4,5,6,7', 'moved bytes');

  // while a call converts its arguments
  let taken = count(8);
  const cut = { valueOf() { taken.buffer.transfer(); return 1; } };
  throws(() => taken.subarray(cut, 3), TypeError, 'detached by start');
  taken = count(8);
  throws(() => taken.subarray(0, cut), TypeError, 'detached by end');
  taken = count(8);
  throws(() => taken.slice(cut, 3), TypeError, 'slice detached by start');
  taken = count(8);
  eq(taken.slice(8, cut).length, 0, 'nothing to copy from detached');
  taken = count(8);
  throws(() => taken.set(count(2), cut), TypeError, 'set detached by offset');
  taken = count(4);
  throws(() => count(8).set(taken, cut), TypeError, 'source detached by offset');
  let shrinks = new ArrayBuffer(8, { maxByteLength: 8 });
  const shrink = { valueOf() { shrinks.resize(3); return 8; } }, over = new Uint8Array(shrinks);
  over.fill(5);
  const part = over.slice(1, shrink);
  eq(part.length, 7, 'slice of what shrinks');
  eq(text(part), '5,5,0,0,0,0,0', 'slice of what shrinks');

  // shared
  if (typeof SharedArrayBuffer !== 'undefined') {
    const shared = new SharedArrayBuffer(8), x = new Uint8Array(shared), y = new Uint16Array(shared, 2, 2);
    x.set(count(8));
    eq(x.subarray(2, 4).buffer, shared, 'shared buffer');
    eq(text(x.subarray(2, 4)), '2,3', 'shared subarray');
    eq(y.byteLength, 4, 'shared byteLength');
    eq(y.subarray(1).byteOffset, 4, 'shared byteOffset');
    eq(x.slice(1, 3).buffer instanceof ArrayBuffer, true, 'slice of shared');
  }
}

console.log('ok');
