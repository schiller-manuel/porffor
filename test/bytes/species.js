// subarray, slice and map make what constructor and Symbol.species say, also when these change after many calls
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what + ' (' + e + ')'); return; }
  throw new Error(what + ': did not throw');
};
const Above = Object.getPrototypeOf(Uint8Array);
const proto = Uint8Array.prototype;
const bytes = new Uint8Array([ 1, 2, 3, 4, 5, 6 ]), words = new Uint16Array([ 7, 8, 9 ]);

const plain = what => {
  for (let i = 0; i < 3; i++) {
    const sub = bytes.subarray(1, 4), copy = bytes.slice(1, 4), twice = bytes.map(x => x * 2);
    for (const x of [ sub, copy, twice, words.subarray(1) ]) eq(Object.getPrototypeOf(x), x === sub || x === copy || x === twice ? proto : Uint16Array.prototype, what);
    eq(sub.buffer, bytes.buffer, what + ', buffer');
    eq(sub.join() + ' ' + copy.join() + ' ' + twice.join(), '2,3,4 2,3,4 2,4,6,8,10,12', what + ', bytes');
    eq(words.subarray(1).join(), '8,9', what + ', words');
  }
};
plain('untouched');

class Bytes extends Uint8Array {
  sum() { let s = 0; for (const x of this) s += x; return s; }
}
class Plain extends Uint8Array {
  static get [Symbol.species]() { return Uint8Array; }
}
class Wide extends Uint8Array {
  static get [Symbol.species]() { return Uint16Array; }
}

const own = new Bytes([ 1, 2, 3, 4 ]);
for (let i = 0; i < 3; i++) {
  eq(own.subarray(1).sum(), 9, 'subclass subarray');
  eq(own.slice(2).sum(), 7, 'subclass slice');
  eq(own.map(x => x + 1) instanceof Bytes, true, 'subclass map');
  eq(own.subarray(1).subarray(1).constructor, Bytes, 'subclass twice');
  eq(Object.getPrototypeOf(new Plain(4).subarray(1)), proto, 'species of a subclass');
  eq(new Wide([ 1, 2, 3, 4 ]).subarray(2, 3) instanceof Uint16Array, true, 'other type');
  throws(() => new Wide([ 1, 2, 3, 4 ]).subarray(2), RangeError, 'other type, too long');
  eq(new Wide([ 1, 2, 300 ]).slice(1).join(), '2,44', 'other type, slice');
  plain('next to subclasses');
}

// a write, a getter, a deletion of constructor. each undone
let calls = 0;
function Other(a, b, c) { calls++; return new Bytes(a, b, c); }
Other[Symbol.species] = Other;
const put = value => { proto.constructor = value; };
const check = (what, set) => {
  plain('before ' + what);
  set();
  for (let i = 0; i < 2; i++) {
    calls = 0;
    const sub = bytes.subarray(1, 3), copy = bytes.slice(1, 3);
    eq(sub instanceof Bytes && copy instanceof Bytes, true, what);
    eq(calls, 2, what + ', calls');
    eq(sub.join() + copy.join(), '2,32,3', what + ', bytes');
    eq(words.subarray(1).join(), '8,9', what + ', another type');
  }
};
const undo = () => Object.defineProperty(proto, 'constructor', { value: Uint8Array, writable: true, enumerable: false, configurable: true });

check('constructor written', () => put(Other));
put(Uint8Array);
check('constructor written again', () => put(Other));
undo();
check('constructor defined', () => Object.defineProperty(proto, 'constructor', { value: Other }));
undo();
check('constructor getter', () => Object.defineProperty(proto, 'constructor', { get() { return Other; } }));
undo();
plain('constructor undone');

