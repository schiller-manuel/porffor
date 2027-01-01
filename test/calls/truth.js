// what counts as true, for values nothing is known about
const run = process.argv.length > 0;
const euro = '\u20ac', name = [ 'a', 'b' ].join('');
const no = run ? [ undefined, null, false, 0, -0, NaN, '', euro.slice(1), name.slice(2), 0n, 5n - 5n ] : [];
const yes = run ? [ true, 1, -1, 0.5, Infinity, -Infinity, 5e-324, -5e-324, 4294967296, 1e300, 'a', '0', ' ', euro, name + euro, 1n, -1n, 10n ** 30n, Symbol(), Symbol(''), () => 0, function () {}, class {}, {}, [], [ 0 ], new Map(), new Date(NaN), /x/, new Uint8Array(0), new Number(0), new String(''), new Boolean(false), Object.create(null), new Proxy({}, {}) ] : [];
const ways = [
  x => x ? 1 : 0, x => !x ? 0 : 1, x => (x || 'other') !== 'other' ? 1 : 0, x => (x && 'other') === 'other' ? 1 : 0, x => Boolean(x) ? 1 : 0, x => { while (x) return 1; return 0; }, x => !!x === true ? 1 : 0, x => { for (; !x;) return 0; return 1; },
  x => [ x ].filter(Boolean).length, x => [ x ].filter(y => y).length, x => [ x ].some(y => y) ? 1 : 0, x => { let n = 0; if (x && x) n++; return n; }, x => { let y = 5; y &&= x; return y ? 1 : 0; }, x => { let y = x; y ||= null; return y === null ? 0 : 1; }
];
for (let round = 0; round < 3; round++) for (const [ list, expected ] of [ [ no, 0 ], [ yes, 1 ] ]) for (let i = 0; i < list.length; i++) for (let w = 0; w < ways.length; w++) {
  const actual = ways[w](list[i]);
  if (actual !== expected) throw new Error((expected ? 'yes ' : 'no ') + i + ', way ' + w + ': got ' + actual);
}
// one that grows, a text put together
let text = run ? '' : 'x', seen = '';
for (let i = 0; i < 5; i++) { seen += text ? 1 : 0; text += i; }
if (seen !== '01111') throw new Error('growing text: got ' + seen);
