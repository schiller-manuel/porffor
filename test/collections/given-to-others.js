// maps and sets that code of unknown origin gets hold of: it can put anything into them
const out = JSON.parse('[ {} ]')[0], run = JSON.parse('[ 0, 1 ]');
const sum = x => (x ?? 0) + 1;
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };

const counts = new Map();
counts.set('a', 1);
out.counts = counts;
const count = k => sum(counts.get(k));
check('before', count('a'), 2);
for (const i of run) out.counts.set('a', i ? 'text ' : 7);
check('get', count('a'), 'text 1');

const byCall = new Map();
byCall.set('a', 1);
out.byCall = byCall;
out.put = Map.prototype.set;
for (const i of run) out.put.call(byCall, 'b', i ? 'text ' : 7);
check('get what was put by call', sum(byCall.get('b')), 'text 1');
const values = () => { let r = 0; for (const x of byCall.values()) r += x; return r; };
check('values', values(), '1text ');
const pairs = () => { let r = 0; for (const [ , x ] of byCall) r += x; return r; };
check('pairs', pairs(), '1text ');
const each = () => { let r = 0; byCall.forEach(x => { r += x; }); return r; };
check('forEach', each(), '1text ');
const listed = () => { let r = 0; for (const [ , x ] of [ ...byCall ]) r += x; return r; };
check('listed', listed(), '1text ');

const keys = new Set();
keys.add(1).add(2);
out.keys = keys;
for (const i of run) out.keys.add(i ? 'text ' : 7);
const total = () => { let r = 0; for (const x of keys) r += x; return r; };
check('for of', total(), '10text ');
const first = () => { let r = 0; for (const x of keys.keys()) r += x; return r; };
check('keys', first(), '10text ');
const inEach = () => { let r = 0; keys.forEach(x => { r += x; }); return r; };
check('forEach of a set', inEach(), '10text ');

const inMap = new Map();
inMap.set(1, 1);
out.inMap = inMap;
for (const i of run) out.inMap.set(i ? 'text ' : 7, 1);
const keyed = () => { let r = 0; for (const x of inMap.keys()) r += x; return r; };
check('keys of a map', keyed(), '8text ');
const eachKey = () => { let r = 0; inMap.forEach((x, k) => { r += k; }); return r; };
check('forEach of keys', eachKey(), '8text ');

const weakly = new WeakMap(), key = {};
weakly.set(key, 1);
out.weakly = weakly;
for (const i of run) out.weakly.set(key, i ? 'text ' : 7);
const weak = () => sum(weakly.get(key));
check('weak', weak(), 'text 1');

const copied = new Map();
copied.set(1, 1);
out.copied = copied;
for (const i of run) out.copied.set(1, i ? 'text ' : 7);
const copy = new Map(copied);
const ofCopy = () => sum(copy.get(1));
check('copy', ofCopy(), 'text 1');

// only known code changes this one, but what it puts into it is unknown
const mine = new Map();
mine.set(1, 1);
out.mine = mine;
const makers = [ x => x, x => 'text ' + x ], made = JSON.parse('[ 0, 1 ]').map(i => makers[i]);
for (const i of run) mine.set(1, made[i](5));
const ofMine = () => sum(mine.get(1));
check('unknown value', ofMine(), 'text 51');
console.log('ok');
