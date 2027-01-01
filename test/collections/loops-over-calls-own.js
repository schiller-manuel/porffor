// lists, maps and sets with methods of their own or of their class are gone over by those
const hide = x => new Proxy({ x }, {}).x;
const text = v => Array.isArray(v) ? '[' + v.map(text).join() + ']' : String(v);
const loops = {
  keys(x) { let s = ''; for (const v of x.keys()) s += text(v) + ' '; return s; },
  values(x) { let s = ''; for (const v of x.values()) s += text(v) + ' '; return s; },
  entries(x) { let s = ''; for (const v of x.entries()) s += text(v) + ' '; return s; },
  pairs(x) { let s = ''; for (const [ k, v ] of x.entries()) s += `[${text(k)},${text(v)}] `; return s; },
  itself(x) { let s = ''; for (const v of x) s += text(v) + ' '; return s; },
};
// what each way gives, in the order of loops. a text stands for what all after it give
const check = (name, x, ...want) => {
  Object.keys(loops).forEach((k, i) => {
    let got;
    try { got = loops[k](hide(x)).trim(); } catch (e) { got = e.constructor.name; }
    if (got !== want[i]) throw new Error(`${name}, ${k}: got ${got} for ${want[i]}`);
  });
};
const own = (x, o) => Object.assign(x, o);
// twice: what was found the first time is asked for again
for (let round = 0; round < 2; round++) {
  check('list', [ 1, , 'x' ], '0 1 2', '1 undefined x', '[0,1] [1,undefined] [2,x]', '[0,1] [1,undefined] [2,x]', '1 undefined x');
  check('list with a name', own([ 1, 2 ], { name: 'x' }), '0 1', '1 2', '[0,1] [1,2]', '[0,1] [1,2]', '1 2');
  check('list with values', own([ 1, 2 ], { values: () => [ 'a' ] }), '0 1', 'a', '[0,1] [1,2]', '[0,1] [1,2]', '1 2');
  check('list with keys', own([ 1, 2 ], { keys: () => 'ab' }), 'a b', '1 2', '[0,1] [1,2]', '[0,1] [1,2]', '1 2');
  check('list with entries', own([ 1, 2 ], { entries: () => [ 'ab' ] }), '0 1', '1 2', 'ab', '[a,b]', '1 2');
  check('list with an iterator', own([ 1, 2 ], { [Symbol.iterator]: () => [ 'i' ].values() }), '0 1', '1 2', '[0,1] [1,2]', '[0,1] [1,2]', 'i');
  check('list without values', own([ 1, 2 ], { values: undefined }), '0 1', 'TypeError', '[0,1] [1,2]', '[0,1] [1,2]', '1 2');
  check('map', new Map([ [ 1, 2 ], [ 0, 0 ] ]), '1 0', '2 0', '[1,2] [0,0]', '[1,2] [0,0]', '[1,2] [0,0]');
  check('map with a name', own(new Map([ [ 1, 2 ] ]), { name: 4 }), '1', '2', '[1,2]', '[1,2]', '[1,2]');
  check('map with values', own(new Map([ [ 1, 2 ] ]), { values: () => 'bc' }), '1', 'b c', '[1,2]', '[1,2]', '[1,2]');
  check('map with keys', own(new Map([ [ 1, 2 ] ]), { keys: () => new Set([ 'd' ]) }), 'd', '2', '[1,2]', '[1,2]', '[1,2]');
  check('map with entries', own(new Map([ [ 1, 2 ] ]), { entries: () => [ [ 7, 8 ] ] }), '1', '2', '[7,8]', '[7,8]', '[1,2]');
  check('map without keys', own(new Map([ [ 1, 2 ] ]), { keys: null }), 'TypeError', '2', '[1,2]', '[1,2]', '[1,2]');
  check('set', new Set([ 1, 0 ]), '1 0', '1 0', '[1,1] [0,0]', '[1,1] [0,0]', '1 0');
  check('set with values', own(new Set([ 1 ]), { values: () => new Map([ [ 'd', 1 ] ]) }), '1', '[d,1]', '[1,1]', '[1,1]', '1');
  check('set with keys', own(new Set([ 1 ]), { keys: () => [ 'k' ] }), 'k', '1', '[1,1]', '[1,1]', '1');
  check('set with entries', own(new Set([ 1 ]), { entries: () => new Map([ [ 'd', 1 ] ]) }), '1', '1', '[d,1]', '[d,1]', '1');
}

