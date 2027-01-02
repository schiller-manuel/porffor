// the language's own functions don't ask what a program puts in front of `length` and the other sizes of typed arrays
let failed = 0;
const same = (what, f, expected) => {
  let got;
  try { got = f(); } catch (e) { got = String(e); }
  if (got === expected) return;
  failed++;
  console.log(`${what}: ${got}, expected ${expected}`);
};
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const first = process.argv.length > 40 ? 7 : 3, other = new ArrayBuffer(1);

class Odd extends Uint8Array {
  get length() { return 2; }
  get byteLength() { return 1; }
  get byteOffset() { return 1; }
  get buffer() { return other; }
}
const own = n => { const a = new Uint8Array([ first, 1, 2 ]); Object.defineProperty(a, 'length', { value: n }); return a; };
const five = x => { let s = ''; for (let i = 0; i < 5; i++) s += x[i] + ' '; return s; };

for (const [ name, make ] of [
  [ 'shorter', () => own(1) ], [ 'longer', () => own(5) ], [ 'a class', () => new Odd([ first, 1, 2 ]) ],
  [ 'shorter, unknown', () => any(own(1)) ], [ 'longer, unknown', () => any(own(5)) ], [ 'a class, unknown', () => any(new Odd([ first, 1, 2 ])) ]
]) {
  same(name + ', for of', () => { let s = ''; for (const x of make()) s += x; return s; }, '312');
  same(name + ', spread', () => [ ...make() ].join(), '3,1,2');
  same(name + ', destructuring', () => { const [ a, b, c, d ] = make(); return `${a} ${b} ${c} ${d}`; }, '3 1 2 undefined');
  same(name + ', Array.from', () => Array.from(make()).join(), '3,1,2');
  same(name + ', Array.from with a function', () => Array.from(make(), x => x + 1).join(), '4,2,3');
  same(name + ', from', () => five(Uint16Array.from(make())), '3 1 2 undefined undefined ');
  same(name + ', from with a function', () => five(Uint16Array.from(make(), x => x + 1)), '4 2 3 undefined undefined ');
  same(name + ', new', () => five(new Uint16Array(make())), '3 1 2 undefined undefined ');
  same(name + ', values', () => [ ...make().values() ].join(), '3,1,2');
  same(name + ', keys', () => [ ...make().keys() ].join(), '0,1,2');
  same(name + ', entries', () => [ ...make().entries() ].join(';'), '0,3;1,1;2,2');
  same(name + ', next', () => { const i = make()[Symbol.iterator](); i.next(); i.next(); return JSON.stringify([ i.next(), i.next() ]); }, '[{"value":2,"done":false},{"done":true}]');
  same(name + ', a set', () => [ ...new Set(make()) ].join(), '3,1,2');
  same(name + ', join', () => make().join('-'), '3-1-2');
  same(name + ', map', () => five(make().map(x => x * 2)), '6 2 4 undefined undefined ');
}
// functions of lists do ask for `length`, and then for what is there
same('forEach of lists, longer', () => { let s = ''; Array.prototype.forEach.call(own(5), (x, i) => { s += `${i}:${x} `; }); return s; }, '0:3 1:1 2:2 ');
same('forEach of lists, shorter', () => { let s = ''; Array.prototype.forEach.call(own(1), (x, i) => { s += `${i}:${x} `; }); return s; }, '0:3 ');
same('indexOf of lists, longer', () => Array.prototype.indexOf.call(own(5), undefined), -1);
same('includes of lists, longer', () => Array.prototype.includes.call(own(5), undefined), true);

if (failed) throw new Error(`${failed} wrong`);
