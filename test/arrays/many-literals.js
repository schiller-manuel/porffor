// arrays written in many places and used in one become one kind, and what each place puts in has to stay as it is
const text = v => Object.is(v, -0) ? '-0' : String(v);
const check = (what, want) => { if (seen.join() !== want) throw new Error(`${what}: ${seen.join()} instead of ${want}`); seen = []; };
let seen = [];
const show = list => { seen.push(list.map(text).join(' ')); };

const all = n => {
  show([ -n, 0 ]); show([ -n, 1 ]); show([ -n, 2 ]); show([ -n, 3 ]); show([ -n, 4 ]);
  show([ -n, 5 ]); show([ -n, 6 ]); show([ -n, 7 ]); show([ -n, 8 ]); show([ -n, 9 ]);
  show([ -n, 10 ]); show([ -n, 11 ]); show([ -n, 12 ]); show([ -n, 13 ]); show([ -n, 14 ]);
  show([ -n, 15 ]); show([ -n, 16 ]); show([ -n, 17 ]); show([ -n, 18 ]); show([ -n, 19 ]);
  show([ -n, 20 ]); show([ -n, 21 ]); show([ -n, 22 ]); show([ -n, 23 ]); show([ -n, 24 ]);
  show([ -n, 25 ]); show([ -n, 26 ]); show([ -n, 27 ]); show([ -n, 28 ]); show([ -n, 29 ]);
};
for (const n of [ 0, 3 ]) { all(n); check(`from ${n}`, Array.from({ length: 30 }, (_, i) => `${text(-n)} ${i}`).join()); }

{ const a = 0, b = 1; show([ a, b ]); } { const a = 1, b = 2; show([ a, b, a + b ]); } { const a = 2, b = 3; show([ a, b, a + b ]); } { const a = -0, b = 3, sum = () => a + b; show([ a, b, sum() ]); }
{ const a = 4, b = 5; show([ a, b, a + b ]); } { const a = 5, b = 6; show([ a, b, a + b ]); } { const a = 6, b = 7; show([ a, b ]); } { const a = 7, b = 8; show([ a, b, a + b ]); }
{ const a = 8, b = 9; show([ a, b, a + b ]); } { const a = 9, b = 10; show([ a, b ]); } { const a = -0, b = 10, sum = () => a + b; show([ a, b, sum() ]); } { const a = 11, b = 12; show([ a, b, a + b ]); }
{ const a = 12, b = 13; show([ a, b ]); } { const a = 13, b = 14; show([ a, b, a + b ]); } { const a = 14, b = 15; show([ a, b, a + b ]); } { const a = 15, b = 16; show([ a, b ]); }
{ const a = 16, b = 17; show([ a, b, a + b ]); } { const a = -0, b = 17, sum = () => a + b; show([ a, b, sum() ]); } { const a = 18, b = 19; show([ a, b ]); } { const a = 19, b = 20; show([ a, b, a + b ]); }
{ const a = 20, b = 21; show([ a, b, a + b ]); } { const a = 21, b = 22; show([ a, b ]); } { const a = 22, b = 23; show([ a, b, a + b ]); } { const a = 23, b = 24; show([ a, b, a + b ]); }
{ const a = -0, b = 24, sum = () => a + b; show([ a, b, sum() ]); } { const a = 25, b = 26; show([ a, b, a + b ]); } { const a = 26, b = 27; show([ a, b, a + b ]); } { const a = 27, b = 28; show([ a, b ]); }
{ const a = 28, b = 29; show([ a, b, a + b ]); } { const a = 29, b = 30; show([ a, b, a + b ]); } { const a = 30, b = 31; show([ a, b ]); } { const a = -0, b = 31, sum = () => a + b; show([ a, b, sum() ]); }
{ const a = 32, b = 33; show([ a, b, a + b ]); } { const a = 33, b = 34; show([ a, b ]); } { const a = 34, b = 35; show([ a, b, a + b ]); } { const a = 35, b = 36; show([ a, b, a + b ]); }
{ const a = 36, b = 37; show([ a, b ]); } { const a = 37, b = 38; show([ a, b, a + b ]); } { const a = -0, b = 38, sum = () => a + b; show([ a, b, sum() ]); } { const a = 39, b = 40; show([ a, b ]); }
check('blocks', '0 1,1 2 3,2 3 5,-0 3 3,4 5 9,5 6 11,6 7,7 8 15,8 9 17,9 10,-0 10 10,11 12 23,12 13,13 14 27,14 15 29,15 16,16 17 33,-0 17 17,18 19,19 20 39,20 21 41,21 22,22 23 45,23 24 47,-0 24 24,25 26 51,26 27 53,27 28,28 29 57,29 30 59,30 31,-0 31 31,32 33 65,33 34,34 35 69,35 36 71,36 37,37 38 75,-0 38 38,39 40');
