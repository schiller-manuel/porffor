// JSON.parse gives a short text again that it gave lately. One that nobody has any more gets collected and something
// else gets its memory: the texts must be what the data says whatever happened in between
const later = x => process.argv.length > 99 ? null : x;
const said = [];
const say = (name, x) => said.push(`${name}: ${x}`);

// all lengths up to 20, every one with another character at each place
const texts = [ '' ];
for (let n = 1; n <= 20; n++) {
  const plain = 'abcdefghijklmnopqrst'.slice(0, n);
  texts.push(plain);
  for (let at = 0; at < n; at++) texts.push(plain.slice(0, at) + '#' + plain.slice(at + 1));
}
texts.push('caf\u00e9', 'caf\u00e8', '\u00ff\u00fe', 'line\n', 'line\t', 'say "yes"', 'back\\slash', '\u20ac 5', '\u20ac 6', 'x\u20ac', '\ud83d\ude00', '\u0000a', 'a\u0000', 'a\u0000\u0000');

const bad = [];
const same = (name, got, want) => {
  if (got !== want || got.length !== want.length || got.charCodeAt(got.length - 1) !== want.charCodeAt(want.length - 1) && got !== '') bad.push(`${name}: ${got} instead of ${want}`);
};

// what the rounds say comes back after two others, when nobody has it any more but those that were kept for a while. in
// between something else of the same size is made
let kept = [], other = [], checked = 0;
for (let round = 0; round < 60; round++) {
  const order = texts.map((_, i) => texts[(i * 17 + round * 5) % texts.length] + 'xyz'[round % 3]);
  const all = JSON.parse(later(JSON.stringify(order.map(t => ({ t, in: [ t, t ] })))));
  for (let i = 0; i < all.length; i++) {
    same('field', all[i].t, order[i]);
    same('element', all[i].in[0], order[i]);
    same('the other one', all[i].in[1], order[i]);
    if ((i + round) % 3 === 0) kept.push(all[i].in, order[i]);
  }
  other = [];
  for (let i = 0; i < 12000; i++) other.push('%'.repeat(1 + i % 16) + i % 10);
  for (let i = 0; i < kept.length; i += 2, checked++) {
    same('kept', kept[i][0], kept[i + 1]);
    same('kept too', kept[i][1], kept[i + 1]);
  }
  if (round % 4 === 3) kept = [];
}
say('checked', checked);
say('bad', bad.length + ' ' + bad.slice(0, 5).join(', '));
say('others', other.length);

// two that are the same text aren't the same variable
const two = JSON.parse(later('["ab","ab","ab"]'));
let first = two[0], second = two[1];
for (let i = 0; i < 40; i++) first += i % 10;
second += 'c';
say('added to', `${first} ${second} ${two[0]} ${two[1]} ${two[2]}`);
two[1] = two[1].toUpperCase();
say('replaced', two.join());

// as keys of everything that has keys
const words = JSON.parse(later(JSON.stringify(Array.from({ length: 3000 }, (_, i) => texts[(i * 7 + (i >> 5)) % texts.length]))));
const few = {}, many = Object.create(null), map = new Map, set = new Set;
for (const w of words) {
  if (w.length < 3) few[w] = (few[w] ?? 0) + 1;
  many[w] = (many[w] ?? 0) + 1;
  map.set(w, (map.get(w) ?? 0) + 1);
  set.add(w);
}
let sum = 0;
for (const w of JSON.parse(later(JSON.stringify(texts)))) {
  sum = (sum * 31 + (many[w] ?? 7)) % 1000003;
  if (many[w] !== map.get(w) || set.has(w) !== w in many || w.length < 3 && few[w] !== many[w]) bad.push(w);
}
say('keys', `${Object.keys(few).length} ${Object.keys(many).length} ${map.size} ${set.size} ${sum} ${bad.length}`);

// with a function for every value, that may ask for the text of it
say('reviver', JSON.parse(later('{"a":"one","b":["one","two","one"],"one":"two"}'), function (k, v) {
  return typeof v === 'string' ? `${k}=${v}` : v;
}).b.join());
const sources = [];
JSON.parse(later('{"a":"one","b":["one","two","one"],"c":1.50}'), (k, v, { source }) => {
  sources.push(`${k} ${source}`);
  return v;
});
say('sources', sources.join());

// what isn't valid doesn't leave anything behind that is
for (const text of [ '["one","two]', '{"one":"two",}', '["one" "two"]', '["on\\e"]' ]) {
  let what = 'no error';
  try { JSON.parse(later(text)); } catch (e) { what = e.name; }
  say(text, what + ' ' + JSON.parse(later('["one","two"]')).join());
}

const want = [
  'checked: 12250',
  'bad: 0 ',
  'others: 12000',
  'added to: ab0123456789012345678901234567890123456789 abc ab ab ab',
  'replaced: ab,AB,ab',
  'keys: 11 245 245 245 803838 0',
  'reviver: 0=one,1=two,2=one',
  'sources: a "one",0 "one",1 "two",2 "one",b undefined,c 1.50, undefined',
  '["one","two]: SyntaxError one,two',
  '{"one":"two",}: SyntaxError one,two',
  '["one" "two"]: SyntaxError one,two',
  '["on\\e"]: SyntaxError one,two'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
