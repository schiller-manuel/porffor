// top-level code that is long enough to be split into several functions, and an object with many properties
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const S = { n: 0, log: [] };
const step = x => { S.n += x; S.log.push(S.n); return S.n; };
S.a1 = step(1);
S.a2 = step(1);
S.a3 = step(1);
S.a4 = step(1);
S.a5 = step(1);
S.a6 = step(1);
S.a7 = step(1);
S.a8 = step(1);
S.a9 = step(1);
S.f1 = () => S.a1 + S.f2();
S.f2 = () => S.a2 + S.last;
S.b1 = step(2);
S.b2 = step(2);
S.b3 = step(2);
S.b4 = step(2);
S.b5 = step(2);
S.b6 = step(2);
S.b7 = step(2);
S.b8 = step(2);
S.b9 = step(2);
let between = S.b9;
S.c1 = step(3);
S.c2 = step(3);
S.c3 = step(3);
S.c4 = step(3);
S.c5 = step(3);
S.c6 = step(3);
S.c7 = step(3);
S.c8 = step(3);
S.c9 = step(3);
S.last = between + S.c9;
same('numbers', [ S.a1, S.a9, S.b1, S.b9, S.c1, S.c9, S.last, S.n, S.log.length ], [ 1, 9, 11, 27, 30, 54, 81, 54, 27 ]);
same('functions', S.f1(), 1 + 2 + 81);
S.a1 = 'text';
S.f2 = () => '!';
same('replaced', S.f1(), 'text!');
const D = {};
D.p01 = 1; D.p02 = 2; D.p03 = 3; D.p04 = 4; D.p05 = 5; D.p06 = 6; D.p07 = 7; D.p08 = 8; D.p09 = 9; D.p10 = 10;
D.p11 = () => D.p01 + D.p20; D.p12 = () => D.p11() + D.p19(); D.p13 = 13; D.p14 = [ 14 ]; D.p15 = 'text'; D.p16 = null; D.p17 = undefined; D.p18 = { a: 1 }; D.p19 = () => D.p18.a++; D.p20 = 20;
same('many', [ D.p12(), D.p12(), D.p18.a, D.p01 + D.p10, D.p14[0], D.p15.length, D.p16, D.p17 === undefined ], [ 22, 23, 3, 11, 14, 4, null, true ]);

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
