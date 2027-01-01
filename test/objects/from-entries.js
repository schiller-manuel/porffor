const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Point { constructor(x, y) { this.x = x; this.y = y; } sum() { return this.x + this.y; } }
const show = o => Object.keys(o).map(k => `${k}:${o[k] instanceof Point ? o[k].sum() : o[k]}`).join(' ');
const a = Object.fromEntries([ [ 'one', new Point(1, 2) ], [ 'two', new Point(3, 4) ] ]);
say(show(a), a.one.sum(), a.two.x, a.three);
a.three = new Point(5, 6);
say(show(a), Object.getPrototypeOf(a) === Object.prototype, 'one' in a, a.hasOwnProperty('two'));
say(show(Object.fromEntries(new Map([ [ 'k', 1 ], [ 'l', 2 ] ]))), show(Object.fromEntries(new Map([ [ 1, 'x' ] ]).entries())));
say(show(Object.fromEntries([ 'a', 'b' ].map(v => [ v, v + v ]))), show(Object.fromEntries([])));
say(show(Object.fromEntries(Object.entries({ q: 1, r: 2 }).map(([ k, v ]) => [ k + k, v * 2 ]))));
const mark = Symbol('mark'), withMark = Object.fromEntries([ [ mark, 'm' ], [ 'n', 'o' ] ]);
say(withMark[mark], Object.keys(withMark).join(), Object.getOwnPropertySymbols(withMark).length);
say(show(Object.fromEntries([ [ 'same', 1 ], [ 'same', 2 ], [ 7, 3 ], [ null, 4 ], [ undefined, 5 ], [ 1.5, 6 ], [ { toString: () => 'text' }, 7 ] ])));
say(show(Object.fromEntries([ [ 'short' ], [], [ 'long', 1, 2, 3 ] ])));
const own = Object.fromEntries([ [ '__proto__', new Point(8, 9) ] ]);
say(Object.keys(own).join(), Object.getPrototypeOf(own) === Object.prototype);
function* pairs() { yield [ 'g', 1 ]; yield [ 'h', 2 ]; }
say(show(Object.fromEntries(pairs())));
const fails = (what, f) => { try { say(what, show(f())); } catch (e) { say(what, e.name); } };
fails('text', () => Object.fromEntries([ 'ab' ]));
fails('undefined', () => Object.fromEntries());
fails('null', () => Object.fromEntries(null));
fails('number', () => Object.fromEntries(5));
fails('mixed', () => Object.fromEntries([ [ 'a', 1 ], undefined ]));
fails('object', () => Object.fromEntries([ { 0: 'zero', 1: 'one' } ]));
fails('key', () => Object.fromEntries([ [ { toString() { throw new RangeError('key'); } }, 1 ] ]));
// functions under names made at runtime
const calls = Object.fromEntries([ 'up', 'down' ].map((n, i) => [ n, x => x + (i ? -1 : 1) ]));
say(calls.up(5), calls.down(5), calls[[ 'u', 'p' ].join('')](6));

const want = [
  'one:3 two:7 3 3 undefined',
  'one:3 two:7 three:11 true true true',
  'k:1 l:2 1:x',
  'a:aa b:bb ',
  'qq:2 rr:4',
  'm n 1',
  '7:3 same:2 null:4 undefined:5 1.5:6 text:7',
  'short:undefined undefined:undefined long:1',
  '__proto__ true',
  'g:1 h:2',
  'text TypeError',
  'undefined TypeError',
  'null TypeError',
  'number TypeError',
  'mixed TypeError',
  'object zero:one',
  'key RangeError',
  '6 4 7'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });

// what an object got under names only known at runtime goes where the object goes
const never = () => Math.random() > 2, any = x => JSON.parse(never() ? '1' : 'null') ?? x, name = x => never() ? 'other' : x;
const point = Object.fromEntries([ [ name('at'), { x: 1 } ] ]), call = Object.fromEntries([ [ name('f'), () => 'called' ] ]), literal = (k, v) => ({ [k]: v });
const got = [ any(o => o.at.x)(point), any(o => o.f())(call), any(o => o.at.y)(literal(name('at'), { y: 2 })), any(o => o.f())(literal(name('f'), () => 'too')) ].join();
if (got !== '1,called,2,too') throw new Error('given to others: ' + got);
