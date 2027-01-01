// Object.prototype.toString of values that were given another prototype, one with a tag or without.
const toString = Object.prototype.toString, hide = x => new Proxy({ x }, {}).x;
const make = () => hide([ async () => {}, function* () {}, async function* () {}, () => {}, new Map(), new Set(), Promise.resolve(), new WeakMap(), new WeakSet(), new WeakRef({}), new ArrayBuffer(1), new DataView(new ArrayBuffer(1)), new Uint8Array(1),
  counts(), [], new Date(0), new Error('e'), /x/, {} ]);
function* counts() { yield 1; }
const show = list => list.map(x => toString.call(x).slice(8, -1)).join(' ');
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got}\ninstead of\n${want}`); };
const own = 'AsyncFunction GeneratorFunction AsyncGeneratorFunction Function Map Set Promise WeakMap WeakSet WeakRef ArrayBuffer DataView Uint8Array Generator Array Date Error RegExp Object';
const none = 'Function Function Function Function Object Object Object Object Object Object Object Object Object Object Array Date Error RegExp Object';

check('as made', show(make()), own);
for (const [ name, proto, want ] of hide([
  [ 'Object.prototype', Object.prototype, none ], [ 'nothing', null, none ], [ 'an empty object', {}, none ], [ 'a tag', { [Symbol.toStringTag]: 'Other' }, none.replace(/\w+/g, 'Other') ],
  [ 'a number as the tag', { [Symbol.toStringTag]: 5 }, none ], [ 'Map.prototype', Map.prototype, none.replace(/\w+/g, 'Map') ], [ 'Array.prototype', Array.prototype, none ],
  [ 'a function', () => {}, none ], [ 'a map', new Map(), none.replace(/\w+/g, 'Map') ]
])) {
  const list = make();
  for (const x of list) Object.setPrototypeOf(x, proto);
  check(name, show(list), want);
  check(name + ' again', show(list), want);
  // the others stay as they are
  check('others, after ' + name, show(make()), own);
}
console.log('ok');
