// x++, ++x, x-- and --x on values nothing is known about: the old value is a number or a BigInt, everything else is converted once
const zero = process.argv.length > 20 ? 1 : 0;
let asked = 0;
const give = v => ({ valueOf() { asked++; return v; } });
const values = [ 1, -0, 1.5, NaN, Infinity, 2 ** 53, 5n, -1n, 2n ** 70n, '7', ' 8 ', 'x', '', null, undefined, true, give(4), give(9n), give('6'), [ 3 ], [], {} ];
const show = v => typeof v === 'bigint' ? v + 'n' : Object.is(v, -0) ? '-0' : String(v);
const box = { x: null };
function each(x) {
  let a = x, b = x, c = x, d = x;
  const r = [ a++, a, ++b, b, c--, c, --d, d ].map(show);
  box.x = x;
  r.push(show(box.x++), show(box.x), show(--box.x));
  const l = [ x ];
  r.push(show(l[zero]--), show(l[zero]));
  return r.join(' ');
}
const said = [];
for (let i = zero; i < values.length; i++) said.push(`${i}: ${each(values[i])}`);
said.push('asked ' + asked);
for (const f of [ x => x++, x => --x ]) {
  try { f(Symbol('s')); said.push('no error'); } catch (e) { said.push(e.name); }
}
let sum = 0;
for (let i = zero, n = 5; i < 20; i++) { sum += n--; if (i % 6 === 5) n = values[i % 3]; }
said.push(show(sum));
const want = [
  '0: 1 2 2 2 1 0 0 0 1 2 1 1 0',
  '1: -0 1 1 1 -0 -1 -1 -1 -0 1 0 -0 -1',
  '2: 1.5 2.5 2.5 2.5 1.5 0.5 0.5 0.5 1.5 2.5 1.5 1.5 0.5',
  '3: NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN',
  '4: Infinity Infinity Infinity Infinity Infinity Infinity Infinity Infinity Infinity Infinity Infinity Infinity Infinity',
  '5: 9007199254740992 9007199254740992 9007199254740992 9007199254740992 9007199254740992 9007199254740991 9007199254740991 9007199254740991 9007199254740992 9007199254740992 9007199254740991 9007199254740992 9007199254740991',
  '6: 5n 6n 6n 6n 5n 4n 4n 4n 5n 6n 5n 5n 4n',
  '7: -1n 0n 0n 0n -1n -2n -2n -2n -1n 0n -1n -1n -2n',
  '8: 1180591620717411303424n 1180591620717411303425n 1180591620717411303425n 1180591620717411303425n 1180591620717411303424n 1180591620717411303423n 1180591620717411303423n 1180591620717411303423n 1180591620717411303424n 1180591620717411303425n 1180591620717411303424n 1180591620717411303424n 1180591620717411303423n',
  '9: 7 8 8 8 7 6 6 6 7 8 7 7 6',
  '10: 8 9 9 9 8 7 7 7 8 9 8 8 7',
  '11: NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN',
  '12: 0 1 1 1 0 -1 -1 -1 0 1 0 0 -1',
  '13: 0 1 1 1 0 -1 -1 -1 0 1 0 0 -1',
  '14: NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN',
  '15: 1 2 2 2 1 0 0 0 1 2 1 1 0',
  '16: 4 5 5 5 4 3 3 3 4 5 4 4 3',
  '17: 9n 10n 10n 10n 9n 8n 8n 8n 9n 10n 9n 9n 8n',
  '18: 6 7 7 7 6 5 5 5 6 7 6 6 5',
  '19: 3 4 4 4 3 2 2 2 3 4 3 3 2',
  '20: 0 1 1 1 0 -1 -1 -1 0 1 0 0 -1',
  '21: NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN NaN',
  'asked 18',
  'TypeError',
  'TypeError',
  '5'
];
if (said.length !== want.length) throw new Error(`${said.length} lines instead of ${want.length}`);
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
