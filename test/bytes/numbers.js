// numbers in buffers: every method at every place, against DataView, and with arguments and memory that don't fit
const later = String(Date.now()).slice(99);
const is = (name, got, expected) => {
  if (!Object.is(got, expected)) throw new Error(`${name}: ${got} instead of ${expected}`);
};
const result = f => {
  try {
    return String(f());
  } catch (e) {
    return `${e.name} ${e.code}: ${e.message}`;
  }
};

const methods = [
  [ 'readInt8', 'writeInt8', 'getInt8', 'setInt8', 1, -128, 127 ], [ 'readUInt8', 'writeUInt8', 'getUint8', 'setUint8', 1, 0, 255 ],
  [ 'readInt16LE', 'writeInt16LE', 'getInt16', 'setInt16', 2, -32768, 32767, true ], [ 'readInt16BE', 'writeInt16BE', 'getInt16', 'setInt16', 2, -32768, 32767, false ],
  [ 'readUInt16LE', 'writeUInt16LE', 'getUint16', 'setUint16', 2, 0, 65535, true ], [ 'readUInt16BE', 'writeUInt16BE', 'getUint16', 'setUint16', 2, 0, 65535, false ],
  [ 'readInt32LE', 'writeInt32LE', 'getInt32', 'setInt32', 4, -2147483648, 2147483647, true ], [ 'readInt32BE', 'writeInt32BE', 'getInt32', 'setInt32', 4, -2147483648, 2147483647, false ],
  [ 'readUInt32LE', 'writeUInt32LE', 'getUint32', 'setUint32', 4, 0, 4294967295, true ], [ 'readUInt32BE', 'writeUInt32BE', 'getUint32', 'setUint32', 4, 0, 4294967295, false ],
  [ 'readFloatLE', 'writeFloatLE', 'getFloat32', 'setFloat32', 4, -Infinity, Infinity, true ], [ 'readFloatBE', 'writeFloatBE', 'getFloat32', 'setFloat32', 4, -Infinity, Infinity, false ],
  [ 'readDoubleLE', 'writeDoubleLE', 'getFloat64', 'setFloat64', 8, -Infinity, Infinity, true ], [ 'readDoubleBE', 'writeDoubleBE', 'getFloat64', 'setFloat64', 8, -Infinity, Infinity, false ],
  [ 'readBigInt64LE', 'writeBigInt64LE', 'getBigInt64', 'setBigInt64', 8, -(2n ** 63n), 2n ** 63n - 1n, true ], [ 'readBigInt64BE', 'writeBigInt64BE', 'getBigInt64', 'setBigInt64', 8, -(2n ** 63n), 2n ** 63n - 1n, false ],
  [ 'readBigUInt64LE', 'writeBigUInt64LE', 'getBigUint64', 'setBigUint64', 8, 0n, 2n ** 64n - 1n, true ], [ 'readBigUInt64BE', 'writeBigUInt64BE', 'getBigUint64', 'setBigUint64', 8, 0n, 2n ** 64n - 1n, false ]
];
const memory = new ArrayBuffer(40), check = new ArrayBuffer(40), all = new Uint8Array(memory), expected = new Uint8Array(check);
const buffer = Buffer.from(memory, 3, 21 + later.length), data = new DataView(check, 3, 21);
const start = () => {
  for (let i = 0; i < 40; i++) all[i] = expected[i] = i * 37 + 200;
};

