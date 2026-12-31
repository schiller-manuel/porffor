// Object.assign on lists, errors, regular expressions and functions
const said = [], say = (...x) => said.push(x.map(String).join(' '));
const many = process.argv.length > 99 ? 4 : 3, later = x => process.argv.length > 99 ? null : x;

// methods of its own in place of those all lists have
const count = n => { const l = []; for (let i = 0; i < n; i++) l.push(i * 2); return l; };
const own = count(many);
Object.assign(own, { every: f => 'own ' + f(1), map(f) { return this.length + f(5); } });
say(own.every(x => x > 5), own.map(x => x + 1), own.some(x => x > 3), own.join());
const plain = count(many);
say(plain.every(x => x < 5), plain.map(x => x + 1));

// elements and the length
const filled = count(many);
Object.assign(filled, { 1: 'one', 5: 'five' });
say(filled.length, filled[1], filled[4], filled[5], filled.join());
const cut = count(many);
Object.assign(cut, { length: 2 });
say(cut.length, cut[2], cut.join());
const mixed = Object.assign(count(many), [ 'a' ], 'xy', { own: true });
say(mixed.length, mixed[0], mixed[1], mixed[2], mixed.own, Object.keys(mixed).join());

// what tags of templates give
const tag = (strings, ...values) => Object.assign([ ...strings ], { raw: strings.raw, values });
const text = tag`a${many}\n${'b'}`;
say(text.length, text.raw.join('|'), text.values.join(), text[0]);

// names only known when it runs
const named = (name, v) => ({ [name]: v });
const by = count(many);
Object.assign(by, named(later('filter'), () => 'filtered'), named(later('0'), 'first'));
say(by.filter(x => x), by[0], by[1], by.length);
const symbol = Symbol(), marked = Object.assign(count(many), { [symbol]: many, get given() { return many + 1; } });
say(marked[symbol], marked.given, marked.length);

class Failed extends Error { constructor(text, more) { super(text); Object.assign(this, more); } }
const failed = new Failed('first', { code: many, message: 'second' }), error = new Error('text');
Object.assign(error, { code: 'E' + many, name: 'Other' });
say(failed.code, failed.message, failed instanceof Failed, error.code, error.message, error.name, error);

const letter = Object.assign(/b/g, { lastIndex: many - 1, title: 'letter' });
say(letter.exec('abcb').index, letter.title, letter.source, letter.lastIndex);

const twice = Object.assign(x => x * 2, { title: 'twice', half: x => x / 2 });
say(twice(many), twice.title, twice.half(many));

class Items extends Array { set kept(v) { this.push(v); } get kept() { return this[this.length - 1]; } }
const items = Object.assign(new Items(), { kept: many });
say(items.length, items[0], items.kept, Object.keys(items).join());

const want = [
  'own false 9 true 0,2,4',
  'true 1,3,5',
  '6 one undefined five 0,one,4,,,five',
  '2 undefined 0,2',
  '3 x y 4 true 0,1,2,own',
  '3 a|\\n| 3,b a',
  'filtered first 2 3',
  '3 4 3',
  '3 second true E3 text Other Other: text',
  '3 letter b 4',
  '6 twice 1.5',
  '1 3 3 0'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
