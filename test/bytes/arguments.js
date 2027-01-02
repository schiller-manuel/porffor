// filling, swapping, comparing, searching and decoding buffers: arguments of every kind, memory that goes away
const { isUtf8 } = require('node:buffer');
const later = String(Date.now()).slice(99), proto = Buffer.prototype;
const result = f => {
  try {
    const x = f();
    return ArrayBuffer.isView(x) ? `[${x.byteLength ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength).join() : ''}]` : JSON.stringify(x);
  } catch (e) {
    return `${e.name} ${e.code}: ${e.message}`;
  }
};
const is = (name, got, expected) => {
  if (got !== expected) throw new Error(`${name}: ${got} instead of ${expected}`);
};
const check = (name, make, method, rows) => {
  for (const [ expected, ...args ] of rows) is(`${name}.${method}(${args.map(String)})`, result(() => make()[method](...args)), expected);
};

const bytes = (...x) => Buffer.from(new Uint8Array(x).buffer), five = () => bytes(1, 2, 3, 4, 5), four = () => bytes(1, 2, 3, 4);
const type = 'TypeError ERR_INVALID_ARG_TYPE: ', range = 'RangeError ERR_OUT_OF_RANGE: ', unknown = 'TypeError ERR_UNKNOWN_ENCODING: Unknown encoding: ';
const number = (name, received) => `${type}The "${name}" argument must be of type number. Received ${received}`;
const outside = (name, limits, received) => `${range}The value of "${name}" is out of range. It must be ${limits}. Received ${received}`;
const noBytes = (name, received) => `${type}The "${name}" argument must be an instance of Buffer or Uint8Array. Received ${received}`;

check('five', five, 'fill', [
  [ '[1,1,1,1,1]', 257 ], [ '[0,0,0,0,0]', null ], [ '[55,55,55,55,55]', '7' ], [ '[1,1,1,4,5]', true, 1, 3 ],
  [ '[97,98,97,98,97]', 'ab' ], [ '[1,97,98,97,98]', 'ab', 1 ], [ '[1,97,98,97,5]', 'ab', 1, 4 ], [ '[97,98,3,4,5]', 'abc', 0, 2 ], [ '[0,0,0,0,0]', '' ],
  [ '[97,98,97,98,97]', '6162', 'hex' ], [ '[1,97,98,97,98]', '6162', 1, 'hex' ], [ '[1,97,98,97,5]', '6162', 1, 4, 'hex' ],
  [ '[228,228,228,228,228]', 'ä', 'latin1' ], [ '[97,0,97,0,97]', 'a', 'utf16le' ],
  [ '[7,8,9,7,8]', bytes(7, 8, 9) ], [ '[2,1,4,3,2]', new Uint16Array([ 258, 772 ]) ],
  // an end without a start doesn't count
  [ '[9,9,9,9,9]', 9, undefined, 2 ], [ '[1,2,9,9,9]', 9, 2, undefined ], [ '[1,2,3,4,5]', 9, 3, 3 ], [ '[1,2,3,4,5]', 9, 4, 2 ],
  [ outside('offset', '>= 0 && <= 9007199254740991', -1), 9, -1 ], [ outside('offset', 'an integer', 1.5), 9, 1.5 ], [ outside('end', '>= 0 && <= 5', 6), 9, 0, 6 ],
  [ number('offset', 'null'), 9, null ], [ number('end', 'null'), 9, 0, null ], [ number('offset', "type string ('1')"), 9, '1' ],
  [ unknown + 'no', 'a', 0, 5, 'no' ], [ unknown + 'no', 'a', 0, 6, 'no' ], [ `${type}The "encoding" argument must be of type string. Received type number (7)`, 'a', 0, 5, 7 ],
  [ "TypeError ERR_INVALID_ARG_VALUE: The argument 'value' is invalid. Received 'zz'", 'zz', 'hex' ]
]);
is('fill with itself', result(() => { const b = five(); return b.fill(b.subarray(3), 1); }), '[1,4,5,4,5]');

const eight = () => bytes(1, 2, 3, 4, 5, 6, 7, 8);
for (const [ bits, swapped ] of [ [ 16, '[2,1,4,3,6,5,8,7]' ], [ 32, '[4,3,2,1,8,7,6,5]' ], [ 64, '[8,7,6,5,4,3,2,1]' ] ]) {
  const method = { 16: 'swap16', 32: 'swap32', 64: 'swap64' }[bits];
  check('eight', eight, method, [ [ swapped ] ]);
  check('five', five, method, [ [ `RangeError ERR_INVALID_BUFFER_SIZE: Buffer size must be a multiple of ${bits}-bits` ] ]);
  check('none', bytes, method, [ [ '[]' ] ]);
}

