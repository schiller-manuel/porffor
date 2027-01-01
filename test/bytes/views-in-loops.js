// loops over DataViews nothing is known about: what is looked at before a loop can change in it
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)}, not ${String(b)}`); };
const caught = f => { try { return f(); } catch (e) { return e instanceof RangeError ? 'RangeError' : e instanceof TypeError ? 'TypeError' : String(e); } };
const bytes = (n, more = 0) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = i + 1 + more; return b.buffer; };
const room = (n, most) => { const b = new ArrayBuffer(n, { maxByteLength: most }), v = new DataView(b); for (let i = 0; i < n; i++) v.setUint8(i, i + 1); return b; };

// every place and nothing else
const sum = (v, from, to, step) => { let s = 0; for (let i = from; i < to; i += step) s += v.getUint8(i); return s; };
const back = (v, from) => { let s = 0; for (let i = from; i >= 0; i--) s = s * 3 + v.getInt16(i, true) | 0; return s; };
const copy = (to, from, n) => { for (let i = 0; i < n; i++) to.setUint8(i, from.getUint8(i) ^ 255); return to; };
const words = (v, n) => { let s = 0; for (let i = 0; i < n; i++) s = (s ^ v.getUint32(i * 4, true)) >>> 0; return s; };
const doubles = (v, n) => { for (let i = 0; i < n; i++) v.setFloat64(i * 8, i / 2); let s = 0; for (let i = 0; i < n; i++) s += v.getFloat64(i << 3); return s; };
const halves = (v, n) => { let s = 0; for (let i = 0; i < n; i += .5) s += v.getUint8(i); return s; };
{
  const v = any(new DataView(bytes(10)));
  eq(sum(v, 0, 10, 1), 55, 'all');
  eq(sum(v, 3, 7, 2), 4 + 6, 'some');
  eq(caught(() => sum(v, 0, 11, 1)), 'RangeError', 'one too many');
  eq(caught(() => sum(v, -1, 3, 1)), 'RangeError', 'one too early');
  eq(sum(v, 5, 5, 1), 0, 'none');
  eq(sum(any(null), 5, 5, 1), 0, 'none of nothing');
  eq(caught(() => sum(any(null), 5, 6, 1)), 'TypeError', 'of nothing');
  eq(halves(v, 3), 2 * (1 + 2 + 3), 'places between two');
  eq(back(v, 8), [ 8, 7, 6, 5, 4, 3, 2, 1, 0 ].reduce((s, i) => s * 3 + (i + 1 | i + 2 << 8) | 0, 0), 'backwards');
  eq(caught(() => back(v, 9)), 'RangeError', 'backwards from too far');
  const to = new Uint8Array(12);
  copy(any(new DataView(to.buffer, 1, 10)), v, 10);
  eq(to.join(), '0,254,253,252,251,250,249,248,247,246,245,0', 'copied');
  eq(caught(() => copy(any(new DataView(to.buffer, 4, 4)), v, 5)), 'RangeError', 'no room');
  eq(to.join(), '0,254,253,252,254,253,252,251,247,246,245,0', 'what had room is there');
  eq(words(any(new DataView(bytes(16))), 4), (0x04030201 ^ 0x08070605 ^ 0x0c0b0a09 ^ 0x100f0e0d) >>> 0, 'words');
  eq(doubles(any(new DataView(new ArrayBuffer(80))), 10), 22.5, 'doubles');
  // the same one under two names
  const same = new Uint8Array(bytes(6)), twice = any(new DataView(same.buffer));
  copy(twice, twice, 6);
  eq(same.join(), '254,253,252,251,250,249', 'onto itself');
}

// one call does something to the others: w.setUint8(at, …) asks at for a number
const around = (v, w, at, n) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = v.getUint8(i);
    w.setUint8(at, i);
    const b = v.getUint8(i);
    s += a + ':' + b + ' ';
  }
  return s;
};
const numbers = (v, w, at, n) => {
  let s = 0;
  for (let i = 0; i < n; i++) {
    s = s * 10 + v.getUint8(i);
    w.setUint8(at, i);
    s = s * 10 + v.getUint8(i);
  }
  return s;
};
const writes = (v, w, at, n) => {
  for (let i = 0; i < n; i++) {
    v.setUint8(i, 50 + i);
    w.setUint8(at, i);
    v.setUint16(i, 60 + i);
  }
  return 'done';
};
const when = (turn, f) => { let n = 0; return any({ valueOf() { if (n++ === turn) f(); return 0; } }); };
const spare = () => any(new DataView(new ArrayBuffer(4)));
for (const turn of [ 0, 2, 3 ]) {
  const nothing = () => any(new DataView(bytes(4)));
  eq(numbers(nothing(), spare(), when(turn, () => {}), 4), 11223344, 'nothing happens');
  eq(around(nothing(), spare(), when(turn, () => {}), 4), '1:1 2:2 3:3 4:4 ', 'nothing happens, texts');

  const shrink = () => { const b = room(8, 16); return [ any(new DataView(b)), any(new DataView(b, 0, 4)), when(turn, () => b.resize(turn)) ]; };
  for (const k of [ 0, 1 ]) for (const f of [ numbers, around ]) {
    const all = shrink();
    eq(caught(() => f(all[k], spare(), all[2], 4)), k || turn ? k ? 'TypeError' : 'RangeError' : 'RangeError', `shorter in turn ${turn}, view ${k}, ${f.name}`);
  }
  const again = () => { const b = room(4, 16); return [ any(new DataView(b)), any(new DataView(b, 0, 4)), when(turn, () => { b.resize(1); b.resize(8); }) ]; };
  for (const k of [ 0, 1 ]) {
    const all = again(), want = [ 1, 2, 3, 4 ].map((x, i) => `${x}`.concat(':', i < turn || i === 0 ? x : 0)).map((x, i) => i > turn ? '0:0' : x).join(' ') + ' ';
    eq(around(all[k], spare(), all[2], 4), want, `shorter and longer in turn ${turn}, view ${k}`);
  }
  const gone = () => { const b = bytes(4); return [ any(new DataView(b)), when(turn, () => b.transfer()) ]; };
  for (const f of [ numbers, around, writes ]) { const all = gone(); eq(caught(() => f(all[0], spare(), all[1], 3 + (turn === 3))), 'TypeError', `moved away in turn ${turn}, ${f.name}`); }

  // written where it is, and where it isn't any more
  const b = bytes(8), v = any(new DataView(b)); let moved;
  eq(caught(() => writes(v, spare(), when(turn, () => { moved = new Uint8Array(b.transfer()); }), 5)), 'TypeError', 'writes to what moved away');
  eq(moved.join(), { 0: '50,2,3,4,5,6,7,8', 2: '0,0,52,4,5,6,7,8', 3: '0,0,0,53,5,6,7,8' }[turn], 'what was written before in turn ' + turn);
}

// the variable gets another one, from a function that is called by what is asked for
{
  const first = new DataView(bytes(4)), second = new DataView(bytes(4, 100));
  let current = any(first);
  const swap = when(1, () => { current = any(second); });
  const w = spare(); let s = '';
  for (let i = 0; i < 4; i++) {
    s += current.getUint8(i) + ' ';
    w.setUint8(swap, 0);
  }
  eq(s, '1 2 103 104 ', 'another one');
}
const held = (o, w, at, n) => { let s = 0; for (let i = 0; i < n; i++) { s += o.view.getUint8(i); w.setUint8(at, i); } return s; };
{
  const o = { view: any(new DataView(bytes(4))) };
  eq(held(o, spare(), when(1, () => { o.view = any(new DataView(bytes(4, 100))); }), 4), 1 + 2 + 103 + 104, 'another one in an object');
}

// the collector runs while a loop only has the address of the bytes
{
  const litter = { valueOf() { let all = []; for (let i = 0; i < 2000; i++) all.push({ i, list: [ i, i + 1 ] }); if (typeof globalThis.gc === 'function') globalThis.gc(); return all.length & 3; } };
  const make = n => any(new DataView(bytes(n)));
  let s = 0;
  for (let k = 0; k < 20; k++) s += sum(make(100), 0, 100, 1) + numbers(make(3), spare(), any(litter), 3);
  eq(s, 20 * (5050 + 112233), 'with the collector');
}

// the same one as elements and as a view, and loops in loops
const both = (v, n) => { let s = 0; for (let i = 0; i < n; i++) { const e = v[i]; if (typeof e === 'number') s += e * 1000; s += v.getUint8(i); } return s; };
const table = (v, rows, columns) => { let s = 0; for (let y = 0; y < rows; y++) { s += v.getUint8(y); for (let x = 0; x < columns; x++) { if (x === y) continue; if (x > 5) break; s += v.getUint8(y * columns + x) << 4; } } return s; };
{
  const v = any(new DataView(bytes(4)));
  eq(both(v, 4), 10, 'no elements');
  v[2] = 7;
  eq(both(v, 4), 7010, 'own elements');
  const buffer = Buffer.from([ 1, 2, 3 ]);
  buffer.getUint8 = function (at) { return this[at] * 2; };
  eq(both(any(buffer), 3), 6012, 'elements and a method');
  let want = 0;
  for (let y = 0; y < 3; y++) { want += y + 1; for (let x = 0; x < 8; x++) if (x !== y && x < 6) want += y * 8 + x + 1 << 4; }
  eq(table(any(new DataView(bytes(24))), 3, 8), want, 'a loop in a loop');
  eq(caught(() => table(any(new DataView(bytes(23))), 3, 8)), want, 'the last one is not read');
  eq(caught(() => table(any(new DataView(bytes(21))), 3, 8)), 'RangeError', 'one that is read');
}

// loops that wait
function* rows(v, n) { for (let y = 0; y < n; y++) { let s = 0; for (let x = 0; x < 4; x++) s += v.getUint8(y * 4 + x); const got = yield s; if (got) v = got; } }
const later = async (v, n) => { let s = 0; for (let i = 0; i < n; i++) s += v.getUint8(i); await null; for (let i = 0; i < n; i++) s += await v.getUint8(i); for (let i = 0; i < n; i++) s += v.getUint16(i) & 255; return s; };
{
  const all = rows(any(new DataView(bytes(8))), 4);
  eq(all.next().value, 10, 'first row');
  eq(all.next(any(new DataView(bytes(16, 10)))).value, 66, 'second row of another one');
  eq(all.next().value, 82, 'third row');
  eq(caught(() => all.next(any(new DataView(new ArrayBuffer(13)))).value), 'RangeError', 'fourth row');
  const b = room(6, 8), v = any(new DataView(b));
  const first = later(v, 5).then(s => eq(s, 15 + 15 + 20, 'after waiting'));
  const second = first.then(() => { const p = later(any(new DataView(b)), 5); b.resize(3); return p; }).then(() => 'nothing', e => e.constructor.name).then(s => eq(s, 'RangeError', 'shorter after waiting'));
  second.catch(e => { console.log(e); process.exitCode = 1; });
}

// too long to be written twice
const long = (v, w, at, n) => {
  let s = 0;
  for (let i = 0; i < n; i++) {
    s += v.getUint8(i) + v.getUint8(i + 1) * 2 + v.getUint8(i + 2) * 3 + v.getUint8(i + 3) * 4 + v.getUint8(i + 4) * 5 + v.getUint8(i + 5) * 6 + v.getUint8(i + 6) * 7 + v.getUint8(i + 7) * 8;
    s ^= v.getInt8(i) - v.getInt8(i + 1) * 2 - v.getInt8(i + 2) * 3 - v.getInt8(i + 3) * 4 - v.getInt8(i + 4) * 5 - v.getInt8(i + 5) * 6 - v.getInt8(i + 6) * 7 - v.getInt8(i + 7) * 8;
    s += v.getUint16(i) + v.getUint16(i + 1) * 2 + v.getUint16(i + 2) * 3 + v.getUint16(i + 3) * 4 + v.getUint16(i + 4) * 5 + v.getUint16(i + 5) * 6 + v.getUint16(i + 6) * 7 + v.getUint16(i + 7) * 8;
    s ^= v.getInt16(i) - v.getInt16(i + 1) * 2 - v.getInt16(i + 2) * 3 - v.getInt16(i + 3) * 4 - v.getInt16(i + 4) * 5 - v.getInt16(i + 5) * 6 - v.getInt16(i + 6) * 7 - v.getInt16(i + 7) * 8;
    w.setUint8(at, i);
    s += v.getUint32(i) % 1000 + v.getUint32(i + 1) % 1000 * 2 + v.getUint32(i + 2) % 1000 * 3 + v.getUint32(i + 3) % 1000 * 4 + v.getUint32(i + 4) % 1000 * 5 + v.getUint32(i + 5) % 1000 * 6;
    s ^= v.getInt32(i) - (v.getInt32(i + 1) & 1023) * 2 - (v.getInt32(i + 2) & 1023) * 3 - (v.getInt32(i + 3) & 1023) * 4 - (v.getInt32(i + 4) & 1023) * 5 - (v.getInt32(i + 5) & 1023) * 6;
    s += v.getUint8(i) + v.getUint8(i + 1) * 2 + v.getUint8(i + 2) * 3 + v.getUint8(i + 3) * 4 + v.getUint8(i + 4) * 5 + v.getUint8(i + 5) * 6 + v.getUint8(i + 6) * 7 + v.getUint8(i + 7) * 8;
    v.setInt16(i, s); v.setUint8(i + 2, s >> 3); v.setInt8(i + 3, s >> 5); v.setUint32(i + 4, s); v.setInt32(i + 5, s * 3);
  }
  return s;
};
{
  // the same with one that is known
  const known = (v, n) => { let s = ''; for (let i = 0; i < n; i++) s += v.getUint8(i) + ' '; return s; };
  const one = room(40, 64), two = room(40, 64), a = any(new DataView(one)), b = any(new DataView(two));
  const quiet = long(a, spare(), any(0), 30), loud = long(b, spare(), when(4, () => { two.resize(64); }), 30);
  eq(quiet, loud, 'the same in both');
  eq(known(new DataView(one), 40), known(new DataView(two), 40), 'and written the same');
  eq(caught(() => long(a, spare(), when(4, () => one.resize(20)), 30)), 'RangeError', 'shorter in between');
  eq(quiet, -384494013, 'what comes out');
  eq(known(new DataView(two), 40), '233 1 172 224 156 227 211 233 209 19 15 98 174 156 204 102 193 108 208 232 149 13 158 1 75 132 112 16 24 22 67 200 178 233 187 63 66 201 39 40 ', 'what is left');
}
