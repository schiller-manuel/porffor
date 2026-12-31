// what is in a list has its own methods run when the list becomes text
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const f1 = o => String([ o ]);
for (const o of [ JSON.parse('{"a":1}'), { toString() { return 'own'; }, b: true } ]) say(f1(o));
const f2 = o => String([ [ o ] ]);
for (const o of [ JSON.parse('{"a":2}'), { toString() { return 'inner'; }, c: true } ]) say(f2(o));
const f3 = o => [ o, 1 ].join('+');
for (const o of [ JSON.parse('{"a":3}'), { toString: null, valueOf() { return 7; } } ]) say(f3(o));
const f4 = o => `${[ [ 0, o ], o ]}`;
for (const o of [ JSON.parse('{"a":4}'), { [Symbol.toPrimitive](h) { return h; }, d: 1 } ]) say(f4(o));
let n = 0;
const f5 = o => 'x'.concat([ o ], [ [ o ] ]);
class C { constructor(x) { this.x = x; } toString() { n++; return 'C' + this.x; } }
for (const o of [ JSON.parse('{"a":5}'), new C(1), new C(2) ]) say(f5(o));
const f6 = o => [ o ] + '';
class E2 extends Error { get name() { n++; return 'E2'; } }
for (const o of [ JSON.parse('{"a":6}'), new E2('why') ]) say(f6(o));
say(n);

const want = [
  '[object Object]',
  'own',
  '[object Object]',
  'inner',
  '[object Object]+1',
  '7+1',
  '0,[object Object],[object Object]',
  '0,string,string',
  'x[object Object][object Object]',
  'xC1C1',
  'xC2C2',
  '[object Object]',
  'E2: why',
  '5'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
