// things nobody knows, sorted by functions of the program
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
const show = l => { let s = l.length + ':'; for (let i = 0; i < l.length; i++) s += i in l ? ' ' + String(l[i]) : ' _'; return s; };
class Own extends Array { sort(f) { said.push('own sort ' + typeof f); return super.sort((a, b) => f(b, a)); } }
class Plain extends Array {}
const things = {
  list: () => [ 5, 1, 4, 1, 3 ], long: () => Array.from({ length: 40 }, (_, i) => i * 7 % 11), gaps: () => { const l = [ 5, undefined, 1 ]; l[5] = 2; return l; },
  floats: () => new Float64Array([ 5.5, 1, 4, -0, 0, 3 ]), bytes: () => new Uint8Array([ 5, 1, 4 ]), big: () => new BigInt64Array([ 5n, -1n, 4n ]),
  own: () => Own.from([ 5, 1, 4 ]), plain: () => Plain.from([ 5, 1, 4 ]), frozen: () => Object.freeze([ 5, 1, 4 ]), record: () => ({ sort: f => [ typeof f, f(1, 2) ] }),
  nothing: () => null, text: () => 'text', number: () => 5, proxy: () => new Proxy([ 5, 1, 4 ], {}), nested: () => [ [ 3 ], [ 1 ], [ 2 ] ]
};
const all = JSON.parse('[]');
for (const name in things) all.push({ name, make: things[name] });
const later = x => process.argv.length > 99 ? all : x;
const order = (l, f) => l.sort(f), copy = (l, f) => l.toSorted(f);
const up = (a, b) => a < b ? -1 : a > b ? 1 : 0;
for (const { name, make } of all) {
  const r = [];
  for (const f of [ order, copy ]) {
    const l = later(make());
    try { const x = f(l, up); r.push(x.constructor?.name, x === l, show(x), show(l)); } catch (e) { r.push(e.constructor.name); }
    try { r.push(show(f(later(make()), (a, b) => up(b, a)))); } catch (e) { r.push(e.constructor.name); }
  }
  say(name, r.join(' | '));
}
let n = 0;
const grows = later([ 3, 1, 2 ]);
grows.sort((a, b) => { if (n++ < 2) grows.push(9); return a - b; });
say('grows', show(grows));

const want = [
  'list Array | true | 5: 1 1 3 4 5 | 5: 1 1 3 4 5 | 5: 5 4 3 1 1 | Array | false | 5: 1 1 3 4 5 | 5: 5 1 4 1 3 | 5: 5 4 3 1 1',
  'long Array | true | 40: 0 0 0 0 1 1 1 2 2 2 2 3 3 3 3 4 4 4 5 5 5 6 6 6 6 7 7 7 7 8 8 8 9 9 9 9 10 10 10 10 | 40: 0 0 0 0 1 1 1 2 2 2 2 3 3 3 3 4 4 4 5 5 5 6 6 6 6 7 7 7 7 8 8 8 9 9 9 9 10 10 10 10 | 40: 10 10 10 10 9 9 9 9 8 8 8 7 7 7 7 6 6 6 6 5 5 5 4 4 4 3 3 3 3 2 2 2 2 1 1 1 0 0 0 0 | Array | false | 40: 0 0 0 0 1 1 1 2 2 2 2 3 3 3 3 4 4 4 5 5 5 6 6 6 6 7 7 7 7 8 8 8 9 9 9 9 10 10 10 10 | 40: 0 7 3 10 6 2 9 5 1 8 4 0 7 3 10 6 2 9 5 1 8 4 0 7 3 10 6 2 9 5 1 8 4 0 7 3 10 6 2 9 | 40: 10 10 10 10 9 9 9 9 8 8 8 7 7 7 7 6 6 6 6 5 5 5 4 4 4 3 3 3 3 2 2 2 2 1 1 1 0 0 0 0',
  'gaps Array | true | 6: 1 2 5 undefined _ _ | 6: 1 2 5 undefined _ _ | 6: 5 2 1 undefined _ _ | Array | false | 6: 1 2 5 undefined undefined undefined | 6: 5 undefined 1 _ _ 2 | 6: 5 2 1 undefined undefined undefined',
  'floats Float64Array | true | 6: 0 0 1 3 4 5.5 | 6: 0 0 1 3 4 5.5 | 6: 5.5 4 3 1 0 0 | Float64Array | false | 6: 0 0 1 3 4 5.5 | 6: 5.5 1 4 0 0 3 | 6: 5.5 4 3 1 0 0',
  'bytes Uint8Array | true | 3: 1 4 5 | 3: 1 4 5 | 3: 5 4 1 | Uint8Array | false | 3: 1 4 5 | 3: 5 1 4 | 3: 5 4 1',
  'big BigInt64Array | true | 3: -1 4 5 | 3: -1 4 5 | 3: 5 4 -1 | BigInt64Array | false | 3: -1 4 5 | 3: 5 -1 4 | 3: 5 4 -1',
  'own sort function',
  'own sort function',
  'own Own | true | 3: 5 4 1 | 3: 5 4 1 | 3: 1 4 5 | Array | false | 3: 1 4 5 | 3: 5 1 4 | 3: 5 4 1',
  'plain Plain | true | 3: 1 4 5 | 3: 1 4 5 | 3: 5 4 1 | Array | false | 3: 1 4 5 | 3: 5 1 4 | 3: 5 4 1',
  'frozen TypeError | TypeError | Array | false | 3: 1 4 5 | 3: 5 1 4 | 3: 5 4 1',
  'record Array | false | 2: function -1 | undefined: | 2: function 1 | TypeError | TypeError',
  'nothing TypeError | TypeError | TypeError | TypeError',
  'text TypeError | TypeError | TypeError | TypeError',
  'number TypeError | TypeError | TypeError | TypeError',
  'proxy Array | true | 3: 1 4 5 | 3: 1 4 5 | 3: 5 4 1 | Array | false | 3: 1 4 5 | 3: 5 1 4 | 3: 5 4 1',
  'nested Array | true | 3: 1 2 3 | 3: 1 2 3 | 3: 3 2 1 | Array | false | 3: 1 2 3 | 3: 3 1 2 | 3: 3 2 1',
  'grows 5: 1 2 3 9 9'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
