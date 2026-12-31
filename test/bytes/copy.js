// buffers copied and put together: overlapping, cut, and over memory that shrinks, grows, goes away or can't change
const later = String(Date.now()).slice(99);
const is = (name, got, expected) => {
  if (got !== expected) throw new Error(`${name}: ${got} instead of ${expected}`);
};
const result = f => {
  try {
    const value = f();
    return value instanceof Uint8Array ? value.join() : String(value);
  } catch (e) {
    return `${e.name} ${e.code}: ${e.message}`;
  }
};
const count = (n, from = 1) => Buffer.from(Array.from({ length: n }, (_, i) => i + from & 255));

// every range, against a loop
for (const size of [ 1, 7, 40 ]) for (let to = 0; to <= size + 1; to += size > 7 ? 5 : 1) for (let from = 0; from <= size; from += size > 7 ? 3 : 1) for (let end = 0; end <= size + 2; end += size > 7 ? 7 : 1) {
  const other = Buffer.alloc(size + later.length, 200), same = count(size), n = Math.max(Math.min(end - from, size - to, size - from), 0);
  const expected = [ ...same ], filled = [ ...other ];
  for (let i = 0; i < n; i++) expected[to + i] = same[from + i], filled[to + i] = same[from + i];
  is(`copy to ${to} from ${from} to ${end} of ${size}`, count(size).copy(other, to, from, end) + ' ' + other.join(), n + ' ' + filled.join());
  is(`copy inside to ${to} from ${from} to ${end} of ${size}`, same.copy(same, to, from, end) + ' ' + same.join(), n + ' ' + expected.join());
}

const target = Buffer.alloc(6);
is('fractions', count(4).copy(target, 1.9, '1', 2.5) + ' ' + target.join(), '1 0,2,0,0,0,0');
is('nothing', count(4).copy(target, NaN, null, undefined) + ' ' + target.join(), '4 1,2,3,4,0,0');
for (const [ args, expected ] of [
  [ [ -1 ], 'RangeError ERR_OUT_OF_RANGE: The value of "targetStart" is out of range. It must be >= 0. Received -1' ],
  [ [ 0, 5 ], 'RangeError ERR_OUT_OF_RANGE: The value of "sourceStart" is out of range. It must be >= 0 && <= 4. Received 5' ],
  [ [ 0, 0, -1 ], 'RangeError ERR_OUT_OF_RANGE: The value of "sourceEnd" is out of range. It must be >= 0. Received -1' ],
  [ [ 6 ], '0' ], [ [ 0, 4 ], '0' ], [ [ 9, 1, 2 ], '0' ]
]) is(`copy(${args})`, result(() => count(4).copy(target, ...args)), expected);
is('to what is no view', result(() => count(4).copy([ 1, 2 ])), 'TypeError ERR_INVALID_ARG_TYPE: The "target" argument must be an instance of Buffer or Uint8Array. Received an instance of Array');

// other views are their bytes
const words = new Uint16Array(3), data = new DataView(new ArrayBuffer(4), 1, 2);
is('to words', count(5).copy(words, 1) + ' ' + new Uint8Array(words.buffer).join(), '5 0,1,2,3,4,5');
is('to a DataView', count(5).copy(data) + ' ' + new Uint8Array(data.buffer).join(), '2 0,1,2,0');
is('from words', Buffer.prototype.copy.call(new Uint16Array([ 1, 2 ]), target, 2) + ' ' + target.join(), '4 1,2,1,0,2,0');

