// what a text, a number or a boolean has no character for is looked up on its prototype
const said = [], say = x => said.push(x);
const many = process.argv.length > 99 ? 3 : 2, later = x => process.argv.length > 99 ? null : x;
const at = (text, i) => text[i], of = (number, i) => number[i];

const show = () => {
  let out = '';
  for (let i = 0; i < 6; i++) out += at('ab' + many, i) + ' ';
  for (const i of [ -1, 1.5, NaN, Infinity ]) out += at('ab' + many, i) + ' ';
  return out + 'abc'[4] + ' ' + 'abc'['4'] + ' ' + ('ab' + many)['4'] + ' ' + of(many, 4) + ' ' + (many > 1)[4] + ' ' + later('abc')[later('4')];
};
say(show());
String.prototype[4] = 'four';
String.prototype[1] = 'never';
String.prototype[-1] = 'minus';
String.prototype[1.5] = 'half';
say(show());
delete String.prototype[4];
Object.defineProperty(String.prototype, 4, { configurable: true, get() { 'use strict'; return typeof this + this.length; } });
say(show());
Object.defineProperty(String.prototype, 4, { configurable: true, get() { return typeof this + this.length; } });
Reflect.defineProperty(Number.prototype, 4, { configurable: true, get() { 'use strict'; return this + 1; } });
Reflect.set(Boolean.prototype, 4, 'boolean');
say(show());
String.prototype.__defineGetter__(4, function () { return 'got ' + this; });
say(show());
Reflect.deleteProperty(String.prototype, 4);
say(show());

let letters = '';
for (const letter of 'ab' + many) letters += letter + '.';
say(letters + [ ...'ab' + many ].length + Object.keys('ab' + many) + (4 in Object('abc')) + (1.5 in Object('abc')));

const want = [
  'a b 2 undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined',
  'a b 2 undefined four undefined minus half undefined undefined four four four undefined undefined four',
  'a b 2 undefined string3 undefined minus half undefined undefined string3 string3 string3 undefined undefined string3',
  'a b 2 undefined object3 undefined minus half undefined undefined object3 object3 object3 3 boolean object3',
  'a b 2 undefined got ab2 undefined minus half undefined undefined got abc got abc got ab2 3 boolean got abc',
  'a b 2 undefined undefined undefined minus half undefined undefined undefined undefined undefined 3 boolean undefined',
  'a.b.2.30,1,2falsetrue'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
