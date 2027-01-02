// what a promise was given is seen everywhere
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const p = Promise.resolve(1); p.status = 'x'; p.value = { a: 1 };
const names = o => { const r = []; for (const k in o) r.push(k); return r.join(); };
const mixed = [ p, { status: 's', b: 2 }, [ 1 ], () => 0 ];
for (const m of mixed) say(names(m), Object.keys(m).join(), JSON.stringify(m), 'status' in m, m.status, Object.hasOwn(m, 'value'), m.hasOwnProperty('value'));
say(JSON.stringify({ ...p }), JSON.stringify(Object.assign({}, p)), JSON.stringify(Object.entries(p)));
delete p.status; say(names(p), p.status, 'status' in p);
Object.defineProperty(p, 'hidden', { value: 3, enumerable: false }); say(names(p), p.hidden);
Object.defineProperty(p, 'got', { get() { return this === p; }, enumerable: true }); say(names(p), p.got);
Object.freeze(p); try { p.more = 1; say('no error'); } catch (e) { say(e.name); } say(p.more);

const want = [
  'status,value status,value {"status":"x","value":{"a":1}} true x true true',
  'status,b status,b {"status":"s","b":2} true s false false',
  '0 0 [1] false undefined false false',
  '  undefined false undefined false false',
  '{"status":"x","value":{"a":1}} {"status":"x","value":{"a":1}} [["status","x"],["value",{"a":1}]]',
  'value undefined false',
  'value 3',
  'value,got true',
  'TypeError',
  'undefined'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