check('five', five, 'compare', [
  [ '1', four() ], [ '0', bytes(2, 3, 9), 0, 2, 1, 3 ], [ '-1', five(), 1 ], [ '1', five(), 0, 0 ], [ '0', five(), 0, 0, 5 ], [ '1', five(), 9 ],
  [ outside('targetEnd', '>= 0 && <= 5', 6), five(), 0, 6 ], [ outside('sourceEnd', '>= 0 && <= 5', 6), five(), 0, 5, 0, 6 ],
  [ outside('targetStart', '>= 0 && <= 9007199254740991', -1), five(), -1 ], [ number('targetStart', 'null'), five(), null ], [ noBytes('target', "type string ('text')"), 'text' ]
]);
check('Buffer', () => Buffer, 'compare', [ [ '-1', new Uint8Array([ 1, 2 ]), five() ], [ noBytes('buf2', 'type number (1)'), five(), 1 ], [ noBytes('buf1', 'type number (1)'), 1, five() ] ]);
check('five', five, 'equals', [ [ 'true', new Uint8Array([ 1, 2, 3, 4, 5 ]) ], [ 'false', four() ], [ 'false', bytes(1, 2, 3, 4, 6) ], [ noBytes('otherBuffer', 'undefined') ] ]);

const twice = () => bytes(1, 2, 3, 2, 1), values = `${type}The "value" argument must be one of type number or string or an instance of Buffer or Uint8Array. Received `;
check('twice', twice, 'indexOf', [ [ '1', 2 ], [ '1', 258 ], [ '1', 2.9 ], [ '0', 1, -9 ], [ '4', 1, 1 ], [ '1', 2, '2' ], [ '3', 2, { valueOf: () => 2 } ], [ '2', bytes(3, 2) ], [ values + 'an instance of Object', {} ], [ values + 'undefined' ], [ unknown + 'no', 'a', 0, 'no' ] ]);
check('twice', twice, 'lastIndexOf', [ [ '3', 2 ], [ '1', 2, -3 ], [ '3', 2, undefined ], [ '-1', 2, null ], [ '3', 2, {} ], [ '5', '' ] ]);
check('twice', twice, 'includes', [ [ 'true', new Uint8Array([ 3, 2 ]) ], [ 'false', new Uint8Array([ 3, 1 ]) ], [ 'true', '0201', 'hex' ] ]);
check('five', five, 'indexOf', [ [ '0', '' ], [ '3', '', 3 ], [ '5', '', 9 ] ]);
// two-byte units: a text starts at the next whole one, bytes at the one before, and half a unit is none
const wide = () => Buffer.from('abcabcd' + later, 'utf16le'), odd = () => Buffer.concat([ wide(), bytes(97) ]), c = Buffer.from('c', 'utf16le');
check('wide', wide, 'indexOf', [ [ '2', 'b', 0, 'utf16le' ], [ '8', 'b', 3, 'utf16le' ], [ '6', 'a', 1, 'utf16le' ] ]);
check('wide', wide, 'lastIndexOf', [ [ '8', 'b', undefined, 'utf16le' ], [ '2', 'b', 7, 'utf16le' ] ]);
check('odd', odd, 'indexOf', [ [ '10', 'c', -4, 'utf16le' ], [ '-1', 'c', -3, 'utf16le' ], [ '10', c, -5, 'utf16le' ], [ '10', c, -4, 'utf16le' ], [ '14', '', 99, 'utf16le' ], [ '14', bytes(), 99, 'utf16le' ], [ '-1', bytes(97), 0, 'utf16le' ] ]);
check('odd', odd, 'lastIndexOf', [ [ '10', 'c', undefined, 'utf16le' ] ]);

check('five', five, 'hexSlice', [
  [ '"0102030405"' ], [ '"0203"', 1, 3 ], [ '"0203"', 1.9, 3.9 ], [ '"02030405"', '1' ], [ '""', 3, 1 ], [ '""', 7, 6 ],
  [ range + 'Index out of range', -1 ], [ range + 'Index out of range', 0, 6 ]
]);
check('none', bytes, 'hexSlice', [ [ '""', 3, 9 ], [ '""', Symbol.iterator, Symbol.iterator ] ]);

