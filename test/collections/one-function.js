// going over something, values() and keys() are one function under several names
const S = Symbol.iterator, log = [], unknown = {}, other = process.argv.length > 5;
const check = (name, got, want) => { if (String(got) !== want) throw new Error(`${name}: got ${String(got)}, expected ${want}`); };
const known = { array: [ 1, 2 ], map: new Map([ [ 3, 4 ] ]), set: new Set([ 5, 6 ]), bytes: new Uint8Array([ 7, 8 ]) };
for (const k in known) unknown[other ? 'x' : k] = known[k];
const call = (o, k) => [ ...o[k]() ];

check('same', [ Array.prototype.values === Array.prototype[S], known.array.values === known.array[S], known.map.entries === known.map[S], known.set.values === known.set[S],
  known.set.keys === known.set.values, known.bytes.values === known.bytes[S] ], 'true,true,true,true,true,true');
check('same, unknown', [ unknown.array.values === unknown.array[S], unknown.map.entries === unknown.map[S], unknown.set.keys === unknown.set[S], unknown.bytes.values === unknown.bytes[S] ], 'true,true,true,true');
check('names', [ known.array[S].name, unknown.map[S].name, unknown.set[S].name, known.set.keys.name, unknown.bytes[S].name, 'x'[S].name ], 'values,entries,values,values,values,[Symbol.iterator]');
check('called', [ ...known.array[S](), ...known.map[S](), ...known.set[S](), ...known.set.keys(), ...known.bytes[S]() ], '1,2,3,4,5,6,5,6,7,8');
check('called, unknown', [ ...unknown.array[S](), ...unknown.map[S](), ...unknown.set[S](), ...unknown.set.keys(), ...unknown.bytes[S]() ], '1,2,3,4,5,6,5,6,7,8');
check('called by name', [ call(unknown.array, S), call(unknown.map, S), call(unknown.set, 'keys'), call(unknown.set, S), call(unknown.bytes, S) ], '1,2,3,4,5,6,5,6,7,8');
const d = Object.getOwnPropertyDescriptor(Map.prototype, S);
check('described', [ d.writable, d.enumerable, d.configurable, d.value === Map.prototype.entries, Object.hasOwn(Set.prototype, 'keys') ], 'true,false,true,true,true');

// replacing one name leaves the others
const { keys, values } = Set.prototype, own = Array.prototype.values;
Set.prototype.keys = function () { log.push('keys'); return keys.call(this); };
check('keys replaced', [ ...unknown.set.keys(), ...unknown.set.values(), ...unknown.set[S](), ...unknown.set, ...call(unknown.set, 'keys') ], '5,6,5,6,5,6,5,6,5,6');
check('keys replaced, calls', log, 'keys,keys');
Set.prototype.values = function () { log.push('values'); return values.call(this); };
check('values replaced', [ ...unknown.set.values(), ...unknown.set[S](), ...unknown.set ], '5,6,5,6,5,6');
Array.prototype.values = function () { log.push('array'); return own.call(this); };
check('values of arrays replaced', [ ...unknown.array.values(), ...unknown.array[S](), ...unknown.array ], '1,2,1,2,1,2');
check('calls', [ log, Array.prototype[S] === own, Set.prototype[S] === values ], 'keys,keys,values,array,true,true');
