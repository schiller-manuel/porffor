// Array.from, groupBy, Set, Map, WeakSet and WeakMap go over what has an iterator of its own
const said = [];
const say = (name, f) => { let x; try { x = f(); } catch (e) { x = 'threw ' + e.constructor.name + (e.message.startsWith('stop') ? ' ' + e.message : ''); } said.push(name + ': ' + String(x)); };
class Tree {
  constructor(v) { this.v = v; this.kids = []; this.up = null; }
  add(k) { k.up = this; this.kids.push(k); return k; }
  *[Symbol.iterator]() { yield this; for (const k of this.kids) yield* k; }
}
class Range {
  constructor(a, b) { this.a = a; this.b = b; this.closed = 0; }
  [Symbol.iterator]() { const r = this; let i = r.a; return { next() { return i < r.b ? { value: i++, done: false } : { value: undefined, done: true }; }, return() { r.closed++; return {}; } }; }
}
class Steps { constructor(n) { this.n = n; this.ended = 0; } *[Symbol.iterator]() { try { for (let i = 0; i < this.n; i++) yield i; } finally { this.ended++; } } }
class Pairs { constructor(n) { this.n = n; } *[Symbol.iterator]() { for (let i = 0; i < this.n; i++) yield [ 'k' + i, i * i ]; } }
class Nodes { constructor(...x) { this.x = x; } *[Symbol.iterator]() { for (const x of this.x) yield [ x, x.v ]; } }
class Bag { constructor(...x) { this.x = x; } }
class Late { constructor(n) { this.n = n; } }
class Bad { constructor(n) { this.n = n; } [Symbol.iterator]() { return 5; } }
class Never { constructor(n) { this.n = n; } }
Never.prototype[Symbol.iterator] = undefined;
class Five { constructor(n) { this.n = n; } }
Five.prototype[Symbol.iterator] = 5;
class Got { constructor(n) { this.n = n; this.asked = 0; } get [Symbol.iterator]() { this.asked++; return function* () { yield this.n; yield this.n + 1; }; } }
class Like { constructor(n) { this.length = n; for (let i = 0; i < n; i++) this[i] = i * 3; } }
class Both { constructor(n) { this.length = n; } *[Symbol.iterator]() { yield 'one'; yield 'two'; } }
class Sub extends Both { constructor(n) { super(n); this.extra = 1; } }
class Over extends Both { *[Symbol.iterator]() { yield* super[Symbol.iterator](); yield 'three'; } }
const build = d => { const t = new Tree(d); for (let i = 0; i < d; i++) t.add(build(d - 1)); return t; };
const code = c => c.length === 1 ? c.charCodeAt(0) : c.codePointAt(0) + '!';

