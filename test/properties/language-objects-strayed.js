
// what nobody knows can give the language's own objects another prototype
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;

const lists = [ { a: 1 }, { a: 2 } ];
const above = any({
  get last() { return this[this.length - 1]; },
  set last(v) { this[0].was = v; },
  first() { return this[0]; },
  plain: 'above'
});
any(Object.setPrototypeOf)(Array.prototype, above);

// at the top level, where some of it could be known before anything runs
const { last } = lists;
check('getter, taken apart', last.a, 2);
check('getter', [ { b: 1 }, { b: 2 } ].last.b, 2);
check('method', [ { c: 1 }, { c: 2 } ].first().c, 1);
check('value', [ 3 ].plain, 'above');
check('in', 'plain' in [ 4 ], true);
lists.last = 'top';
check('setter', lists[0].was, 'top');

const read = (o, k) => o[k], write = (o, k, v) => { o[k] = v; return o; };
for (let i = 1; i < 3; i++) {
  check('getter in a loop', [ { d: 0 }, { d: i } ].last.d, i);
  const l = [ { e: i, was: 0 }, { e: 0, was: 0 } ];
  l.last = 'set ' + i;
  check('setter in a loop', l[0].was + l[0].e + l.length, `set ${i}${i}2`);
  check('getter by any name', read([ { f: 0 }, { f: i } ], any('last')).f, i);
  const m = write([ { g: i, was: 0 }, { g: 0, was: 0 } ], any('last'), 'any ' + i);
  check('setter by any name', m[0].was + m[0].g + Object.keys(m), `any ${i}${i}0,1`);
  check('own by any name', read([ i ], any('length')) + read([ i ], any(0)), 1 + i);
}

// functions, collections and errors
const lazy = any({ get about() { return this.own.x; }, set about(v) { this.own.x = v; } });
any(Object).setPrototypeOf(Function.prototype, lazy);
any({ move: Reflect.setPrototypeOf }).move(Map.prototype, any({ get about() { return this.get('k').x; } }));
any(x => { x.__proto__ = any({ get about() { return this.message + this.own.x; } }); })(Error.prototype);
for (let i = 1; i < 3; i++) {
  const f = () => i;
  f.own = { x: i };
  check('getter of a function', f.about, i);
  f.about = i + 1;
  check('setter of a function', f.own.x, i + 1);
  check('getter of a map', new Map([ [ 'k', { x: i } ] ]).about, i);
  const e = new Error('no ');
  e.own = { x: i };
  check('getter of an error', e.about, 'no ' + i);
}

// objects of the program can be given one as well, by its name only
class Made { constructor(x) { this.own = { x }; } }
Made.prototype.__proto__ = lazy;
const made = new Made(5);
const { about } = made;
check('getter of an object', about, 5);
made.about = 6;
check('setter of an object', made.own.x, 6);
console.log('fine');