// other views are their bytes, other things have none
const abcd = new Uint16Array([ 25185, 25699 ]);
is('toString of numbers', proto.toString.call(new DataView(abcd.buffer)), 'abcd');
is('latin1Slice of numbers', proto.latin1Slice.call(abcd), 'abcd');
for (const other of [ 'text', { length: 5 } ]) {
  const fails = (name, ...args) => is(`${name} of ${typeof other}`, result(() => proto[name].call(other, ...args)).slice(0, 9), 'TypeError');
  fails('toString');
  fails('equals', five());
  fails('fill', 1);
  fails('swap16');
  fails('hexSlice');
  fails('indexOf', 1);
}

// a length of its own says nothing about the memory
for (const value of [ 1e6, 2 ** 33, 2, -4, NaN ]) {
  const claims = () => Object.defineProperty(four(), 'length', { value }), name = `length ${value}`;
  is(name + ': swap16', result(() => claims().swap16()), '[2,1,4,3]');
  is(name + ': equals', claims().equals(four()), true);
  is(name + ': compare', four().compare(claims()), 0);
  is(name + ': indexOf', claims().indexOf(5), -1);
  is(name + ': lastIndexOf', claims().lastIndexOf(5), -1);
  is(name + ': isUtf8', isUtf8(claims()), true);
  is(name + ': toString', claims().toString('hex', 0, 4), '01020304');
  for (const x of [ 7, 'ab' ]) result(() => claims().fill(x));
}

// memory that's gone has no bytes
const gone = (...x) => {
  const b = bytes(1, 2, 3, 4, 5, ...x);
  b.buffer.transfer();
  return b;
};
check('gone', gone, 'equals', [ [ 'true', bytes() ], [ 'true', gone() ], [ 'false', five() ] ]);
check('gone', gone, 'compare', [ [ '0', bytes() ], [ '0', gone() ], [ '-1', five() ] ]);
check('five', five, 'compare', [ [ '1', gone() ] ]);
check('Buffer', () => Buffer, 'compare', [ [ '0', gone(), bytes() ], [ '0', bytes(), gone() ] ]);
check('gone', gone, 'indexOf', [ [ '-1', 1 ], [ '-1', bytes(1) ], [ '0', '', 3 ] ]);
check('gone', gone, 'lastIndexOf', [ [ '-1', 1 ], [ '0', '' ] ]);
check('gone', gone, 'fill', [ [ '[]', 'ab' ], [ '[]', bytes(1, 2) ] ]);
check('gone', gone, 'swap16', [ [ '[]' ] ]);
check('gone', gone, 'hexSlice', [ [ '""' ] ]);
check('gone', gone, 'toString', [ [ '""' ], [ '""', 'hex', 0, 4 ] ]);
check('gone', gone, 'write', [ [ '0', 'ab' ], [ outside('offset', '>= 0 && <= 0', 1), 'ab', 1 ] ]);
is('isUtf8 of what is gone', isUtf8(gone(255)), true);

is('btoa()', result(() => btoa()), 'TypeError ERR_MISSING_ARGS: The "input" argument must be specified');
is('atob()', result(() => atob()), 'TypeError ERR_MISSING_ARGS: The "input" argument must be specified');
is('btoa(undefined)', btoa(undefined), 'dW5kZWZpbmVk');

// where the memory shrinks or goes away meanwhile, or can't change, node uses what isn't the buffer's
if (ArrayBuffer.prototype.transferToImmutable) {
  const shrinks = f => {
    const memory = new ArrayBuffer(8, { maxByteLength: 8 });
    return result(() => f(Buffer.from(memory), { valueOf: () => (memory.resize(5), 7) }));
  };
  const goes = f => {
    const b = eight();
    return result(() => f(b, { valueOf: () => (b.buffer.detached || b.buffer.transfer(), 7) }));
  };
  const bounds = 'RangeError ERR_BUFFER_OUT_OF_BOUNDS: Attempt to access memory outside buffer bounds';
  is('fill while it shrinks', shrinks((b, n) => b.fill(n)), bounds);
  is('fill while it goes', goes((b, n) => b.fill(n)), bounds);
  is('latin1Slice while it shrinks', shrinks((b, n) => b.latin1Slice(1, n)), range + 'Index out of range');
  is('utf8Slice while it goes', goes((b, n) => b.utf8Slice(1, n)), '""');
  is('indexOf while it goes', goes((b, n) => b.indexOf(1, n)), '-1');

  const fixed = Buffer.from(four().buffer.transferToImmutable());
  for (const f of [ () => fixed.fill(7), () => fixed.fill('ab'), () => fixed.fill(''), () => fixed.swap16() ]) is('changing what can not change', result(f).slice(0, 9), 'TypeError');
  is('what can not change', `${fixed.join()} ${fixed.equals(four())} ${fixed.indexOf(2)} ${fixed.toString('hex')}`, '1,2,3,4 true 1 01020304');
}
console.log('ok');