for (let round = 1; round < 5; round++) {
  const t = build(round > 2 ? 1 : round), r = new Range(round, round * 3), p = new Pairs(round), s = new Steps(round + 2);
  say('tree', () => Array.from(t).map(x => x.v).join());
  say('tree f', () => Array.from(t, (x, i) => x.v * 2 + ':' + i).join());
  say('tree this', () => Array.from(t, function (x) { return this.k + x.v; }, { k: round }).join());
  say('tree set', () => { const all = new Set(t); return all.size + ' ' + all.has(t.kids[0]) + ' ' + all.has(r); });
  say('tree weak', () => { const all = new WeakSet(t); return all.has(t.kids[0]) + ' ' + all.has(r); });
  say('tree weak map', () => { const all = new WeakMap(new Nodes(t, t.kids[0])); return all.get(t) + ' ' + all.get(t.kids[0]) + ' ' + all.get(r); });
  say('parents', () => Array.from(t).filter(x => x.up === t).length);
  say('range', () => Array.from(r).join() + ' ' + Array.from(r, x => x + .5).join() + ' ' + [ ...new Set(r) ].join());
  say('pairs', () => { const m = new Map(p); return m.size + ' ' + [ ...m.keys() ].join() + ' ' + m.get('k1'); });
  say('group', () => { const g = Object.groupBy(r, x => x % 2 ? 'odd' : 'even'); return Object.keys(g).join() + ' ' + g.odd?.join(); });
  say('group map', () => { const g = Map.groupBy(s, x => x % 2); return g.size + ' ' + g.get(1).join() + ' ' + s.ended; });
  say('throws', () => Array.from(r, x => { if (x > round) throw new Error('stop ' + x + ' ' + r.closed); return x; }));
  say('closed', () => r.closed);
  say('throws in steps', () => Array.from(s, x => { if (x === round) throw new Error('stop ' + x); return x; }));
  say('ended', () => s.ended);

  say('no iterator', () => Array.from(new Bag(1, 2)).length);
  say('no iterator set', () => new Set(new Bag(1, 2)).size);
  if (round === 3) Late.prototype[Symbol.iterator] = function* () { for (let i = 0; i < this.n; i++) yield 'late' + i; };
  say('late', () => Array.from(new Late(round)).join());
  say('late set', () => new Set(new Late(round)).size);
  say('bad', () => Array.from(new Bad(round)).length);
  say('bad set', () => new Set(new Bad(round)).size);
  say('never', () => Array.from(new Never(round)).length);
  say('never set', () => new Set(new Never(round)).size);
  say('five', () => Array.from(new Five(round)).length);
  say('getter', () => { const g = new Got(round); return Array.from(g).join() + ' ' + new Set(g).size + ' ' + g.asked; });
  say('like', () => Array.from(new Like(round)).join() + ' ' + Array.from(new Like(round), x => x + 1).join());
  say('both', () => Array.from(new Both(round)).join() + ' ' + Array.from(new Sub(round), x => x + 1).join() + ' ' + Array.from(new Over(round)).join());
  say('either', () => { const x = round % 2 ? new Both(round) : new Like(round); return Array.from(x).join(); });
  say('or null', () => Array.from(round % 2 ? new Both(1) : null).length);
  say('or null set', () => new Set(round % 2 ? new Both(1) : null).size);
  say('or text', () => Array.from(round % 2 ? new Both(1) : 'abc', x => x + '!').join());
  say('or array', () => Array.from(round % 2 ? new Both(1) : [ 1, round ], x => x + '!').join());
  say('own', () => { const o = { n: round, [Symbol.iterator]: function* () { yield this.n; } }; return Array.from(o).join() + ' ' + new Set(o).has(round); });
  say('its own iterator', () => { let i = 0; const o = { next: () => ({ value: i, done: i++ > round }), [Symbol.iterator]() { return this; } }; return Array.from(o).join(); });
  say('gone', () => { const o = { n: round, *[Symbol.iterator]() { yield this.n; } }, a = Array.from(o).join(); delete o[Symbol.iterator]; return a + ' ' + Array.from(o).length; });

  const w = [ 'plain', '', 'z\u00e4h', 'a\ud83d\ude00b\ud83d' ][round - 1], bytes = new Uint8Array(round), nums = new Float64Array([ round / 2, -0, NaN ]), bigs = BigInt64Array.of(BigInt(round), -5n);
  for (let i = 0; i < round; i++) bytes[i] = 254 + i;
  say('text', () => Array.from(w, code).join() + ' ' + Array.from(w, (c, i) => i + code(c)).join() + ' ' + new Set(w).size);
  say('text this', () => Array.from(w, function (c) { return this.k + code(c); }, { k: round }).join());
  say('bytes', () => Array.from(bytes, x => x * 2).join() + ' ' + new Set(bytes).has(0));
  say('numbers', () => Array.from(nums, x => 1 / x).join() + ' ' + [ ...new Set(nums) ].map(x => 1 / x).join());
  say('bigints', () => Array.from(bigs, x => x * 2n).join() + ' ' + new Set(bigs).has(-5n));
  say('text groups', () => Object.keys(Object.groupBy(w, c => c.length)).join() + ' ' + [ ...Map.groupBy(bytes, x => x & 1).keys() ].join());
  say('any list', () => Array.from(round % 3 ? w : bytes, x => (typeof x === 'string' ? code(x) : x) + '.').join() + ' ' + new Set(round % 3 ? bytes : undefined).size);
  say('map of text', () => new Map(w).size);
  say('number', () => Array.from(round, x => x).length);
  say('number set', () => new Set(round).size);
}

