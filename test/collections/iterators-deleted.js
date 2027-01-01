// the iterators of maps, sets and arrays taken away, none is put there
import assert from 'node:assert';

const one = Number(JSON.parse('1')), map = new Map([ [ 'a', one ] ]), set = new Set([ one, 2 ]), list = [ one, 2, 3 ];
const keys = () => { let s = ''; for (const [ k ] of map) s += k; return s; }, sum = () => { let n = 0; for (const v of set) n += v; return n; };
const total = () => { let n = 0; for (const v of list) n += v; return n; };
assert.strictEqual(keys() + sum() + total(), 'a36');
delete Map.prototype[Symbol.iterator];
delete Set.prototype[Symbol.iterator];
assert.throws(keys, TypeError);
assert.throws(sum, TypeError);
assert.throws(() => [ ...set ], TypeError);
assert.throws(() => new Map(map), TypeError);
assert.strictEqual([ ...map.keys(), ...set.values() ].join(), 'a,1,2');

// assert goes over arrays itself
const fails = f => { try { f(); } catch (e) { return e instanceof TypeError; } return false; };
const { prototype } = Array;
delete prototype[Symbol.iterator];
if (!fails(total) || !fails(() => Math.max(...list)) || !fails(() => new Set(list))) throw new Error('arrays');
if (Array.from(list).length !== 3 || new Uint8Array(list)[2] !== 3) throw new Error('lengths');
console.log('ok');
