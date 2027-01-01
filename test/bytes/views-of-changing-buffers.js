// DataViews nothing is known about, on buffers that get longer and shorter, are moved away or can't be written
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)}, not ${String(b)}`); };
const caught = f => { try { return f(); } catch (e) { return e instanceof RangeError ? 'RangeError' : e instanceof TypeError ? 'TypeError' : String(e); } };
const get = (v, at) => caught(() => v.getUint8(at)), put = (v, at, x) => caught(() => v.setUint8(at, x) ?? 'written'), two = (v, at) => caught(() => v.getUint16(at));
const all = (v, n) => caught(() => { let s = ''; for (let i = 0; i < n; i++) s += v.getUint8(i) + ' '; return s; });

const buffer = new ArrayBuffer(8, { maxByteLength: 16 });
new Uint8Array(buffer).set([ 1, 2, 3, 4, 5, 6, 7, 8 ]);
const whole = any(new DataView(buffer)), tail = any(new DataView(buffer, 4)), part = any(new DataView(buffer, 2, 4)), none = any(new DataView(buffer, 8)), empty = any(new DataView(buffer, 3, 0));
const looks = () => [ whole, tail, part, none, empty ].map(v => [ get(v, 0), get(v, 3), two(v, 3), get(v, 4) ].join()).join(' ');
eq(looks(), '1,4,1029,5 5,8,RangeError,RangeError 3,6,RangeError,RangeError RangeError,RangeError,RangeError,RangeError RangeError,RangeError,RangeError,RangeError', 'at first');
eq(all(whole, 8) + all(part, 4), '1 2 3 4 5 6 7 8 3 4 5 6 ', 'loops');
buffer.resize(5);
eq(looks(), '1,4,1029,5 5,RangeError,RangeError,RangeError TypeError,TypeError,TypeError,TypeError TypeError,TypeError,TypeError,TypeError RangeError,RangeError,RangeError,RangeError', 'shorter');
eq(all(whole, 5) + all(part, 4), '1 2 3 4 5 TypeError', 'loops, shorter');
eq([ put(part, 0, 9), put(whole, 5, 9), put(whole, 4, 9), put(tail, 0, 8) ].join(), 'TypeError,RangeError,written,written', 'writes, shorter');
buffer.resize(6);
eq(looks(), '1,4,1032,8 8,RangeError,RangeError,RangeError 3,0,RangeError,RangeError TypeError,TypeError,TypeError,TypeError RangeError,RangeError,RangeError,RangeError', 'just long enough');
eq([ put(part, 3, 9), put(part, 4, 9) ].join(), 'written,RangeError', 'writes, just long enough');
buffer.resize(16);
eq(all(whole, 16), '1 2 3 4 8 9 0 0 0 0 0 0 0 0 0 0 ', 'longer');
eq(get(none, 7), 0, 'the end, longer');
eq(all(part, 5), 'RangeError', 'longer, but not this one');
buffer.resize(0);
eq(looks(), 'RangeError,RangeError,RangeError,RangeError TypeError,TypeError,TypeError,TypeError TypeError,TypeError,TypeError,TypeError TypeError,TypeError,TypeError,TypeError TypeError,TypeError,TypeError,TypeError', 'nothing left');

// one that never changes isn't affected by the others
const fixed = any(new DataView(new Uint8Array([ 9, 8, 7 ]).buffer, 1));
eq(all(fixed, 2) + put(fixed, 0, 1) + all(fixed, 2), '8 7 written1 7 ', 'fixed');

// moved away
const given = new Uint8Array([ 1, 2, 3, 4 ]).buffer, old = any(new DataView(given)), none2 = any(new DataView(given, 4));
eq(all(old, 4), '1 2 3 4 ', 'before');
const taken = given.transfer(), fresh = any(new DataView(taken));
eq([ get(old, 0), put(old, 0, 1), two(old, 9), get(none2, 0), all(old, 1), all(old, 0) ].join(), 'TypeError,TypeError,TypeError,TypeError,TypeError,', 'after');
eq(all(fresh, 4) + all(fixed, 2), '1 2 3 4 1 7 ', 'where it is now');
eq(caught(() => old.getUint8(-1)), 'RangeError', 'the place is looked at first');
const sent = any(new DataView(taken)); structuredClone(taken, { transfer: [ taken ] });
eq(get(sent, 0) + get(fresh, 0), 'TypeErrorTypeError', 'sent away');
const longer = new ArrayBuffer(4).transfer(8), wide = any(new DataView(longer));
eq([ put(wide, 7, 3), get(wide, 7), get(wide, 8) ].join(), 'written,3,RangeError', 'longer than it was');

// shared ones only get longer
const shared = new SharedArrayBuffer(4, { maxByteLength: 8 }), view = any(new DataView(shared)), start = any(new DataView(shared, 0, 2));
eq([ put(view, 3, 5), put(view, 4, 5), put(start, 1, 6), put(start, 2, 6) ].join(), 'written,RangeError,written,RangeError', 'shared');
shared.grow(8);
eq(all(view, 8) + get(start, 2), '0 6 0 5 0 0 0 0 RangeError', 'shared, longer');

// not to be written
if (ArrayBuffer.prototype.transferToImmutable) {
  const kept = new Uint8Array([ 1, 2, 3 ]).buffer.transferToImmutable(), v = any(new DataView(kept)), w = any(new DataView(kept.sliceToImmutable(1)));
  eq(all(v, 3) + all(w, 2), '1 2 3 2 3 ', 'immutable');
  eq([ put(v, 0, 9), put(v, 9, 9), put(w, 1, 9) ].join(), 'TypeError,TypeError,TypeError', 'writes to immutable ones');
  let asked = 0;
  eq(put(v, { valueOf() { asked++; return 0; } }, 1), 'TypeError', 'before anything is asked');
  eq(asked, 0, 'nothing is asked');
  eq(all(v, 3), '1 2 3 ', 'still there');
}