// what a view has can change, also while the arguments are converted
const growing = (size, ...view) => {
  const memory = new ArrayBuffer(size, { maxByteLength: 64 });
  new Uint8Array(memory).set(count(size));
  return [ memory, Buffer.from(memory, ...view) ];
};
{
  const [ memory, all ] = growing(8), [ short, part ] = growing(8, 2, 4), to = Buffer.alloc(12);
  memory.resize(10);
  is('from what grew', all.copy(to) + ' ' + to.join(), '10 1,2,3,4,5,6,7,8,0,0,0,0');
  memory.resize(3);
  is('from what shrank', all.copy(to, 9) + ' ' + to.join(), '3 1,2,3,4,5,6,7,8,0,1,2,3');
  is('to what shrank', count(12, 40).copy(all) + ' ' + all.join(), '3 40,41,42');
  is('from a part', part.copy(to) + ' ' + to.join(), '4 3,4,5,6,5,6,7,8,0,1,2,3');
  short.resize(5);
  is('from what is outside', part.copy(to) + ' ' + to.join(), '0 3,4,5,6,5,6,7,8,0,1,2,3');
  is('to what is outside', to.copy(part) + ' ' + new Uint8Array(short).join(), '0 1,2,3,4,5');
  short.resize(8);
  is('inside again', part.copy(to, 1) + ' ' + to.join(), '4 3,3,4,5,0,6,7,8,0,1,2,3');
  memory.resize(64);
  is('while it is converted', to.copy(all, { valueOf: () => (memory.resize(2), 0) }) + ' ' + all.join(), '2 3,3');
  to.fill(9);
  is('the source while it is converted', all.copy(to, 0, 0, { valueOf: () => (memory.resize(1), 2) }) + ' ' + to.join(), '1 3,9,9,9,9,9,9,9,9,9,9,9');
}
for (const source of [ true, false ]) {
  const gone = Buffer.from(new Uint8Array([ 1, 2, 3, 4 ]).buffer), other = Buffer.from([ 9, 9, 9, 9 ]), at = { valueOf: () => (gone.buffer.transfer(), 0) };
  is('while it goes away', source ? gone.copy(other, at) : other.copy(gone, at), 0);
  is('and after that', source ? gone.copy(other) : other.copy(gone), 0);
  is('the other one', other.join(), '9,9,9,9');
}

const lists = [
  [ [], '' ], [ [ count(3), count(0), count(2, 7) ], '1,2,3,7,8' ], [ [ count(2), new Uint8Array([ 5 ]) ], '1,2,5' ],
  [ [ count(3), count(3) ], '1,2,3,1', 4 ], [ [ count(3), count(3) ], '1,2,3,1,2,3,0,0', 8 ], [ [ count(3) ], '', 0 ], [ [], '', 5 ],
  [ [ count(1), [ 1 ] ], 'TypeError ERR_INVALID_ARG_TYPE: The "list[1]" argument must be an instance of Buffer or Uint8Array. Received an instance of Array' ],
  [ count(2), 'TypeError ERR_INVALID_ARG_TYPE: The "list" argument must be an instance of Array. Received an instance of Buffer' ],
  [ [ count(1) ], 'RangeError ERR_OUT_OF_RANGE: The value of "length" is out of range. It must be an integer. Received 1.5', 1.5 ],
  [ [ growing(9, 1)[1], growing(4)[1] ], '2,3,4,5,6,7,8,9,1,2,3,4' ]
];
for (const [ list, expected, length ] of lists) is(`concat of ${list.length} to ${length}`, result(() => Buffer.concat(list, length)), expected);

// memory used before doesn't show, also behind what is copied
for (let i = 0; i < 40; i++) {
  new Uint8Array(4e5).fill(255);
  is('behind', Buffer.concat([ count(3) ], 3000 + i * 8).subarray(3).every(x => x === 0), true);
}

// a length of its own says nothing about the memory
for (const value of [ 1e6, 2 ** 33, -4, NaN, 'x' ]) {
  const liar = Object.defineProperty(count(4), 'length', { value }), to = Buffer.alloc(8);
  is(`copy with a length of ${value}`, liar.copy(to) + ' ' + to.join(), '4 1,2,3,4,0,0,0,0');
  is(`copy to a length of ${value}`, count(8, 11).copy(liar) + ' ' + liar[3], '4 14');
  is(`concat with a length of ${value}`, Buffer.concat([ liar, count(1) ]).join(), '11,12,13,14,1');
}

// node only has memory that can't change behind a flag
if (ArrayBuffer.prototype.transferToImmutable) {
  const fixed = Buffer.from(new Uint8Array([ 1, 2, 3, 4 ]).buffer.transferToImmutable());
  is('to what can\'t change', count(4, 9).copy(fixed) + ' ' + fixed.join(), '0 1,2,3,4');
  is('from what can\'t change', fixed.copy(target) + ' ' + Buffer.concat([ fixed, fixed ]).join(), '4 1,2,3,4,1,2,3,4');
}
console.log('ok');
