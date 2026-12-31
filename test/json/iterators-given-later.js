// records and lists that get an iterator later
const said = [];
const say = (...x) => { said.push(x.map(String).join(' ')); };
const tried = f => { try { const r = f(); return Array.isArray(r) ? '[' + r.map(x => JSON.stringify(x)).join() + ']' : typeof r + ' ' + String(r); } catch (e) { return e.constructor.name; } };
const loop = v => { const r = []; for (const x of v) r.push(x); return r; };
const spread = v => [ ...v ];
const pattern = v => { const [ a, b ] = v; return [ a, b ]; };
const make = n => JSON.parse(n > 1 ? '{"a": 1, "b": 2}' : '[7, 8, 9]');
const ways = { loop, spread, pattern };
const all = v => { for (const name in ways) say(name, tried(() => ways[name](v))); };

const plain = make(2), list = make(1);
all(plain); all(list);
plain[Symbol.iterator] = function* () { yield* Object.keys(this); };
all(plain); all(make(2));
list[Symbol.iterator] = function* () { yield 'own'; yield this.length; };
all(list); all(make(1));
delete list[Symbol.iterator];
delete plain[Symbol.iterator];
all(plain); all(list);
{
  const symbols = [ Symbol.toStringTag, Symbol.iterator ], to = make(2);
  for (const s of symbols) to[s] = s === Symbol.iterator ? () => [ 5, 6 ].values() : 'named';
  all(to);
  say(Object.prototype.toString.call(to));
}
{
  const to = make(2);
  Object.setPrototypeOf(to, { *[Symbol.iterator]() { yield this.a; } });
  all(to);
  const none = make(1);
  Object.setPrototypeOf(none, null);
  say(Array.isArray(none), none.length, none[1]);
  all(none);
}
{
  const to = make(2);
  Object.defineProperty(to, Symbol.iterator, { get() { said.push('asked'); return () => [ 'got' ][Symbol.iterator](); } });
  all(to);
  to.a = 5;
  all(Object.assign({}, to));
}

const want = [
  'loop TypeError',
  'spread TypeError',
  'pattern TypeError',
  'loop [7,8,9]',
  'spread [7,8,9]',
  'pattern [7,8]',
  'loop ["a","b"]',
  'spread ["a","b"]',
  'pattern ["a","b"]',
  'loop TypeError',
  'spread TypeError',
  'pattern TypeError',
  'loop ["own",3]',
  'spread ["own",3]',
  'pattern ["own",3]',
  'loop [7,8,9]',
  'spread [7,8,9]',
  'pattern [7,8]',
  'loop TypeError',
  'spread TypeError',
  'pattern TypeError',
  'loop [7,8,9]',
  'spread [7,8,9]',
  'pattern [7,8]',
  'loop [5,6]',
  'spread [5,6]',
  'pattern [5,6]',
  '[object named]',
  'loop [1]',
  'spread [1]',
  'pattern [1,]',
  'true 3 8',
  'loop TypeError',
  'spread TypeError',
  'pattern TypeError',
  'asked',
  'loop ["got"]',
  'asked',
  'spread ["got"]',
  'asked',
  'pattern ["got",]',
  'loop TypeError',
  'spread TypeError',
  'pattern TypeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