class List extends Array { values() { return [ 'List', this.length ]; } }
class Lists extends Array { *keys() { yield 'Lists'; yield* super.keys(); } }
class Plain extends Array {}
class Keys extends Map { entries() { return super.entries(); } values() { return super.keys(); } }
class Turned extends Map { keys() { return [ ...super.keys() ].reverse(); } }
class Late extends Map {}
class Loud extends Set { values() { return [ ...super.values() ].map(x => x + '!'); } }
class Other extends Set { [Symbol.iterator]() { return [ 'Other' ].values(); } }
const made = { list: List.from([ 1, 2 ]), lists: Lists.from([ 3, 4 ]), plain: Plain.from([ 5, 6 ]), keys: new Keys([ [ 1, 2 ], [ 3, 4 ] ]), turned: new Turned([ [ 1, 2 ], [ 3, 4 ] ]), late: new Late([ [ 1, 2 ], [ 3, 4 ] ]), loud: new Loud([ 5, 6 ]), other: new Other([ 7 ]) };
for (let round = 0; round < 2; round++) {
  check('List', made.list, '0 1', 'List 2', '[0,1] [1,2]', '[0,1] [1,2]', '1 2');
  check('Lists', made.lists, 'Lists 0 1', '3 4', '[0,3] [1,4]', '[0,3] [1,4]', '3 4');
  check('Plain', made.plain, '0 1', '5 6', '[0,5] [1,6]', '[0,5] [1,6]', '5 6');
  check('Keys', made.keys, '1 3', '1 3', '[1,2] [3,4]', '[1,2] [3,4]', '[1,2] [3,4]');
  check('Turned', made.turned, '3 1', '2 4', '[1,2] [3,4]', '[1,2] [3,4]', '[1,2] [3,4]');
  check('Late', made.late, round ? 'late' : '1 3', '2 4', '[1,2] [3,4]', '[1,2] [3,4]', '[1,2] [3,4]');
  check('Loud', made.loud, '5 6', '5! 6!', '[5,5] [6,6]', '[5,5] [6,6]', '5 6');
  check('Other', made.other, '7', '7', '[7,7]', '[7,7]', 'Other');
  Late.prototype.keys = () => [ 'late' ];
}
made.plain.values = () => [ 'own' ];
check('Plain with values', made.plain, '0 1', 'own', '[0,5] [1,6]', '[0,5] [1,6]', '5 6');
check('another Plain', Plain.from([ 8 ]), '0', '8', '[0,8]', '[0,8]', '8');
delete made.plain.values;
check('Plain without values', made.plain, '0 1', '5 6', '[0,5] [1,6]', '[0,5] [1,6]', '5 6');

// one that is first gone over by its own iterator, and its class has more
class Hidden extends Map { keys() { return [ 'hidden' ]; } }
if (loops.itself(hide(new Hidden([ [ 1, 2 ] ]))) !== '[1,2] ') throw new Error('itself');
check('Hidden', new Hidden([ [ 1, 2 ] ]), 'hidden', '2', '[1,2]', '[1,2]', '[1,2]');

// given to another prototype
const as = (x, p) => Object.setPrototypeOf(x, p);
const between = { keys: { value: () => [ 'between' ] } }, gets = { values: { get: () => () => [ 'got' ] } };
for (let round = 0; round < 2; round++) {
  check('map as one', as(new Map([ [ 1, 2 ] ]), Map.prototype), '1', '2', '[1,2]', '[1,2]', '[1,2]');
  check('list as one', as([ 5, 6 ], Array.prototype), '0 1', '5 6', '[0,5] [1,6]', '[0,5] [1,6]', '5 6');
  const list = as([ 1, 2 ], Map.prototype);
  for (const k of [ 'keys', 'values', 'entries' ]) {
    let got = '';
    try { got = loops[k](hide(list)); } catch (e) { got = e.constructor.name; }
    if (got !== 'TypeError') throw new Error(`a list as a map, ${k}: ${got}`);
  }
  check('set as a map', as(new Set([ 1 ]), Map.prototype), 'TypeError', 'TypeError', 'TypeError', 'TypeError', 'TypeError');
  check('map as a set', as(new Map([ [ 1, 2 ] ]), Set.prototype), 'TypeError', 'TypeError', 'TypeError', 'TypeError', 'TypeError');
  check('list alone', as([ 1, 2 ], Object.create(null)), 'TypeError', 'TypeError', 'TypeError', 'TypeError', 'TypeError');
  check('map alone', as(new Map([ [ 1, 2 ] ]), null), 'TypeError', 'TypeError', 'TypeError', 'TypeError', 'TypeError');
  check('list with one between', as([ 1, 2 ], Object.create(Array.prototype)), '0 1', '1 2', '[0,1] [1,2]', '[0,1] [1,2]', '1 2');
  check('list with keys between', as([ 1, 2 ], Object.create(Array.prototype, between)), 'between', '1 2', '[0,1] [1,2]', '[0,1] [1,2]', '1 2');
  check('map with keys between', as(new Map([ [ 1, 2 ] ]), Object.create(Map.prototype, between)), 'between', '2', '[1,2]', '[1,2]', '[1,2]');
  check('set with a getter between', as(new Set([ 1 ]), Object.create(Set.prototype, gets)), '1', 'got', '[1,1]', '[1,1]', '1');
  check('list for one', Object.create([ 1, 2 ]), '0 1', '1 2', '[0,1] [1,2]', '[0,1] [1,2]', '1 2');
  check('map for one', Object.create(new Map([ [ 1, 2 ] ])), 'TypeError', 'TypeError', 'TypeError', 'TypeError', 'TypeError');
  const { keys, values, entries } = Array.prototype;
  check('like a list', { length: 2, 0: 'a', 1: 'b', keys, values, entries, [Symbol.iterator]: values }, '0 1', 'a b', '[0,a] [1,b]', '[0,a] [1,b]', 'a b');
}

// elements that are only on prototypes, or read by a getter
const holes = [ 1, , 3 ];
for (const [ set, want ] of [ [ () => { Array.prototype[1] = 'one'; }, 'one' ], [ () => { Array.prototype[1] = 0; }, '0' ], [ () => Object.defineProperty(Array.prototype, 1, { get() { return this.length + 100; }, configurable: true }), '103' ], [ () => { delete Array.prototype[1]; }, 'undefined' ], [ () => { Object.prototype[1] = null; }, 'null' ], [ () => { delete Object.prototype[1]; }, 'undefined' ] ]) {
  set();
  check('holes', holes, '0 1 2', `1 ${want} 3`, `[0,1] [1,${want}] [2,3]`, `[0,1] [1,${want}] [2,3]`, `1 ${want} 3`);
}
const got = Object.defineProperty([ 1, 2, 3 ], 1, { get() { return this.length; } });
check('a getter', got, '0 1 2', '1 3 3', '[0,1] [1,3] [2,3]', '[0,1] [1,3] [2,3]', '1 3 3');
console.log('ok');
