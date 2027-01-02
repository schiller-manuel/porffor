// nothing is left above the length of a list, however it came about: an element stored further up leaves holes, and a loop
// that reads past the end finds nothing
const s = Symbol('hidden'), parsed = JSON.parse('{"a":1,"b":2,"c":[9,8,7,6,5,4,3,2,1],"t":"one two three"}');
const hidden = names => { const o = {}; for (const k of names) o[k] = k.length; o[s] = 3; return o; };
const lists = () => {
  const c = () => parsed.c.slice(), made = {
    keys: Object.keys(hidden([ 'a', 'b' ])), only: Object.keys({ [s]: 1 }), names: Object.getOwnPropertyNames(hidden([ 'x' ])), all: Reflect.ownKeys(hidden([ 'x', 'y' ])),
    values: Object.values(hidden([ 'a', 'b', 'c' ])), entries: Object.entries(hidden([ 'a' ])), symbols: Object.getOwnPropertySymbols(hidden([ 'a', 'b', 'c' ])),
    popped: c(), shifted: c(), cut: c(), shorter: c(), emptied: c(), filled: new Array(3).fill(1), concat: c().concat([ 1 ], c()), slice: c().slice(2, 4), split: parsed.t.split(' '),
    match: parsed.t.match(/[aeiou]/g), filter: c().filter(x => x > 7), map: c().map(String), flat: [ c(), [ c() ] ].flat(2), from: Array.from({ length: 3 }, (_, i) => i), spread: [ ...c(), ...parsed.t ],
    set: [ ...new Set([ 1, 2, 2, 3 ]) ], sorted: c().sort(), reversed: c().reverse(), rest: ((a, ...l) => l)(...c()), json: JSON.parse('[1,2,3]'), literal: [ 1, 2, 3 ], of: Array.of(4, 5), forin: []
  };
  const hide = hidden([ 'p', 'q' ]);
  Object.defineProperty(hide, 'p', { enumerable: false });
  made.partly = Object.keys(hide); made.partlyValues = Object.values(hide); made.partlyEntries = Object.entries(hide);
  for (const k in hide) made.forin.push(k);
  made.popped.pop(); made.popped.pop(); made.shifted.shift(); made.shifted.shift(); made.shifted.shift(); made.cut.splice(1, 5); made.shorter.length = 2; made.emptied.length = 0;
  return made;
};
const show = l => { let t = ''; for (let i = 0; i < l.length; i++) t += (i in l ? typeof l[i] === 'symbol' ? 'symbol' : String(l[i]) : '_') + ','; return t; };
const shown = lists();
for (const k of Object.keys(shown)) { const l = shown[k]; l[l.length + 1] = 'end'; console.log(k, show(l)); }
// read in a loop, by where they end
function past(all, ends, n) {
  let found = 0;
  for (let i = 0; i < all.length; i++) if (all[i][ends[i] + n] !== undefined) found++;
  return found;
}
const some = Object.values(lists()), ends = some.map(l => l.length);
for (let n = 0; n < 12; n++) console.log(n, past(some, ends, n), past(some, ends, -1 - n));
