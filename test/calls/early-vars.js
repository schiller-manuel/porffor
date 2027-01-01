// `var`s read before the statement that sets them, by functions and by the statements between
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
const show = (...a) => say(...a);
show(x); var x = 5; show(x);
const f = () => y;
show(typeof y, f()); var y = 6; show(f());
const g = () => z;
try { g(); } catch (e) { show(e.name); }
let z = 7; show(g());
function first() { return [ late, typeof late, typeof first, only ].map(String).join(); }
show(first()); var late = first(), only = 'only'; show(late, first());
var twice = 1; var twice; show(twice); var twice = twice + 1; show(twice);
{ var inner = 'block'; } show(inner, outer); if (inner) { var outer = inner + '!'; } show(outer);
for (var i = 0; i < 3; i++) { var last = i; } show(i, last);
show(counts()); var counts, n = 3; function counts() { return n === undefined ? 'no n' : n; } show(counts());

const want = [
  'undefined',
  '5',
  'undefined undefined',
  '6',
  'ReferenceError',
  '7',
  'undefined,undefined,function,undefined',
  'undefined,undefined,function,undefined undefined,undefined,function,undefined,string,function,only',
  '1',
  '2',
  'block undefined',
  'block!',
  '3 2',
  'no n',
  '3'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
