// a call that makes a list of its own or calls a function of the program, which gives another sort of list
const said = [];
const say = (...x) => { said.push(x.map(String).join(' ')); };
const show = r => Array.isArray(r) ? '[' + r.map(x => typeof x + ' ' + String(x)).join() + '] ' + r.length : typeof r + ' ' + String(r);
const later = x => process.argv.length > 99 ? null : x;
class Texts { constructor(n) { this.n = n; } slice() { return [ 'text ' + this.n, 'b' ]; } }
class Halves { constructor(n) { this.n = n; } slice(at) { return [ this.n + .5, at / 4, 3.25 ]; } }
class Flags { constructor(n) { this.n = n; } slice() { return [ this.n > 1, false, true ]; } }
class Lists { constructor(n) { this.n = n; } slice() { return [ [ this.n ], [] ]; } }
{
  const list = [ new Texts(later(1)), [ later(1), 2, 3 ], new Texts(later(2)) ];
  for (const x of list) say('slice', show(x.slice(1)));
}
{
  const list = [ [ later('a'), 'b', 'c' ], new Halves(later(1)) ];
  for (const x of list) say('slice', show(x.slice(1)));
}
{
  const list = [ new Flags(later(1)), [ later(1.5), 2.5, 3.5 ], new Lists(later(4)) ];
  for (const x of list) say('slice', show(x.slice(1)));
  const more = [];
  for (const x of list) more.push(...x.slice(0));
  say(show(more));
}
{
  // lists without the language's methods
  const none = Object.setPrototypeOf([ 4, 5 ], { slice(n) { return [ this.length, n ]; } });
  const list = [ none, [ later(1) ], [ 2, 3 ] ];
  for (const x of list) say('slice', show(x.slice(0)), x.slice(0).length, x.slice(0)[0]);
  for (const x of list) say('last', show(x.slice(-1)));
}
{
  const makes = [ n => [ 'made ' + n, 'b' ], Array, n => [ n + .5 ], Array ];
  for (const f of makes) { const r = f(later(2)); r[1] = 'x'; say('call', show(r)); }
  for (const f of makes) say('two', show(f(later(2), 3)));
  for (const f of makes) say('text', show(f(later('a'))));
}
{
  class Made { constructor(n) { this.n = n; this.length = 1; } }
  const makes = [ Made, Array, Made ];
  for (const F of makes) { const r = new F(later(2)); r[0] = 5; say('new', Array.isArray(r), r.length, r[0], r.n); }
}

const want = [
  'slice [string text 1,string b] 2',
  'slice [number 2,number 3] 2',
  'slice [string text 2,string b] 2',
  'slice [string b,string c] 2',
  'slice [number 1.5,number 0.25,number 3.25] 3',
  'slice [boolean false,boolean false,boolean true] 3',
  'slice [number 2.5,number 3.5] 2',
  'slice [object 4,object ] 2',
  '[boolean false,boolean false,boolean true,number 1.5,number 2.5,number 3.5,object 4,object ] 8',
  'slice [number 2,number 0] 2 2 2',
  'slice [number 1] 1 1 1',
  'slice [number 2,number 3] 2 2 2',
  'last [number 2,number -1] 2',
  'last [number 1] 1',
  'last [number 3] 1',
  'call [string made 2,string x] 2',
  'call [,string x] 2',
  'call [number 2.5,string x] 2',
  'call [,string x] 2',
  'two [string made 2,string b] 2',
  'two [number 2,number 3] 2',
  'two [number 2.5] 1',
  'two [number 2,number 3] 2',
  'text [string made a,string b] 2',
  'text [string a] 1',
  'text [string a0.5] 1',
  'text [string a] 1',
  'new false 1 5 2',
  'new true 2 5 undefined',
  'new false 1 5 2'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
