// DataViews nothing is known about whose buffers are moved away, in a program where none gets shorter in another way
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)}, not ${String(b)}`); };
const caught = f => { try { return f(); } catch (e) { return e instanceof RangeError ? 'RangeError' : e instanceof TypeError ? 'TypeError' : String(e); } };
const sum = (v, w, at, n) => {
  let s = 0;
  for (let i = 0; i < n; i++) {
    s = s * 10 + v.getUint8(i);
    w.setUint8(at, i);
  }
  return s;
};
const buffer = new Uint8Array([ 1, 2, 3, 4 ]).buffer, other = new Uint8Array([ 5, 6, 7 ]).buffer;
const all = any(new DataView(buffer)), part = any(new DataView(buffer, 1, 2)), still = any(new DataView(other));
eq(sum(all, still, 0, 4) + sum(part, still, 1, 2), 1234 + 23, 'before');

let moved;
eq(caught(() => sum(all, still, any({ valueOf() { moved ??= buffer.transfer(); return 2; } }), 4)), 'TypeError', 'in a loop');
eq([ caught(() => all.getUint8(0)), caught(() => part.getUint8(1)), caught(() => all.setUint8(0, 1)), caught(() => all.getUint8(4)) ].join(), 'TypeError,TypeError,TypeError,TypeError', 'after');
eq(sum(any(new DataView(moved)), still, 0, 4), 1234, 'where it is now');
eq(sum(still, still, 2, 3), 311, 'the others stay');
structuredClone(other, { transfer: [ other ] });
eq(caught(() => still.getUint8(0)), 'TypeError', 'sent away');
