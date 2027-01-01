// properties of unknown objects where only numbers go on: not there, inherited, got, and every kind of NaN, which looks most like something else
const values = { nan: 0 / 0, minus: -(0 / 0), other: new Float64Array(new BigUint64Array([ 0xfff8000000000000n ]).buffer)[0], odd: new Float64Array(new BigUint64Array([ 0xfff8080000000000n ]).buffer)[0], zero: 0, below: -0, big: 7n, none: undefined, text: '5', first: 'f' };
const text = process.argv.length > 99 ? '[]' : '[{"v":1},{"v":2},{"v":3},{"v":4},{"v":5},{"v":6},{"v":7},{"v":8}]';
const eight = () => JSON.parse(text);
const ways = {
  gone: l => { l[5] = JSON.parse('{}'); }, renamed: l => { l[5] = JSON.parse('{"w":6}'); }, deleted: l => { delete l[5].v; }, inherited: l => { l[5] = Object.create(l[4]); },
  got: l => { Object.defineProperty(l[5], 'v', { get: () => 60 }); }, 'got none': l => { Object.defineProperty(l[5], 'v', { get() {} }); }, primitive: l => { l[5] = 'text'; }, list: l => { l[5] = [ 6 ]; }
};
for (const k in values) ways[k] = l => { l[5].v = values[k]; };
const uses = {
  sum(l) { let n = 0; for (let i = 0; i < l.length; i++) n += l[i].v; return n; },
  sign(l) { let n = 1; for (let i = 0; i < l.length; i++) n = l[i].v * -n; return 1 / n; },
  whole(l) { let n = 0; for (let i = 0; i < l.length; i++) n = n * 3 + (l[i].v | 0) | 0; return n; },
  below(l) { let n = 0; for (let i = 0; i < l.length; i++) if (l[i].v < 5) n++; return n; },
  above(l) { let n = 0; for (let i = 0; i < l.length; i++) if (!(l[i].v >= 3)) n++; return n; },
  each(l) { let n = 0; for (const x of l) { const { v } = x; n = n * 2 - v; } return n; },
  both(l) { let n = 0; for (let i = 1; i < l.length; i++) { const d = l[i].v - l[i - 1].v; n += d * d; } return n; },
  order(l) { let n = 0; for (let i = 1; i < l.length; i++) n = n * 2 + (l[i].v > l[i - 1].v) + (l[i].v <= l[i - 1].v) * 3; return n; },
  index(l) { const t = [ 1, 2, 4, 8, 16, 32, 64, 128, 256 ]; let n = 0; for (let i = 0; i < l.length; i++) n += t[l[i].v] ?? 1000; return n; },
  write(l) { for (let i = 0; i < l.length; i++) l[i].v -= 1; return l.map(x => String(x.v)).join(); },
  typed(l) { const t = new Float64Array(8); for (let i = 0; i < 8; i++) t[i] = l[i].v; return t.join(); }
};
const want = {
  gone: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  renamed: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  deleted: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  inherited: '35 0.000029761904761904762 4907 4 2 -498 9 135 478 0,1,2,3,4,3,6,7 1,2,3,4,5,5,7,8',
  got: '90 0.00000248015873015873 5402 4 2 -718 5839 131 1446 0,1,2,3,4,60,6,7 1,2,3,4,5,60,7,8',
  'got none': 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,undefined,6,7 1,2,3,4,5,NaN,7,8',
  primitive: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,undefined,6,7 1,2,3,4,5,NaN,7,8',
  list: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  nan: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  minus: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  other: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  odd: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  zero: '30 Infinity 4862 5 3 -478 79 135 447 0,1,2,3,4,-1,6,7 1,2,3,4,5,0,7,8',
  below: '30 -Infinity 4862 5 3 -478 79 135 447 0,1,2,3,4,-1,6,7 1,2,3,4,5,0,7,8',
  big: 'TypeError TypeError TypeError 4 2 TypeError TypeError 131 574 TypeError TypeError',
  none: 'NaN NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8',
  text: '15578 0.000029761904761904762 4907 4 2 -498 9 135 478 0,1,2,3,4,4,6,7 1,2,3,4,5,5,7,8',
  first: '15f78 NaN 4862 4 3 NaN NaN 121 1446 0,1,2,3,4,NaN,6,7 1,2,3,4,5,NaN,7,8'
};
let wrong = 0;
// the second time every place has seen them all
for (let again = 0; again < 2; again++) for (const way in ways) {
  const got = Object.keys(uses).map(use => {
    const l = eight();
    ways[way](l);
    try { uses[use](eight()); const x = uses[use](l); return Object.is(x, -0) ? '-0' : String(x); } catch (e) { return e.name; }
  }).join(' ');
  if (got !== want[way]) { wrong++; console.log(`${way}\n got      ${got}\n expected ${want[way]}`); }
}
if (wrong) throw new Error(wrong + ' wrong');
