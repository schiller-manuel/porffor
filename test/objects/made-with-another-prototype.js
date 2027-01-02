// lists and maps made with the prototype of something else
const said = [];
const say = (...x) => { said.push(x.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
const tried = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const list = Reflect.construct(Array, [ later(4), 5 ], later(Set));
for (const x of [ list, [ later(1), 2 ], later('a') ]) say('list', tried(() => x.join('-')), tried(() => x.slice(0).length), tried(() => x.at(0)), tried(() => typeof x.has));
const map = Reflect.construct(Map, [], later(Array));
for (const x of [ map, new Map([ [ 1, later(3) ] ]) ]) say('map', tried(() => x.get(1)), tried(() => x.has(1)), tried(() => x.join('-')));

const want = [
  'list TypeError TypeError TypeError function',
  'list 1-2 2 1 undefined',
  'list TypeError 1 a undefined',
  'map TypeError TypeError ',
  'map 3 true TypeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