for (const [ read, write, get, set, size, low, high, little ] of methods) {
  const big = typeof low === 'bigint', one = big ? 1n : 1;
  start();
  for (let at = 0; at + size <= 21; at++) is(`${read}(${at})`, buffer[read](at), data[get](at, little));
  is(`${read}()`, buffer[read](), data[get](0, little));
  for (const value of big ? [ low, high, 0n, 1n, high / 3n ] : [ low, high, 0, 1, high / 3, NaN, undefined, '7', { valueOf: () => 5 } ]) for (const at of [ undefined, 0, 1, 2, 3, 21 - size ]) {
    start();
    data[set](at ?? 0, value, little);
    is(`${write}(${String(value)}, ${at})`, buffer[write](value, at), (at ?? 0) + size);
    is(`${write}(${String(value)}, ${at}) wrote`, all.join(), expected.join());
  }

  start();
  const range = `RangeError ERR_OUT_OF_RANGE: The value of "offset" is out of range. It must be`, kind = 'TypeError ERR_INVALID_ARG_TYPE: The "offset" argument must be of type number. Received';
  for (const [ at, error ] of [
    [ -1, `${range} >= 0 and <= ${21 - size}. Received -1` ], [ 22 - size, `${range} >= 0 and <= ${21 - size}. Received ${22 - size}` ],
    [ 2 ** 32, `${range} >= 0 and <= ${21 - size}. Received 4294967296` ], [ 1.5, `${range} an integer. Received 1.5` ], [ NaN, `${range} an integer. Received NaN` ],
    [ Infinity, `${range} >= 0 and <= ${21 - size}. Received Infinity` ], [ '1', `${kind} type string ('1')` ], [ null, `${kind} null` ]
  ]) {
    is(`${read}(${at})`, result(() => buffer[read](at)), error);
    is(`${write}(1, ${at})`, result(() => buffer[write](one, at)), error);
  }
  is(`${read} of too few bytes`, result(() => Buffer.alloc(size - 1)[read](0)), 'RangeError ERR_BUFFER_OUT_OF_BOUNDS: Attempt to access memory outside buffer bounds');
  is(`${write} to too few bytes`, result(() => Buffer.alloc(size - 1)[write](one, 0)), 'RangeError ERR_BUFFER_OUT_OF_BOUNDS: Attempt to access memory outside buffer bounds');
  if (high !== Infinity) {
    const shown = !big ? `>= ${low} and <= ${high}` : low < 0 ? '>= -(2n ** 63n) and < 2n ** 63n' : '>= 0n and < 2n ** 64n';
    for (const value of [ low - one, high + one ]) is(`${write}(${value})`, result(() => buffer[write](value, 0)).replace(/ Received.*/, ''), `RangeError ERR_OUT_OF_RANGE: The value of "value" is out of range. It must be ${shown}.`);
  }
  is(`${write} left the rest`, all.join(), expected.join());

  // memory that shrinks or goes away while the value is converted
  if (!big) {
    const shrinking = new ArrayBuffer(16, { maxByteLength: 16 }), short = Buffer.from(shrinking), gone = Buffer.from(new ArrayBuffer(16));
    is(`${write} to what shrinks`, result(() => short[write]({ valueOf: () => (shrinking.resize(9), 1) }, 9)), `${range} >= 0 and <= ${9 - size}. Received 9`);
    is(`${read} of what shrank`, result(() => short[read](10 - size)), `${range} >= 0 and <= ${9 - size}. Received ${10 - size}`);
    is(`${write} to what goes away`, result(() => gone[write]({ valueOf: () => (gone.buffer.transfer(), 1) }, 0)), 'RangeError ERR_BUFFER_OUT_OF_BOUNDS: Attempt to access memory outside buffer bounds');
  }

  // node only has memory that can't change behind a flag, and writes to it
  if (ArrayBuffer.prototype.transferToImmutable) {
    const fixed = Buffer.from(new Uint8Array(8).fill(1).buffer.transferToImmutable());
    is(`${write} to what can't change`, result(() => fixed[write](one, 0)).slice(0, 9), 'TypeError');
    is(`${write} to what can't change wrote`, fixed.join(), '1,1,1,1,1,1,1,1');
    is(`${read} of what can't change`, fixed[read](), new DataView(fixed.buffer)[get](0, little));
  }
}

