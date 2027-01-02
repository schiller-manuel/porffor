// Reading and writing properties of null and undefined says of which one and how the property is
// called, here for objects whose layout is known.
const said = [], later = x => process.argv.length > 99 ? null : x;
const say = (name, f) => {
  try { said.push(name + ': nothing ' + f()); } catch (e) { said.push(name + ': ' + (e instanceof TypeError) + ' ' + e.message); }
};

class Point {
  constructor(x, next) { this.x = x; this.next = next; }
  get twice() { return this.x * 2; }
  set twice(v) { this.x = v / 2; }
  move(by) { this.x += by; return this; }
}
const tag = Symbol('tag');
class Node { constructor(left) { this.left = left; } }
const points = [ new Point(1, new Point(2, null)), new Point(3, null), new Point(4, undefined) ];
const rounds = process.argv.length > 99 ? 1 : 3;

for (let i = 0; i < rounds; i++) {
  const p = points[i], q = p.next;
  say(i + ' field', () => q.x);
  say(i + ' two', () => q.next.x);
  say(i + ' getter', () => q.twice);
  say(i + ' method', () => q.move(1).x);
  say(i + ' method with a call', () => q.move(later(1)).x);
  say(i + ' set', () => { q.x = 5; return q.x; });
  say(i + ' setter', () => { q.twice = 6; return q.x; });
  say(i + ' add', () => { q.x += 5; return q.x; });
  say(i + ' count', () => q.x++);
  say(i + ' strict', () => { 'use strict'; q.x = 1; return q.x; });
  say(i + ' twice over', () => { q.next.x = 1; return 'set'; });
}

// only null, only undefined
const lone = new Node(null), empty = new Node(undefined);
if (later(1)) lone.left = later(null);
say('null', () => lone.left.left);
say('undefined', () => empty.left.left);
say('null set', () => { lone.left.left = 1; });
say('undefined set', () => { empty.left.left = 1; });

// lists, texts
const lists = [ [ 1, 2 ], null, undefined ];
for (let i = 0; i < rounds; i++) {
  const list = lists[i];
  say(i + ' length', () => list.length);
  say(i + ' first', () => list[0]);
  say(i + ' at', () => list[i]);
  say(i + ' later', () => list[i + 0.5]);
  say(i + ' push', () => list.push(3));
  say(i + ' map', () => list.map(x => x + 1).join());
  say(i + ' put', () => { list[i] = 4; return list[i]; });
}
const texts = [ 'abc', null, undefined ];
for (let i = 0; i < rounds; i++) {
  const text = texts[i];
  say(i + ' text length', () => text.length);
  say(i + ' char', () => text[i]);
  say(i + ' trim', () => text.trim());
  say(i + ' split', () => text.split('').reverse().join(''));
}
const found = /b(c)/.exec(later('abd'));
say('match', () => found[1]);
say('index', () => found.index);
say('groups', () => found.groups.a);
say('found', () => points.find(p => p.x > later(100)).x);
say('map', () => new Map([ [ 'a', points[0] ] ]).get(later('b')).x);

// names of all kinds
const keys = { x: 1, y: 2 }, names = [ 'x', 'y', 'ключ', "it's", '' ];
for (let i = 0; i < rounds; i++) {
  const o = [ keys, null, undefined ][i];
  for (const name of names) say(i + ' ' + name, () => o[name]);
  say(i + ' symbol', () => o[tag]);
  say(i + ' wide', () => o.ключ);
  say(i + ' quoted', () => o['two words']);
  say(i + ' boolean', () => o[i > 5]);
  say(i + ' null as a name', () => o[later(null)]);
}

