// going over promises and calling things that are no functions
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const p = Promise.resolve(1), list = [ p, { a: 1 }, [ 1, 2 ], new Map([ [ 1, 2 ] ]), () => 5, null, 3 ];
const t = f => { try { return String(f()); } catch (e) { return e.name; } };
for (const x of list) say(t(() => { const [ a ] = x; return a; }), t(() => [ ...x ].length), t(() => x()), t(() => new x()), t(() => x.call(1)));
globalThis.leak = list; for (const x of globalThis['le' + 'ak']) say(t(() => x()), t(() => { let n = 0; for (const y of x) n++; return n; }));
Promise.prototype[Symbol.iterator] = function* () { yield 7; yield this === p; };
for (const x of list) say(t(() => { const [ a, b ] = x; return a + ',' + b; }), t(() => [ ...x ].length));

const want = [
  'TypeError TypeError TypeError TypeError TypeError',
  'TypeError TypeError TypeError TypeError TypeError',
  '1 2 TypeError TypeError TypeError',
  '1,2 1 TypeError TypeError TypeError',
  'TypeError TypeError 5 TypeError 5',
  'TypeError TypeError TypeError TypeError TypeError',
  'TypeError TypeError TypeError TypeError TypeError',
  'TypeError TypeError',
  'TypeError TypeError',
  'TypeError 2',
  'TypeError 1',
  '5 TypeError',
  'TypeError TypeError',
  'TypeError TypeError',
  '7,true 2',
  'TypeError TypeError',
  '1,2 2',
  '1,2,undefined 1',
  'TypeError TypeError',
  'TypeError TypeError',
  'TypeError TypeError'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
