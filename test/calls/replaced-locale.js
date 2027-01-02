// Array.prototype.toLocaleString.call(x) runs the function of the program, not the one it replaces
const check = (name, actual, expected) => {
  if (actual !== expected) throw new Error(`${name}: got ${String(actual)}, expected ${String(expected)}`);
};

let calls = 0;
const old = Number.prototype.toLocaleString;
Number.prototype.toLocaleString = function () { calls++; return 'n' + old.call(this); };
check('array', `${[ 1, 2 ].toLocaleString()} ${calls}`, 'n1,n2 2');
check('call', `${Array.prototype.toLocaleString.call([ 1, 2 ])} ${calls}`, 'n1,n2 4');
check('call of an array-like', `${Array.prototype.toLocaleString.call({ length: 2, 0: 5, 1: null })} ${calls}`, 'n5, 5');
check('apply', `${Array.prototype.toLocaleString.apply([ 3 ], [])} ${calls}`, 'n3 6');
check('number', `${(5).toLocaleString()} ${calls}`, 'n5 7');
const f = Array.prototype.toLocaleString;
check('variable', `${f.call([ 3, 4 ])} ${calls}`, 'n3,n4 9');

for (const T of [ Uint8Array, Float64Array ]) {
  const buffer = new ArrayBuffer(4 * T.BYTES_PER_ELEMENT, { maxByteLength: 8 * T.BYTES_PER_ELEMENT }), array = new T(buffer, 0, 4);
  let left = 2;
  Number.prototype.toLocaleString = function () { if (--left === 0) buffer.resize(2 * T.BYTES_PER_ELEMENT); return old.call(this); };
  check('array that gets smaller', `${Array.prototype.toLocaleString.call(array)} ${left}`, '0,0,, 0');
}
console.log('ok');