class Hidden {
  #inner;
  constructor(inner) { this.#inner = inner; }
  static inner(o) { return o.#inner; }
  static put(o, x) { o.#inner = x; return 'put'; }
}
const hidden = [ new Hidden(1), null, undefined ];
for (let i = 0; i < rounds; i++) {
  say(i + ' private', () => Hidden.inner(hidden[i]));
  say(i + ' private set', () => Hidden.put(hidden[i], 2));
}

const want = [
  '0 field: nothing 2',
  '0 two: true Cannot read properties of null (reading \'x\')',
  '0 getter: nothing 4',
  '0 method: nothing 3',
  '0 method with a call: nothing 4',
  '0 set: nothing 5',
  '0 setter: nothing 3',
  '0 add: nothing 8',
  '0 count: nothing 8',
  '0 strict: nothing 1',
  '0 twice over: true Cannot set properties of null (setting \'x\')',
  '1 field: true Cannot read properties of null (reading \'x\')',
  '1 two: true Cannot read properties of null (reading \'next\')',
  '1 getter: true Cannot read properties of null (reading \'twice\')',
  '1 method: true Cannot read properties of null (reading \'move\')',
  '1 method with a call: true Cannot read properties of null (reading \'move\')',
  '1 set: true Cannot set properties of null (setting \'x\')',
  '1 setter: true Cannot set properties of null (setting \'twice\')',
  '1 add: true Cannot read properties of null (reading \'x\')',
  '1 count: true Cannot read properties of null (reading \'x\')',
  '1 strict: true Cannot set properties of null (setting \'x\')',
  '1 twice over: true Cannot read properties of null (reading \'next\')',
  '2 field: true Cannot read properties of undefined (reading \'x\')',
  '2 two: true Cannot read properties of undefined (reading \'next\')',
  '2 getter: true Cannot read properties of undefined (reading \'twice\')',
  '2 method: true Cannot read properties of undefined (reading \'move\')',
  '2 method with a call: true Cannot read properties of undefined (reading \'move\')',
  '2 set: true Cannot set properties of undefined (setting \'x\')',
  '2 setter: true Cannot set properties of undefined (setting \'twice\')',
  '2 add: true Cannot read properties of undefined (reading \'x\')',
  '2 count: true Cannot read properties of undefined (reading \'x\')',
  '2 strict: true Cannot set properties of undefined (setting \'x\')',
  '2 twice over: true Cannot read properties of undefined (reading \'next\')',
  'null: true Cannot read properties of null (reading \'left\')',
  'undefined: true Cannot read properties of undefined (reading \'left\')',
  'null set: true Cannot set properties of null (setting \'left\')',
  'undefined set: true Cannot set properties of undefined (setting \'left\')',
  '0 length: nothing 2',
  '0 first: nothing 1',
  '0 at: nothing 1',
  '0 later: nothing undefined',
  '0 push: nothing 3',
  '0 map: nothing 2,3,4',
  '0 put: nothing 4',
  '1 length: true Cannot read properties of null (reading \'length\')',
  '1 first: true Cannot read properties of null (reading \'0\')',
  '1 at: true Cannot read properties of null (reading \'1\')',
  '1 later: true Cannot read properties of null (reading \'1.5\')',
  '1 push: true Cannot read properties of null (reading \'push\')',
  '1 map: true Cannot read properties of null (reading \'map\')',
  '1 put: true Cannot set properties of null (setting \'1\')',
  '2 length: true Cannot read properties of undefined (reading \'length\')',
  '2 first: true Cannot read properties of undefined (reading \'0\')',
  '2 at: true Cannot read properties of undefined (reading \'2\')',
  '2 later: true Cannot read properties of undefined (reading \'2.5\')',
  '2 push: true Cannot read properties of undefined (reading \'push\')',
  '2 map: true Cannot read properties of undefined (reading \'map\')',
  '2 put: true Cannot set properties of undefined (setting \'2\')',
  '0 text length: nothing 3',
  '0 char: nothing a',
  '0 trim: nothing abc',
  '0 split: nothing cba',
  '1 text length: true Cannot read properties of null (reading \'length\')',
  '1 char: true Cannot read properties of null (reading \'1\')',
  '1 trim: true Cannot read properties of null (reading \'trim\')',
  '1 split: true Cannot read properties of null (reading \'split\')',
  '2 text length: true Cannot read properties of undefined (reading \'length\')',
  '2 char: true Cannot read properties of undefined (reading \'2\')',
  '2 trim: true Cannot read properties of undefined (reading \'trim\')',
  '2 split: true Cannot read properties of undefined (reading \'split\')',
  'match: true Cannot read properties of null (reading \'1\')',
  'index: true Cannot read properties of null (reading \'index\')',
  'groups: true Cannot read properties of null (reading \'groups\')',
  'found: true Cannot read properties of undefined (reading \'x\')',
  'map: true Cannot read properties of undefined (reading \'x\')',
  '0 x: nothing 1',
  '0 y: nothing 2',
  '0 ключ: nothing undefined',
  '0 it\'s: nothing undefined',
  '0 : nothing undefined',
  '0 symbol: nothing undefined',
  '0 wide: nothing undefined',
  '0 quoted: nothing undefined',
  '0 boolean: nothing undefined',
  '0 null as a name: nothing undefined',
  '1 x: true Cannot read properties of null (reading \'x\')',
  '1 y: true Cannot read properties of null (reading \'y\')',
  '1 ключ: true Cannot read properties of null (reading \'ключ\')',
  '1 it\'s: true Cannot read properties of null (reading \'it\'s\')',
  '1 : true Cannot read properties of null (reading \'\')',
  '1 symbol: true Cannot read properties of null (reading \'Symbol(tag)\')',
  '1 wide: true Cannot read properties of null (reading \'ключ\')',
  '1 quoted: true Cannot read properties of null (reading \'two words\')',
  '1 boolean: true Cannot read properties of null (reading \'false\')',
  '1 null as a name: true Cannot read properties of null (reading \'null\')',
  '2 x: true Cannot read properties of undefined (reading \'x\')',
  '2 y: true Cannot read properties of undefined (reading \'y\')',
  '2 ключ: true Cannot read properties of undefined (reading \'ключ\')',
  '2 it\'s: true Cannot read properties of undefined (reading \'it\'s\')',
  '2 : true Cannot read properties of undefined (reading \'\')',
  '2 symbol: true Cannot read properties of undefined (reading \'Symbol(tag)\')',
  '2 wide: true Cannot read properties of undefined (reading \'ключ\')',
  '2 quoted: true Cannot read properties of undefined (reading \'two words\')',
  '2 boolean: true Cannot read properties of undefined (reading \'false\')',
  '2 null as a name: true Cannot read properties of undefined (reading \'null\')',
  '0 private: nothing 1',
  '0 private set: nothing put',
  '1 private: true Cannot read properties of null (reading \'#inner\')',
  '1 private set: true Cannot set properties of null (setting \'#inner\')',
  '2 private: true Cannot read properties of undefined (reading \'#inner\')',
  '2 private set: true Cannot set properties of undefined (setting \'#inner\')'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
