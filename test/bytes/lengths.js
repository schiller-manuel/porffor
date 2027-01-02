// x.length and x.byteLength of an x nothing is known about
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const kind = f => { try { const r = f(); return typeof r === 'string' ? JSON.stringify(r) : String(r); } catch (e) { return e.constructor.name; } };
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];
const len = x => kind(() => any(x).length), bytes = x => kind(() => any(x).byteLength);
const both = (x, a, b, what) => { eq(len(x), a, what + '.length'); eq(bytes(x), b, what + '.byteLength'); };

both('', '0', 'undefined', 'empty text');
both('abc', '3', 'undefined', 'text');
both('äöü€', '4', 'undefined', 'wide text');
both(String(12345), '5', 'undefined', 'built text');
let built = '';
for (let i = 0; i < 40; i++) { built += i % 7; both(built, String(i + 1), 'undefined', 'growing text'); }
both(new String('four'), '4', 'undefined', 'String object');
both([], '0', 'undefined', 'empty array');
both([ 1, 2, 3 ], '3', 'undefined', 'array');
both([ , , ], '2', 'undefined', 'holes');
const far = [];
far.length = 4294967295;
both(far, '4294967295', 'undefined', 'longest array');
far.length = 2147483648;
both(far, '2147483648', 'undefined', 'array above 2^31');

const buffer = new ArrayBuffer(24);
const types = { Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array };
for (const name in types) {
  const T = types[name], size = T.BYTES_PER_ELEMENT;
  both(new T(3), '3', String(3 * size), name);
  both(new T(0), '0', '0', 'empty ' + name);
  both(new T(buffer), String(24 / size), '24', name + ' of a buffer');
  both(new T(buffer, 8, 1), '1', String(size), 'part ' + name);
}
both(buffer, 'undefined', '24', 'ArrayBuffer');
both(new SharedArrayBuffer(12), 'undefined', '12', 'SharedArrayBuffer');
both(new DataView(buffer, 4), 'undefined', '20', 'DataView');
both(new DataView(buffer, 4, 3), 'undefined', '3', 'part DataView');
both(Buffer.from('héllo'), '6', '6', 'Buffer');
both(Buffer.alloc(0), '0', '0', 'empty Buffer');

const changing = new ArrayBuffer(4, { maxByteLength: 16 }), view = new Uint8Array(changing), words = new Uint16Array(changing, 2), part = new Uint8Array(changing, 1, 3);
both(view, '4', '4', 'changing view');
both(words, '1', '2', 'changing words');
both(part, '3', '3', 'part of a changing buffer');
changing.resize(9);
both(view, '9', '9', 'grown view');
both(words, '3', '6', 'grown words');
both(part, '3', '3', 'part of a grown buffer');
changing.resize(2);
both(view, '2', '2', 'shrunk view');
both(words, '0', '0', 'shrunk words');
both(part, '0', '0', 'part of a shrunk buffer');
both(changing, 'undefined', '2', 'changing buffer');

both({}, 'undefined', 'undefined', 'object');
both({ length: 'own', byteLength: null }, '"own"', 'null', 'object with both');
both({ get length() { return 7; }, get byteLength() { return 8; } }, '7', '8', 'getters');
both(Object.create({ length: 1, byteLength: 2 }), '1', '2', 'inherited');
both({ get length() { throw new RangeError('no'); }, get byteLength() { throw new SyntaxError('no'); } }, 'RangeError', 'SyntaxError', 'throwing getters');
both((a, b) => a, '2', 'undefined', 'function');
both(function () { }, '0', 'undefined', 'function without parameters');
both(class { constructor(a) { } }, '1', 'undefined', 'class');
both(class { static length = 'x'; static byteLength = 5; }, '"x"', '5', 'class with both');
(function () { both(arguments, '2', 'undefined', 'arguments'); })(1, 2);
both(new Proxy([ 1, 2 ], {}), '2', 'undefined', 'proxy of an array');
both(new Proxy({}, { get: (_, name) => name }), '"length"', '"byteLength"', 'proxy');
for (const [ x, what ] of [ [ 5, 'number' ], [ NaN, 'NaN' ], [ true, 'boolean' ], [ 5n, 'bigint' ], [ 2n ** 70n, 'large bigint' ], [ Symbol('s'), 'symbol' ], [ new Map([ [ 1, 2 ] ]), 'Map' ], [ new Set([ 1 ]), 'Set' ], [ new Date(0), 'Date' ], [ /x/, 'RegExp' ] ])
  both(x, 'undefined', 'undefined', what);
both(null, 'TypeError', 'TypeError', 'null');
both(undefined, 'TypeError', 'TypeError', 'undefined');

class Named extends Uint8Array { get size() { return this.length * 2; } }
both(new Named(3), '3', '3', 'class made from Uint8Array');
class List extends Array { }
const list = new List();
list.push(1, 2);
both(list, '2', 'undefined', 'class made from Array');

// other names, and names in brackets
const name = [ 'length', 'byteLength' ];
eq(name.map(x => String(any([ 1 ])[x])).join(), '1,undefined', 'computed');
eq(any(new Uint8Array(3))['byteLength'] + any(new Uint8Array(3))['length'], 6, 'in brackets');
const x = any(null);
eq(String(x?.length) + String(x?.byteLength), 'undefinedundefined', 'optional');
eq(any({ a: { length: 3 } }).a.length, 3, 'nested');

// written lengths
const short = any([ 1, 2, 3 ]);
short.length = 1;
eq(len(short), '1', 'array cut');
short.length++;
eq(len(short), '2', 'array longer');
short.length += 3;
eq(len(short), '5', 'array much longer');
const o = any({});
o.length = 'x';
o.byteLength = 1;
both(o, '"x"', '1', 'written object');