put(undefined);
eq(Object.getPrototypeOf(bytes.subarray(1)), proto, 'constructor undefined');
for (const x of [ null, 5, 'a', true ]) {
  put(x);
  throws(() => bytes.subarray(1), TypeError, 'constructor ' + x);
  throws(() => bytes.slice(1), TypeError, 'constructor ' + x);
}
put({});
eq(Object.getPrototypeOf(bytes.slice(1)), proto, 'constructor without species');
put({ [Symbol.species]: null });
eq(Object.getPrototypeOf(bytes.slice(1)), proto, 'species null');
put({ [Symbol.species]: 5 });
throws(() => bytes.slice(1), TypeError, 'species 5');
put({ [Symbol.species]: () => {} });
throws(() => bytes.slice(1), TypeError, 'species that cannot construct');
put(BigInt64Array);
throws(() => bytes.slice(1), TypeError, 'bigints for bytes');
put(Uint16Array);
eq(bytes.slice(1).constructor, Uint16Array, 'words for bytes');
undo();
plain('all undone');

delete proto.constructor;
throws(() => bytes.subarray(1), TypeError, 'constructor deleted');
undo();
plain('constructor back');

// one view with a constructor or a prototype of its own
const one = new Uint8Array([ 1, 2, 3 ]);
eq(Object.getPrototypeOf(one.subarray(1)), proto, 'before its own constructor');
one.constructor = Other;
eq(one.subarray(1) instanceof Bytes, true, 'own constructor');
plain('own constructor of another view');
delete one.constructor;
eq(Object.getPrototypeOf(one.subarray(1)), proto, 'own constructor deleted');
Object.setPrototypeOf(one, Bytes.prototype);
eq(one.subarray(1).sum(), 5, 'own prototype');
Object.setPrototypeOf(one, null);
eq(Uint8Array.prototype.subarray.call(one, 1).constructor, Uint8Array, 'no prototype');

// species of the constructors
Object.defineProperty(Uint8Array, Symbol.species, { get() { calls++; return Bytes; }, configurable: true });
calls = 0;
eq(bytes.subarray(1) instanceof Bytes, true, 'own species');
eq(bytes.slice(1) instanceof Bytes, true, 'own species, slice');
eq(calls, 2, 'species is read each time');
eq(Object.getPrototypeOf(words.subarray(1)), Uint16Array.prototype, 'species of another type');
delete Uint8Array[Symbol.species];
plain('own species deleted');

const { get } = Object.getOwnPropertyDescriptor(Above, Symbol.species);
Object.defineProperty(Above, Symbol.species, { get() { return this === Uint8Array ? Bytes : this; }, configurable: true });
eq(bytes.subarray(1) instanceof Bytes, true, 'species of all types');
eq(Object.getPrototypeOf(words.subarray(1)), Uint16Array.prototype, 'species of all types, words');
Object.defineProperty(Above, Symbol.species, { get });
plain('species of all types undone');

Object.setPrototypeOf(Uint8Array, Function.prototype);
eq(Object.getPrototypeOf(bytes.subarray(1)), proto, 'no species');
Uint8Array[Symbol.species] = Bytes;
eq(bytes.subarray(1) instanceof Bytes, true, 'species as a value');
delete Uint8Array[Symbol.species];
Object.setPrototypeOf(Uint8Array, Above);
plain('constructor inherits again');

// what a constructor gets, and results it may not give
let got;
put({ [Symbol.species]: function (...args) { got = args; return new Uint8Array(...args); } });
bytes.subarray(2, 5);
eq(got.length + ' ' + (got[0] === bytes.buffer) + ' ' + got[1] + ' ' + got[2], '3 true 2 3', 'arguments for subarray');
bytes.slice(2, 5);
eq(got.join(), '3', 'arguments for slice');
const tracking = new Uint8Array(new ArrayBuffer(4, { maxByteLength: 8 }));
tracking.subarray(1);
eq(got[2], undefined, 'arguments for a view that can grow');
put({ [Symbol.species]: function () { return new Uint8Array(1); } });
throws(() => bytes.slice(1), TypeError, 'too short');
put({ [Symbol.species]: function () { return {}; } });
throws(() => bytes.subarray(1), TypeError, 'no typed array');
undo();
plain('at the end');

console.log('ok');
