// arithmetic on values nothing is known about, of every kind. each number stands for what one value gives with all others
export const later = x => process.argv.length > 99 ? null : x;
export const values = [ 1, 0, -0, NaN, Infinity, 2.5, 'a', '7', '', ' 12 ', null, undefined, true, false, Symbol('s'), {}, [], [ 5 ], [ 1, 2 ], Object(3), Object('4'), 1e300, -7, 4294967296, -2147483648 ].map(later);

const two = {
  minus: (a, b) => a - b, times: (a, b) => a * b, by: (a, b) => a / b, rest: (a, b) => a % b, power: (a, b) => a ** b, plus: (a, b) => a + b,
  and: (a, b) => a & b, or: (a, b) => a | b, xor: (a, b) => a ^ b, left: (a, b) => a << b, right: (a, b) => a >> b, far: (a, b) => a >>> b,
  less: (a, b) => a < b, most: (a, b) => a <= b, same: (a, b) => a == b, mixed: (a, b) => (a - b) * (a + 1) - (b * b | 0)
};
const one = {
  negative: a => -a, number: a => +a, not: a => ~a, after: a => { const b = a++; return typeof b + b + a; }, before: a => { --a; return a; }, kept: a => { a += 1; a -= 1; a *= 2; return a; },
  kind: a => typeof (a * 1) + typeof (a + 1) + typeof -a
};
const said = f => { try { const r = f(); return typeof r + String(r) + (Object.is(r, -0) ? 'minus' : ''); } catch (e) { return e.name; } };
const hash = (h, s) => { for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h; };
export const rows = values => [
  ...Object.keys(two).map(k => k + ' ' + values.map(a => (values.reduce((h, b) => hash(h, said(() => two[k](a, b))), 7) >>> 12).toString(36)).join(' ')),
  ...Object.keys(one).map(k => k + ' ' + values.map(a => (hash(7, said(() => one[k](a))) >>> 12).toString(36)).join(' '))
];
export const check = (got, want) => {
  let wrong = 0;
  got.forEach((x, i) => { if (x !== want[i]) { wrong++; console.log(`got      ${x}\nexpected ${want[i]}`); } });
  if (wrong || got.length !== want.length) throw new Error(wrong + ' wrong');
};
check(rows(values), [
  'minus fdqr 51e6 icpr c8ce 3u9m ig7k c8ce 7qis 51e6 c61x 51e6 c8ce fdqr 51e6 lvwo c8ce 51e6 lif8 c8ce 260h jemi h194 crkx dl0w lsjk',
  'times kyph ix5b f0fc c8ce 2xgx e95x c8ce dmc3 ix5b dfaq ix5b c8ce kyph ix5b lvwo c8ce ix5b dkg5 c8ce 6rc2 ieg9 hfkp ja5g 13po 2eey',
  'by cjy3 9w4x ko9e c8ce few 74xw c8ce 8o40 9w4x guph 9w4x c8ce cjy3 9w4x lvwo c8ce 9w4x 94xt c8ce lir5 cn1i arbs di3p iaq0 fz62',
  'rest 4m2r 96qk b9j c8ce c8ce l6zb c8ce 75on 96qk b81a 96qk c8ce 4m2r 96qk lvwo c8ce 96qk 8nsc c8ce fxef 3gds fuwe l7hj 7yql e53o',
  'power b1fj 3xy2 4czw hr5e 9x7b cm8c hr5e awmw 3xy2 idot 3xy2 hr5e b1fj 3xy2 lvwo hr5e 3xy2 jrbs hr5e lokq 1e9z ajuy 3ypt bme3 ma2f',
  'plus 9xtq 5egi idd3 gh45 1bcj 9so lc1z 6ogv 60i 61kg fz5s 7xcu 5b4k fqsl lvwo j5t 60i 1p8e mcbj j0k7 ag5q 3ujf bocn g6j1 4204',
  'and fv0c fgqf fgqf fgqf fgqf 4uwp fgqf hkg6 fgqf 9p0y fgqf fgqf fv0c fgqf lvwo fgqf fgqf 5p6r fgqf 596n 5awu fgqf 6q7o fgqf 7dxb',
  'or 37db 22xt 22xt 22xt 22xt bbmk 22xt 98h4 22xt hgre 22xt 22xt 37db 22xt lvwo 22xt 22xt mgvi 22xt cg21 lcg1 22xt 6sio 22xt d73y',
  'xor 5jzj 22xt 22xt 22xt 22xt jlp 22xt 2i8p 22xt 5zem 22xt 22xt 5jzj 22xt lvwo 22xt 22xt e7lu 22xt 40nf hk0 22xt lw9v 22xt i7k8',
  'left bavt fgqf fgqf fgqf fgqf 7h9l fgqf b17p fgqf eilp fgqf fgqf bavt fgqf lvwo fgqf fgqf 8iof fgqf hwyz v7w fgqf 5vc7 fgqf hf94',
  'right cz7c fgqf fgqf fgqf fgqf anjk fgqf avjb fgqf is7e fgqf fgqf cz7c fgqf lvwo fgqf fgqf foq6 fgqf 860h i699 fgqf ifhk fgqf a1zl',
  'far cz7c fgqf fgqf fgqf fgqf anjk fgqf avjb fgqf is7e fgqf fgqf cz7c fgqf lvwo fgqf fgqf foq6 fgqf 860h i699 fgqf c1kd fgqf 3a7l',
  'less 1aqw c3bd c3bd fwoy fwoy 8sdh fwoy 81il b921 a5b c3bd fwoy 1aqw c3bd lvwo guh9 b921 5osh jluw ezbu hv9o hlpi h1sl db3r b2o',
  'most c3bd h1sl h1sl fwoy hlpi 1aqw guh9 5osh 1vdg 2zq0 h1sl fwoy c3bd h1sl lvwo 2rm1 1vdg hv9o 2e5y 8sdh iolu db3r b2o 3yyb 9fqe',
  'same e8wu bf0s bf0s 7mi7 l0jx 4hqf 7zcg xb bf0s h5lg 3x6p 3x6p e8wu bf0s 11s gyw7 bf0s j1mi lqyu fix5 k2sr hc44 agff fdy2 7hxk',
  'mixed 7hdu 7uqv 106t c8ce 3u9m 5nc2 c8ce es5i 7uqv c8ce 7uqv c8ce 7hdu 7uqv lvwo c8ce 7uqv fw1u c8ce s3e n6x g6na 3c73 8hqg 5apa',
  'negative dtk3 byzv 8f58 1fob 3dvm m0o2 1fob dtk3 byzv 1fo3 byzv 1fob dtk3 byzv 5vof 1fob byzv dtk3 1fob dtk3 dtk3 b2co 8f58 8wsa kv6f',
  'number 8f58 8f58 byzv 1fob 5m8z 1fo4 1fob 8f58 8f58 dtk3 8f58 1fob 8f58 8f58 5vof 1fob 8f58 8f58 1fob 8f58 8f58 c2mz dtk3 ja70 ahrp',
  'not dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 1fo3 dtk3 dtk3 dtk3 dtk3 5vof dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 8f58 dtk3 kv6f',
  'after f5dp f5dp f5dp 4fc i1y4 i5hi 4fc f5dp f5dp hk46 f5dp 4fc f5dp f5dp 5vof 4fc f5dp f5dp 4fc f5dp f5dp 9az4 hk3e 25pm k4oe',
  'before 8f58 dtk3 dtk3 1fob 5m8z 1fo4 1fob 8f58 dtk3 dtk3 dtk3 1fob 8f58 dtk3 5vof 1fob dtk3 8f58 1fob 8f58 8f58 c2mz dtk3 ja70 ahrp',
  'kept 8f58 8f58 8f58 1fob 5m8z 8f58 1fob 1fo4 8f58 1fob 8f58 1fob 8f58 8f58 5vof 1fob 8f58 1fo4 1fob 8f58 dtk3 c815 1fo3 vqr 8wsa',
  'kind 6y8o 6y8o 6y8o 6y8o 6y8o 6y8o 1umt 1umt 1umt 1umt 6y8o 6y8o 6y8o 6y8o 5vof 1umt 1umt 1umt 1umt 6y8o 1umt 6y8o 6y8o 6y8o 6y8o'
]);
