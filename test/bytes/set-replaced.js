// set, constructor and species changed for a kind of typed array
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const n = any(4), seen = [];

const bytes = new Uint8Array(n), signed = new Int8Array(n), words = new Uint16Array(n), doubles = new Float64Array(n);
const parts = () => [ bytes.subarray(1, 3), signed.subarray(1, 3), words.subarray(1, 3), doubles.subarray(1, 3) ].map(x => x.constructor.name + x.length).join();
eq(parts(), 'Uint8Array2,Int8Array2,Uint16Array2,Float64Array2', 'before');

// another class for all parts of a kind
class Part extends Int8Array {}
Object.defineProperty(Int8Array, Symbol.species, { get() { seen.push('species'); return Part; }, configurable: true });
eq(signed.subarray(1, 3) instanceof Part, true, 'species');
eq(seen.join(), 'species', 'species is asked');
// a constructor of one of them
const own = new Uint16Array(n);
Object.defineProperty(own, 'constructor', { get() { seen.push('constructor'); return Uint16Array; } });
own.subarray(1);
eq(seen.join(), 'species,constructor', 'the constructor is asked');
Float64Array.prototype.constructor = class extends Float64Array { get also() { return true; } };
eq(doubles.subarray(1, 3).also, true, 'constructor of the prototype');
eq(words.subarray(1, 3).constructor, Uint16Array, 'others stay');

Uint8Array.prototype.set = function (list, at) { seen.push('bytes ' + list.length + ' ' + at); };
bytes.set(new Uint8Array(2), 1);
words.set(new Uint16Array([ 5, 6 ]), 1);
eq(seen.slice(2).join(), 'bytes 2 1', 'another set');
eq(words.join(), '0,5,6,0', 'set of others');
