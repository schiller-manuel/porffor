// what a program puts in front of length, byteLength, byteOffset and buffer of typed arrays, or in their place
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const never = () => Math.random() > 2, any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const n = Number(process.argv[30] ?? 3);
const sizes = x => [ x.length, x.byteLength, x.byteOffset ].join();
const sum = x => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]; return s; };

// one view, while others of its kind stay as they are
{ const x = new Uint8Array(4), y = new Uint8Array(4).fill(2); Object.defineProperty(x, 'length', { value: 'mine' }); eq(x.length + x.byteLength, 'mine4', 'own length'); eq(sum(y), 8, 'another'); }
{ const x = new Uint8Array(4).fill(2); Object.defineProperty(x, 'length', { value: 2 }); eq(sum(x), 4, 'a loop over an own length'); }
{ const x = new Uint16Array(4).fill(2); Object.defineProperty(x, 'byteLength', { value: 'mine' }); eq(x.length + x.byteLength, '4mine', 'own byteLength'); eq(x.byteLength + 1, 'mine1', 'added to'); }
{ const x = any(new Int8Array(4).fill(2)); Object.defineProperty(x, 'length', { get() { return this.byteLength - 1; } }); eq(sum(x), 6, 'an own getter of an unknown one'); eq(sizes(x), '3,4,0', 'its sizes'); }
{ const x = any(new Int16Array(4)), y = any(new Int16Array(5)); Object.defineProperty(x, any('byteLength'), { value: 'mine' }); eq(sizes(x) + ' ' + sizes(y), '4,mine,0 5,10,0', 'an unknown name'); }

// classes made from them
{
  class Own extends Uint8Array { get length() { return 'own'; } get byteOffset() { return 'own'; } get buffer() { return 'own'; } }
  class Twice extends Uint8Array { get length() { return super.length * 2; } get byteLength() { return 'own' + super.byteLength; } }
  const x = new Own(4), y = new Twice(4);
  eq(sizes(x) + x.buffer, 'own,4,ownown', 'a class');
  eq(sizes(y) + y.buffer.byteLength, '8,own4,04', 'a class that asks above it');
  eq([ x, y, new Uint8Array(3) ].map(sizes).join(' '), 'own,4,own 8,own4,0 3,3,0', 'together');
}

// other prototypes, that lead to the getters or don't
{
  const Bytes = function (n) { const b = new Uint8Array(n); Object.setPrototypeOf(b, Bytes.prototype); return b; };
  Bytes.prototype = { constructor: Bytes, sum() { let s = 0; for (let i = 0; i < this.length; i++) s += this[i]; return s; } };
  Object.setPrototypeOf(Bytes.prototype, Uint8Array.prototype);
  const x = Bytes(n);
  x.fill(7);
  eq(sizes(x) + ' ' + x.sum() + ' ' + (x instanceof Uint8Array), '3,3,0 21 true', 'a prototype further down');
}
{ const x = new Uint16Array(n); Object.setPrototypeOf(x, null); eq(sizes(x) + ' ' + x[0], ',, 0', 'no prototype'); }
{ const x = new Int16Array(n); Object.setPrototypeOf(x, any({ length: 'above' })); eq(sizes(x) + ' ' + x[0], 'above,, 0', 'an unknown prototype'); }
{ const x = new Int32Array(n); Object.setPrototypeOf(x, Uint8Array.prototype); eq(sizes(x) + ' ' + x.BYTES_PER_ELEMENT, '3,12,0 1', 'the prototype of another kind'); }
{ const x = new Float64Array(n); x.__proto__ = { get length() { return 'above'; }, __proto__: Float64Array.prototype }; eq(sizes(x), 'above,24,0', 'a getter above'); }
{ const x = any(new Uint8ClampedArray(n)); Object.setPrototypeOf(x, [ 1, 2, 3, 4, 5 ]); eq(sizes(x) + ' ' + x[1] + ' ' + x[4], '5,, 0 undefined', 'a list above'); }

// Buffers have a prototype of their own between, that has nothing of these names
{
  const list = [ any(Buffer.from('hello')), any(Buffer.alloc(9)), any(new Uint8Array(3)), any([ 1, 2 ]), any('four'), any(Buffer.from('x')) ];
  const all = () => list.map(x => `${x.length} ${x.byteLength} ${x.buffer?.byteLength > 0}`).join();
  eq(all(), '5 5 true,9 9 true,3 3 true,2 undefined false,4 undefined false,1 1 true', 'buffers');
  Object.defineProperty(any(list[0]), any('length'), { value: 77, configurable: true });
  eq(all().slice(0, 9), '77 5 true', 'the length of one');
  Object.defineProperty(any(list[0]), any('byteLength'), { value: 78 });
  eq(all().slice(0, 20), '77 78 true,9 9 true,', 'and its byteLength');
  delete any(list[0])[any('length')];
  eq(all().slice(0, 9), '5 78 true', 'the length again');
  class Own extends Uint8Array {}
  list.length = 0;
  list.push(any(new Own(4)), any(new Own(5)));
  eq(all(), '4 4 true,5 5 true', 'an empty class');
  Object.defineProperty(any(Own.prototype), any('length'), { get() { return -this.byteLength; }, configurable: true });
  eq(all(), '-4 4 true,-5 5 true', 'its prototype gets a length');
  delete any(Own.prototype)[any('length')];
  eq(all(), '4 4 true,5 5 true', 'and loses it');
  const x = any(new Uint8Array(6));
  list.push(x);
  Object.setPrototypeOf(x, any({ __proto__: Uint8Array.prototype, a: 1 }));
  eq(all().slice(18), '6 6 true', 'an unknown prototype that leads there');
  Object.setPrototypeOf(x, any({ __proto__: Uint8Array.prototype, byteLength: 'above' }));
  eq(all().slice(18), '6 above true', 'one with a byteLength');
  Object.setPrototypeOf(x, any(Int16Array.prototype));
  eq(all().slice(18), '6 6 true', 'that of another kind');
  Object.setPrototypeOf(x, any(null));
  eq(all().slice(18), 'undefined undefined false', 'none');
}

// other getters in the language's own objects
{
  const T = Object.getPrototypeOf(Uint8Array.prototype), had = Object.getOwnPropertyDescriptor(T, 'byteLength'), x = new Float32Array(3), y = any(new Uint8Array(3));
  for (const k of [ 'byteLength' ]) Object.defineProperty(T, k, { get() { return 'any' + this.length; }, configurable: true });
  eq(x.byteLength + y.byteLength, 'any3any3', 'another getter');
  Object.defineProperty(T, 'byteLength', had);
  eq(x.byteLength + y.byteLength, 15, 'the old one again');
  delete T.byteLength;
  eq(x.byteLength + ' ' + y.byteLength, 'undefined undefined', 'none');
}