const want = [
  'tree: 1,0',
  'tree f: 2:0,0:1',
  'tree this: 2,1',
  'tree set: 2 true false',
  'tree weak: true false',
  'tree weak map: 1 0 undefined',
  'parents: 1',
  'range: 1,2 1.5,2.5 1,2',
  'pairs: 1 k0 undefined',
  'group: odd,even 1',
  'group map: 2 1 1',
  'throws: threw Error stop 2 0',
  'closed: 1',
  'throws in steps: threw Error stop 1',
  'ended: 2',
  'no iterator: 0',
  'no iterator set: threw TypeError',
  'late: ',
  'late set: threw TypeError',
  'bad: threw TypeError',
  'bad set: threw TypeError',
  'never: 0',
  'never set: threw TypeError',
  'five: threw TypeError',
  'getter: 1,2 2 2',
  'like: 0 1',
  'both: one,two one1,two1 one,two,three',
  'either: one,two',
  'or null: 2',
  'or null set: 2',
  'or text: one!,two!',
  'or array: one!,two!',
  'own: 1 true',
  'its own iterator: 0,1',
  'gone: 1 0',
  'text: 112,108,97,105,110 112,109,99,108,114 5',
  'text this: 113,109,98,106,111',
  'bytes: 508 false',
  'numbers: 2,-Infinity,NaN 2,Infinity,NaN',
  'bigints: 2,-10 true',
  'text groups: 1 0',
  'any list: 112.,108.,97.,105.,110. 1',
  'map of text: threw TypeError',
  'number: 0',
  'number set: threw TypeError',
  'tree: 2,1,0,1,0',
  'tree f: 4:0,2:1,0:2,2:3,0:4',
  'tree this: 4,3,2,3,2',
  'tree set: 5 true false',
  'tree weak: true false',
  'tree weak map: 2 1 undefined',
  'parents: 2',
  'range: 2,3,4,5 2.5,3.5,4.5,5.5 2,3,4,5',
  'pairs: 2 k0,k1 1',
  'group: even,odd 3,5',
  'group map: 2 1,3 1',
  'throws: threw Error stop 3 0',
  'closed: 1',
  'throws in steps: threw Error stop 2',
  'ended: 2',
  'no iterator: 0',
  'no iterator set: threw TypeError',
  'late: ',
  'late set: threw TypeError',
  'bad: threw TypeError',
  'bad set: threw TypeError',
  'never: 0',
  'never set: threw TypeError',
  'five: threw TypeError',
  'getter: 2,3 2 2',
  'like: 0,3 1,4',
  'both: one,two one1,two1 one,two,three',
  'either: 0,3',
  'or null: threw TypeError',
  'or null set: 0',
  'or text: a!,b!,c!',
  'or array: 1!,2!',
  'own: 2 true',
  'its own iterator: 0,1,2',
  'gone: 2 0',
  'text:   0',
  'text this: ',
  'bytes: 508,510 false',
  'numbers: 1,-Infinity,NaN 1,Infinity,NaN',
  'bigints: 4,-10 true',
  'text groups:  0,1',
  'any list:  2',
  'map of text: 0',
  'number: 0',
  'number set: threw TypeError',
  'tree: 1,0',
  'tree f: 2:0,0:1',
  'tree this: 4,3',
  'tree set: 2 true false',
  'tree weak: true false',
  'tree weak map: 1 0 undefined',
  'parents: 1',
  'range: 3,4,5,6,7,8 3.5,4.5,5.5,6.5,7.5,8.5 3,4,5,6,7,8',
  'pairs: 3 k0,k1,k2 1',
  'group: odd,even 3,5,7',
  'group map: 2 1,3 1',
  'throws: threw Error stop 4 0',
  'closed: 1',
  'throws in steps: threw Error stop 3',
  'ended: 2',
  'no iterator: 0',
  'no iterator set: threw TypeError',
  'late: late0,late1,late2',
  'late set: 3',
  'bad: threw TypeError',
  'bad set: threw TypeError',
  'never: 0',
  'never set: threw TypeError',
  'five: threw TypeError',
  'getter: 3,4 2 2',
  'like: 0,3,6 1,4,7',
  'both: one,two one1,two1 one,two,three',
  'either: one,two',
  'or null: 2',
  'or null set: 2',
  'or text: one!,two!',
  'or array: one!,two!',
  'own: 3 true',
  'its own iterator: 0,1,2,3',
  'gone: 3 0',
  'text: 122,228,104 122,229,106 3',
  'text this: 125,231,107',
  'bytes: 508,510,0 true',
  'numbers: 0.6666666666666666,-Infinity,NaN 0.6666666666666666,Infinity,NaN',
  'bigints: 6,-10 true',
  'text groups: 1 0,1',
  'any list: 254.,255.,0. 0',
  'map of text: threw TypeError',
  'number: 0',
  'number set: threw TypeError',
  'tree: 1,0',
  'tree f: 2:0,0:1',
  'tree this: 5,4',
  'tree set: 2 true false',
  'tree weak: true false',
  'tree weak map: 1 0 undefined',
  'parents: 1',
  'range: 4,5,6,7,8,9,10,11 4.5,5.5,6.5,7.5,8.5,9.5,10.5,11.5 4,5,6,7,8,9,10,11',
  'pairs: 4 k0,k1,k2,k3 1',
  'group: even,odd 5,7,9,11',
  'group map: 2 1,3,5 1',
  'throws: threw Error stop 5 0',
  'closed: 1',
  'throws in steps: threw Error stop 4',
  'ended: 2',
  'no iterator: 0',
  'no iterator set: threw TypeError',
  'late: late0,late1,late2,late3',
  'late set: 4',
  'bad: threw TypeError',
  'bad set: threw TypeError',
  'never: 0',
  'never set: threw TypeError',
  'five: threw TypeError',
  'getter: 4,5 2 2',
  'like: 0,3,6,9 1,4,7,10',
  'both: one,two one1,two1 one,two,three',
  'either: 0,3,6,9',
  'or null: threw TypeError',
  'or null set: 0',
  'or text: a!,b!,c!',
  'or array: 1!,4!',
  'own: 4 true',
  'its own iterator: 0,1,2,3,4',
  'gone: 4 0',
  'text: 97,128512!,98,55357 97,1128512!,100,55360 4',
  'text this: 101,4128512!,102,55361',
  'bytes: 508,510,0,2 true',
  'numbers: 0.5,-Infinity,NaN 0.5,Infinity,NaN',
  'bigints: 8,-10 true',
  'text groups: 1,2 0,1',
  'any list: 97.,128512!.,98.,55357. 4',
  'map of text: threw TypeError',
  'number: 0',
  'number set: threw TypeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
