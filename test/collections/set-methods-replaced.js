// has, keys and size that the program puts on Set.prototype and Map.prototype are asked by union and the others
const equal = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
let log = [];
const said = () => { const text = log.join(' '); log = []; return text; };
const list = s => [ ...s ].join();
const a = new Set(JSON.parse('[1,2,3]')), b = new Set(JSON.parse('[3,2,7,8]')), m = new Map(JSON.parse('[[2,0],[4,0],[5,0]]'));
const all = what => {
  equal(list(a.union(b)), '1,2,3,7,8', what); equal(list(a.intersection(b)), '2,3', what); equal(list(a.difference(m)), '1,3', what); equal(list(a.symmetricDifference(m)), '1,3,4,5', what);
  equal(`${a.isSubsetOf(b)} ${a.isSupersetOf(b)} ${a.isDisjointFrom(m)} ${a.isDisjointFrom(new Set([ 9 ]))}`, 'false false false true', what);
};
all('as they are'); equal(said(), '', 'nobody asked');

const { has, keys } = Set.prototype, mapHas = Map.prototype.has, mapKeys = Map.prototype.keys;
Set.prototype.has = function (x) { log.push('has:' + x); return has.call(this, x); };
all('with another has'); equal(said(), 'has:1 has:2 has:3 has:1', 'has of sets');
Set.prototype.has = has;
all('with has again'); equal(said(), '', 'has again');

Object.defineProperty(Set.prototype, 'keys', { configurable: true, writable: true, value() { log.push('keys:'); return keys.call(this); } });
all('with other keys'); equal(said(), 'keys: keys:', 'keys of sets');
Set.prototype.keys = keys;
all('with keys again'); equal(said(), '', 'keys again');

Map.prototype.keys = function () { log.push('map keys:'); return mapKeys.call(this); };
Map.prototype.has = function (x) { log.push('map has:' + x); return mapHas.call(this, x); };
all('with others of maps'); equal(said(), 'map has:1 map has:2 map has:3 map keys: map has:1 map has:2', 'methods of maps');
Map.prototype.keys = mapKeys;
Map.prototype.has = mapHas;
all('with these again'); equal(said(), '', 'these again');

// a number of members that isn't right
const size = Object.getOwnPropertyDescriptor(Set.prototype, 'size');
Object.defineProperty(Set.prototype, 'size', { configurable: true, get() { log.push('size'); return 1; } });
equal(new Set([ 3 ]).isSubsetOf(b), true, 'as many as it has'); equal(new Set([ 3, 2 ]).isSubsetOf(b), false, 'too many for it'); equal(said(), 'size size', 'size of sets');
Object.defineProperty(Set.prototype, 'size', size);
all('with size again'); equal(said(), '', 'size again');

delete Set.prototype.has;
try { a.union(b); throw new Error('union without has'); } catch (e) { if (!(e instanceof TypeError)) throw e; }
Set.prototype.has = has;
all('with has once more');

console.log('ok');
