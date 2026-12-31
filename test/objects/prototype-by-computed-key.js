// the prototype replaced under a key that is only known at runtime
const said = [];
const say = (...x) => { said.push(x.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
const tried = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const key = later('__pro') + 'to__';
const parsed = JSON.parse(later('[4,5]')), o = { a: later(1) }, record = JSON.parse(later('{"a":1}'));
for (const x of [ parsed, o, record ]) x[key] = null;
for (const x of [ parsed, [ later(1), 2 ], later('a') ]) say('list', tried(() => x.join('-')), tried(() => x.slice(0).length), tried(() => x.at(0)));
for (const x of [ o, record, { a: later(3) } ]) say('object', tried(() => x.a), tried(() => x.toString()), tried(() => x.hasOwnProperty('a')));

const want = [
  'list TypeError TypeError TypeError',
  'list 1-2 2 1',
  'list TypeError 1 a',
  'object 1 TypeError TypeError',
  'object 1 TypeError TypeError',
  'object 3 [object Object] true'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
