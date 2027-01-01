// typed arrays keep their length when they get another prototype
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const [ n, one, nothing ] = JSON.parse('[ 5, 1, 0 ]');

class Bytes extends Uint8Array {
  sum() { let s = 0; for (let i = 0; i < this.length; i++) s += this[i]; return s; }
  last() { return this[this.length - 1]; }
  half() { return this.subarray(0, this.length / 2); }
}
const steps = (Kind, n, by) => { const x = new Kind(n); for (let i = 0; i < n; i++) x[i] = i * by; return x; };
const turned = x => Object.setPrototypeOf(x, Bytes.prototype);
// what is read back can be anything
const box = JSON.parse('{}');
const through = x => { box.x = x; return box[Object.keys(box)[0]]; };

check('sum', turned(steps(Uint8Array, n, 3)).sum(), 30);
check('unknown', through(turned(steps(Uint8Array, n, 3))).sum(), 30);
check('last', through(turned(steps(Uint8Array, n, 3))).last(), 12);
check('nothing', String(through(turned(new Uint8Array(nothing))).last()), 'undefined');
check('part', through(turned(steps(Uint8Array, 4 * n, 1))).half().length, 10);
check('unchanged', through(steps(Uint8Array, n, 2)).length, 5);

const words = through(turned(steps(Uint16Array, n, 1000)));
check('words', words.sum(), 10000);
check('type', typeof words.length, 'number');
check('sums', words.length + one + '|' + words.length * 2 + '|' + -words.length + '|' + (words.length - 9 >>> 1), '6|10|-5|2147483646');
check('text', 'length ' + words.length, 'length 5');
check('test', (words.length ? 'some' : 'none') + (through(turned(new Uint8Array(nothing))).length ? 'some' : 'none'), 'somenone');
check('compared', [ words.length === 5, words.length < one, words.length == '5', words.length === undefined ].join(), 'true,false,true,false');

const fill = (to, from, at) => { let i = 0; for (; i < from.length && at + i < to.length; i++) to[at + i] = from[i]; return i; };
const to = through(turned(new Uint8Array(8)));
check('copied', fill(to, turned(steps(Uint8Array, n, 7)), one) + ':' + [].join.call(to), '5:0,0,7,14,21,28,0,0');
check('as much as fits', fill(to, words, 6) + ':' + [].join.call(to), '2:0,0,7,14,21,28,0,232');
check('nothing fits', fill(to, words, 8), 0);

// a length that changes while a loop runs
const buffer = new ArrayBuffer(2, { maxByteLength: 16 }), grows = through(turned(new Uint8Array(buffer)));
let rounds = 0;
for (let i = 0; i < grows.length; i++) { rounds++; if (i < 5) buffer.resize(i + 4); }
check('grown', rounds + ' ' + grows.length, '8 8');
buffer.resize(3);
check('shrunk', grows.length, 3);
