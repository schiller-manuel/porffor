// loops whose sums are known to stay integers, end right below what's exact, or get past it

const said = [];
const say = (name, ...values) => said.push(`${name}: ${values.join()}`);
const o = JSON.parse('0') & 1; // makes numbers unknown while compiling
const TOP = 2 ** 53;

const up = (first, by) => { let s = first + o; for (let i = 0; i < 10; i++) s += by; return s; };
const plain = [ () => { let s = o; for (let i = 0; i < 1000; i++) s += 3; return s; }, () => { let s = o; for (let i = 0; i < 1000; i++) s += 4503599627371; return s; },
  () => { let s = o; for (let i = 0; i < 1000; i++) s += 9007199254741; return s; }, () => { let s = o; for (let i = 0; i < 1000; i++) s += 9007199254747; return s; },
  () => { let s = o; for (let i = 0; i < 1000; i++) s += 90071992547411; return s; } ];
say('up', ...plain.map(f => f()), up(TOP - 21, 3), up(TOP - 31, 3), up(TOP - 5, 1), up(1, 2));
const near = [ () => { let s = TOP - 31 + o; for (let i = 0; i < 10; i++) s += 3; return s; }, () => { let s = TOP - 21 + o; for (let i = 0; i < 10; i++) s += 3; return s; },
  () => { let s = 31 - TOP - o; for (let i = 0; i < 10; i++) s -= 3; return s; }, () => { let s = 21 - TOP - o; for (let i = 0; i < 10; i++) s -= 3; return s; } ];
say('near', ...near.map(f => f()));
const down = [ () => { let s = o; for (let i = 100; i > 0; i--) s -= 45035996273705; return s; }, () => { let s = o; for (let i = 100; i > 0; i--) s -= 90071992547411; return s; },
  () => { let s = o, i = 100; while (i--) s -= 180143985094821; return s; } ];
say('down', ...down.map(f => f()));
const steps = [ () => { let s = o; for (let i = 0; i < 100; i += 3) s += 132458812569721; return s; }, () => { let s = o; for (let i = 0; i < 100; i += 3) s += 264917625139445; return s; },
  () => { let s = o; for (let i = 0; i < 100; i += 1 + (i & 1)) s += 264917625139445; return s; }, () => { let s = o; for (let i = 1; i !== 129; i++) s += 140737488355329; return s; } ];
say('steps', ...steps.map(f => f()));
const counted = [ () => { let s = o; for (let i = 0; i < 100; i++) s += i * 909818106539; return s; }, () => { let s = o; for (let i = 0; i < 100; i++) s += i * 1819636213075; return s; },
  () => { let s = o; for (let i = 0; i < 100; i++) s += (i ^ 77) * 1819636213075; return s; }, () => { let s = o; for (let i = 0; i < 100; i++) s += -i * i * 27438462457; return s; } ];
say('by the counter', ...counted.map(f => f()));
const nested = [ () => { let s = o; for (let i = 0; i < 50; i++) for (let k = 0; k < 20; k++) s += 4503599627371; return s; }, () => { let s = o; for (let i = 0; i < 50; i++) for (let k = 0; k < 20; k++) s += 9007199254747; return s; },
  () => { let s = o; for (let i = 0; i < 50; i++) for (let k = 0; k < i; k++) s += 9007199254747; return s; }, () => { let s = o; for (let i = 0; i < 50; i++) { for (let k = i; k > 0; k--) s += 9007199254747; s -= 9007199254746 * i; } return s; },
  () => { let s = o; for (let i = 0; i < 50; i++) { let t = i; for (let k = 0; k < 20; k++) t += 9007199254747; s += t; } return s; } ];
say('nested', ...nested.map(f => f()));
const ways = [ () => { let s = o; for (let i = 0; i < 200; i++) if (i & 1) s += 90071992547411; else s += 1; return s; }, () => { let s = o; for (let i = 0; i < 200; i++) if (i & 1) s += 90071992547411; else s -= 90071992547410; return s; },
  () => { let s = o; for (let i = 0; i < 200; i++) { if (i % 3) continue; s += 135107988821117; } return s; }, () => { let s = o; for (let i = 0; i < 200; i++) { if (i === 77) break; s += 135107988821117; } return s; },
  () => { let s = o; for (let i = 0; i < 200; i++) { if (s > 2 ** 52) s = i; s += 135107988821117; } return s; } ];
say('two ways', ...ways.map(f => f()));
const grown = [ () => { let s = o, t = 0; for (let i = 0; i < 100; i++) { s += 1801439850949; t += s; } return t; }, () => { let s = o, t = 0; for (let i = 0; i < 100; i++) { s += 900719925475; t += s; s -= i; } return t; },
  () => { let s = 1 + o; for (let i = 0; i < 60; i++) s = s * 2 + 1; return s; }, () => { let s = 1 + o; for (let i = 0; i < 40; i++) s = s * 2 - i; return s; }, () => { let s = 1 + o, t = 1; for (let i = 0; i < 80; i++) { const n = s + t; s = t; t = n; } return t; } ];
say('growing', ...grown.map(f => f()));

class Pair {
  constructor(a, b) { this.a = a; this.b = b; }
  get sum() { return this.a + this.b; }
}
const pairs = [ () => { let s = o; for (let i = 0; i < 1000; i++) s += new Pair(i, i + 1).sum; return s; }, () => { let s = o; for (let i = 0; i < 1000; i++) s += new Pair(9007199254747, i).sum; return s; },
  () => { let s = o; for (let i = 0; i < 1000; i++) { const p = new Pair(i, 9007199254747); p.a -= 2; s += p.a + p.b; } return s; } ];
say('objects', ...pairs.map(f => f()));
// only some have as few as an array
const lengths = x => { let s = o; for (let i = 0; i < 100; i++) s += x.length; return s; };
say('lengths', lengths([ 1, 2, 3 ]), lengths({ length: 2 ** 50 + 1 }), lengths({ length: 7 }));
const both = (x, list) => { let s = o; for (let i = 0; i < 100; i++) s += list[i % 3] + x.length; return s; };
say('lengths and elements', both([ 1, 2, 3 ], [ 4, 5, 6 ]), both({ length: 2 ** 50 + 1 }, [ 4, 5, 6 ]));
const products = [ () => { let s = o; for (let i = 0; i < 100; i++) s += (i * 94906267) * (i & 1 ? 94906267 : 3); return s; }, () => { let s = o; for (let i = 0; i < 100; i++) s = i * 94906267 * 1000003 - s; return s; } ];
say('products', ...products.map(f => f()));

const want = [
  'up: 3000,4503599627371000,9007199254741000,9007199254747000,90071992547409500,9007199254741004,9007199254740991,9007199254740992,21',
  'near: 9007199254740991,9007199254741004,-9007199254740991,-9007199254741004',
  'down: -4503599627370500,-9007199254741100,-18014398509482052',
  'steps: 4503599627370514,9007199254741130,13510798882111680,18014398509482050',
  'by the counter: 4503599627368050,9007199254721250,12355329886779230,-9009419147755950',
  'nested: 4503599627371000,9007199254747000,11033819087065300,1225,9007199254748224',
  'two ways: 9007199254741200,100,9052235251014840,10403315139226000,4053239664633680',
  'growing: 9097271247292450,4548635623487050,2305843009213694000,41,61305790721611580',
  'objects: 1000000,9007199255246500,9007199255244500',
  'lengths: 300,112589990684262420,700',
  'lengths and elements: 799,112589990684262830',
  'products: 22517999487249297000,4745327585940051'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
