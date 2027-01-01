// functions made by bind have no prototype of their own until they are given one
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: got ${got}, expected ${want}`);
};
function F() { this.x = 1; }
const make = (f, list = []) => Reflect.construct(F, list, f);
const reads = [];

const none = function () {}.bind(null);
check('none', none.prototype, undefined);
check('no own one', Object.getOwnPropertyNames(none).join(), 'length,name');
check('made with none', Object.getPrototypeOf(make(none)) === F.prototype || Object.getPrototypeOf(make(none)) === Object.prototype, true);

const got = function () {}.bind(null);
Object.defineProperty(got, 'prototype', { get() { reads.push('read'); return { a: 1 }; } });
check('getter', got.prototype.a, 1);
check('made with a getter', make(got).a, 1);
check('reads', reads.length, 2);

const defined = function () {}.bind(null);
Object.defineProperty(defined, 'prototype', { value: { a: 2 } });
check('defined', defined.prototype.a, 2);
check('made with a defined one', make(defined).a, 2);
check('view made with it', Reflect.construct(DataView, [ new ArrayBuffer(4) ], defined).a, 2);

const given = function () {}.bind(null);
given.prototype = { a: 3 };
check('given', given.prototype.a, 3);
check('made with a given one', make(given).a, 3);
check('map made with it', Reflect.construct(Map, [], given).a, 3);
check('its names', Object.getOwnPropertyNames(given).join(), 'length,name,prototype');

const named = function () {}.bind(null);
Object.defineProperty(named, 'name', { get() { return 'n' + reads.length; } });
check('name', named.name, 'n2');
check('length', named.length, 0);

// the other functions keep theirs
check('kept', new F() instanceof F, true);
check('kept its constructor', F.prototype.constructor === F, true);

const buffer = new ArrayBuffer(3, { maxByteLength: 3 }), shrinks = function () {}.bind(null);
Object.defineProperty(shrinks, 'prototype', { get() { buffer.resize(2); return DataView.prototype; } });
let error;
try { Reflect.construct(DataView, [ buffer, 3 ], shrinks); } catch (e) { error = e; }
check('buffer too small by then', error?.name, 'RangeError');

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
