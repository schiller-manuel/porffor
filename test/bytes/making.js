// what a typed array is made from, with other values around it that the compiler keeps knowing
let failed = false;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  failed = true;
  console.log(name, 'got', got, 'want', want);
};
const errorOf = f => {
  try { f(); } catch (e) { return e.constructor.name; }
  return 'none';
};

class Counter {
  constructor() { this.n = 0; this.text = 'a'; }
  up() { return ++this.n; }
}
const counter = new Counter();

const sized = n => new Uint16Array(n);
for (const [ n, want ] of [ [ 3, 3 ], [ '3', 3 ], [ null, 0 ], [ undefined, 0 ], [ true, 1 ], [ 2.5, 2 ], [ -0.5, 0 ], [ 'x', 0 ], [ NaN, 0 ] ]) check('length ' + n, sized(n).length, want);
check('no length', new Uint8Array().length, 0);
check('negative', errorOf(() => sized(-1)), 'RangeError');
check('bigint', errorOf(() => sized(3n)), 'TypeError');
check('symbol', errorOf(() => sized(Symbol('s'))), 'TypeError');

const bytes = new Uint8Array([ 1, 2, 3, 4, 5, 6, 7, 8 ]);
const copy = sized(bytes);
check('copy', copy.join(), '1,2,3,4,5,6,7,8');
copy[0] = 9;
check('copied', bytes[0], 1);
check('narrower', new Uint8Array(new Uint16Array([ 257, 258 ])).join(), '1,2');

const over = (b, at, n) => new Uint8Array(b, at, n);
check('buffer', over(bytes.buffer).length, 8);
check('from', over(bytes.buffer, 2).join(), '3,4,5,6,7,8');
check('from text', over(bytes.buffer, '6').join(), '7,8');
check('part', over(bytes.buffer, 2, 3).join(), '3,4,5');
over(bytes.buffer, 2, 1)[0] = 30;
check('shared', bytes[2], 30);
check('misaligned', errorOf(() => new Uint16Array(bytes.buffer, 1)), 'RangeError');
check('too far', errorOf(() => over(bytes.buffer, 9)), 'RangeError');
let asked = 0;
check('converted', over(bytes.buffer, { valueOf() { asked++; counter.up(); return 4; } }, { valueOf() { asked++; counter.text = 'b'; return 2; } }).join(), '5,6');
check('asked', asked, 2);
check('counted', counter.n, 1);
check('text', counter.text, 'b');

// something that runs code of its own
const given = {
  [Symbol.iterator]() {
    let i = 0;
    return { next() { counter.up(); return i < 3 ? { value: String(i++), done: false } : { value: undefined, done: true }; } };
  }
};
check('iterable', sized(given).join(), '0,1,2');
check('counted again', counter.n, 5);
check('list alike', sized({ length: 2, 0: 7, 1: { valueOf() { counter.text = 'c'; return 8; } } }).join(), '7,8');
check('text again', counter.text, 'c');
check('nothing', sized({}).length, 0);

const thrower = { get length() { throw new Counter(); } };
let caught;
try { sized(thrower); } catch (e) { caught = e; }
check('thrown', caught instanceof Counter && caught.up(), 1);

// from JSON, about which nothing is known
const { list, size, bad } = JSON.parse('{"list":[1,"2",null,true],"size":4,"bad":-4}');
check('unknown list', new Int8Array(list).join(), '1,2,0,1');
check('unknown length', new Float64Array(size).length, 4);
check('unknown negative', errorOf(() => new Float64Array(bad)), 'RangeError');
check('mixed', errorOf(() => new Uint8Array([ 1, 2n ])), 'TypeError');
check('object in a list', new Uint8Array([ { valueOf() { counter.up(); return 5; } }, '6' ]).join(), '5,6');
check('counted last', counter.n, 6);

class Bytes extends Uint8Array { sum() { let s = 0; for (const x of this) s += x; return s; } }
check('subclass', new Bytes([ 1, 2, 3 ]).sum(), 6);
check('subclass length', new Bytes(size).sum(), 0);

if (failed) throw new Error('wrong values');
console.log('ok');