// one to six bytes
for (const [ read, write, signed, little ] of [ [ 'readIntLE', 'writeIntLE', true, true ], [ 'readIntBE', 'writeIntBE', true, false ], [ 'readUIntLE', 'writeUIntLE', false, true ], [ 'readUIntBE', 'writeUIntBE', false, false ] ]) {
  for (let size = 1; size <= 6; size++) {
    const low = signed ? -(2 ** (size * 8 - 1)) : 0, high = signed ? 2 ** (size * 8 - 1) - 1 : 2 ** (size * 8) - 1;
    for (const value of [ low, high, 0, 1, 77, Math.trunc(high / 3) ]) for (const at of [ 0, 1, 21 - size ]) {
      start();
      let rest = value < 0 ? value + 2 ** (size * 8) : value;
      for (let i = 0; i < size; i++, rest = Math.floor(rest / 256)) expected[3 + at + (little ? i : size - 1 - i)] = rest % 256;
      is(`${write}(${value}, ${at}, ${size})`, buffer[write](value, at, size), at + size);
      is(`${write}(${value}, ${at}, ${size}) wrote`, all.join(), expected.join());
      is(`${read}(${at}, ${size})`, buffer[read](at, size), value);
    }
    const shown = size > 4 ? (signed ? `>= -(2 ** ${size * 8 - 1}) and < 2 ** ${size * 8 - 1}` : `>= 0 and < 2 ** ${size * 8}`) : `>= ${low} and <= ${high}`;
    for (const value of [ low - 1, high + 1 ]) is(`${write}(${value}, 0, ${size})`, result(() => buffer[write](value, 0, size)).replace(/ Received.*/, ''), `RangeError ERR_OUT_OF_RANGE: The value of "value" is out of range. It must be ${shown}.`);
    is(`${read} behind`, result(() => buffer[read](22 - size, size)), `RangeError ERR_OUT_OF_RANGE: The value of "offset" is out of range. It must be >= 0 and <= ${21 - size}. Received ${22 - size}`);
  }
  for (const [ size, error ] of [
    [ 0, 'RangeError ERR_OUT_OF_RANGE: The value of "byteLength" is out of range. It must be >= 1 and <= 6. Received 0' ],
    [ 7, 'RangeError ERR_OUT_OF_RANGE: The value of "byteLength" is out of range. It must be >= 1 and <= 6. Received 7' ],
    [ 2.5, 'RangeError ERR_OUT_OF_RANGE: The value of "byteLength" is out of range. It must be an integer. Received 2.5' ],
    [ undefined, 'TypeError ERR_INVALID_ARG_TYPE: The "byteLength" argument must be of type number. Received undefined' ],
    [ '2', 'TypeError ERR_INVALID_ARG_TYPE: The "byteLength" argument must be of type number. Received type string (\'2\')' ]
  ]) {
    is(`${read}(0, ${size})`, result(() => buffer[read](0, size)), error);
    is(`${write}(1, 0, ${size})`, result(() => buffer[write](1, 0, size)), error);
  }
  is(`${read}()`, result(() => buffer[read]()), 'TypeError ERR_INVALID_ARG_TYPE: The "offset" argument must be of type number. Received undefined');
}

// a length of its own says nothing about the memory
for (const value of [ 1e6, 2 ** 33, -4, NaN, 'x' ]) {
  const liar = Object.defineProperty(Buffer.from(new Uint8Array([ 1, 2, 3, 4 ]).buffer), 'length', { value });
  is(`read inside a length of ${value}`, liar.readUInt16LE(2), 1027);
  is(`read behind a length of ${value}`, result(() => liar.readUInt32LE(4)).slice(0, 10), 'RangeError');
  is(`write behind a length of ${value}`, result(() => liar.writeUInt32LE(1, 2 ** 32)).slice(0, 10), 'RangeError');
}

// other views are their bytes, other things have none
const proto = Buffer.prototype;
is('of a Uint8Array', proto.readUInt16LE.call(new Uint8Array([ 1, 2, 3 ]), 1), 770);
for (const other of [ 'text', 5, {}, null ]) {
  is(`read of ${other}`, /Error/.test(result(() => proto.readDoubleLE.call(other, 0))), true);
  is(`write to ${other}`, /Error/.test(result(() => proto.writeInt32LE.call(other, 1, 0))), true);
}
// one byte asks for the kind of the offset before the value's range, more bytes after it
is('a byte, both wrong', result(() => buffer.writeUInt8(300, '1')).slice(0, 9), 'TypeError');
is('two bytes, both wrong', result(() => buffer.writeUInt16LE(70000, '1')).slice(0, 10), 'RangeError');
is('without a BigInt', result(() => buffer.writeBigInt64LE(1, 0)), 'TypeError undefined: Cannot mix BigInt and other types, use explicit conversions');
is('another name', buffer.readUint8(1) + buffer.readUint32LE(1), buffer.readUInt8(1) + buffer.readUInt32LE(1));
console.log('ok');
