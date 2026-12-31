// errors of big integers say the same whether they come while compiling or running
const [ word, none, half, seven, object, list, minus, large, many ] = JSON.parse('["abc", null, 1.5, 7, {}, [1, 2], -1, 9007199254740992, 1e40]');
const missing = JSON.parse('[1]').map(() => undefined)[0], symbol = Symbol('q'), wide = JSON.parse('"\\u4e2d"'), one = BigInt(seven) - 6n;
const said = f => { try { return `gave ${String(f())}`; } catch (e) { return `${e.name}: ${e.message}`; } };
const is = (f, want) => { const got = said(f); if (got !== want) throw new Error(`${f}: ${got} instead of ${want}`); };

const texts = [ [ word, 'abc' ], [ wide, '\u4e2d' ], [ '12x', '12x' ], [ '-0x1', '-0x1' ], [ object, '[object Object]' ], [ list, '1,2' ] ];
const types = [ [ none, 'null' ], [ missing, 'undefined' ], [ symbol, 'Symbol(q)' ] ];
for (const [ x, name ] of [ ...texts, ...types, [ seven, '7' ], [ half, '1.5' ] ]) {
  const want = `${texts.some(t => t[0] === x) ? 'SyntaxError' : 'TypeError'}: Cannot convert ${name} to a BigInt`;
  if (typeof x !== 'number') is(() => BigInt(x), want);
  is(() => BigInt.asIntN(64, x), want);
  is(() => BigInt.asUintN(8, x), want);
  is(() => { const a = new BigInt64Array(1); a[0] = x; return a[0]; }, want);
  is(() => new BigUint64Array([ x ])[0], want);
  is(() => new BigInt64Array(1).fill(x), want);
  is(() => new DataView(new ArrayBuffer(8)).setBigInt64(0, x), want);
}
for (const x of [ half, NaN, Infinity, -Infinity, -1.25, 1e-7, many + .5 === many ? half : many ]) {
  is(() => BigInt(x), `RangeError: The number ${x} cannot be converted to a BigInt because it is not an integer`);
  is(() => BigInt.asIntN(64, BigInt(x)), `RangeError: The number ${x} cannot be converted to a BigInt because it is not an integer`);
}
is(() => BigInt(), 'TypeError: Cannot convert undefined to a BigInt');

const mixed = 'TypeError: Cannot mix BigInt and other types, use explicit conversions', number = 'TypeError: Cannot convert a BigInt value to a number';
is(() => one + seven, mixed);
is(() => one * half, mixed);
is(() => none - one, mixed);
is(() => one & missing, mixed);
is(() => new BigInt64Array(new Int8Array(seven)), mixed);
is(() => new Int8Array(new BigInt64Array(seven)), mixed);
is(() => new BigInt64Array(seven).set(new Int8Array(seven)), mixed);
is(() => +one, number);
is(() => Math.max(one), number);
is(() => isNaN(one), number);
is(() => new Int8Array(seven).fill(one), number);
is(() => new Int8Array(seven).set([ one ]), number);
is(() => Math.max(symbol), 'TypeError: Cannot convert a Symbol value to a number');
is(() => isNaN(symbol), 'TypeError: Cannot convert a Symbol value to a number');
for (const bits of [ minus, large ]) {
  is(() => BigInt.asIntN(bits, one), 'RangeError: Invalid value: not (convertible to) a safe integer');
  is(() => BigInt.asUintN(bits, one), 'RangeError: Invalid value: not (convertible to) a safe integer');
}
for (const x of [ one, [ one ], { a: { b: one } } ]) is(() => JSON.stringify(x), 'TypeError: Do not know how to serialize a BigInt');
is(() => JSON.stringify(list, () => one), 'TypeError: Do not know how to serialize a BigInt');
console.log('ok');
