// variables that only functions inside set: the outer one sees it after they ran
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const n = process.argv.length, texts = [ 'x', 'y', 'z' ].slice(0, n);
function parse(tags) {
  var open;
  function compile(t) { open = t[0]; }
  compile(tags);
  return open;
}
say(parse(texts), parse([ n ]), parse([]));
function each(list) {
  var last, count;
  list.forEach((x, i) => { last = x; });
  list.forEach((x, i) => { if (i === 1) count = i; });
  return `${last} ${count}`;
}
say(each(texts), each([]));
function twice(f) {
  var made;
  const make = () => made = f();
  const before = made;
  make();
  const first = made;
  make();
  return [ before === undefined, first, made ].join();
}
let calls = 0;
say(twice(() => ++calls));
function check(tags) {
  var isArray = Array.isArray, start;
  function read(t) {
    if (!isArray(t) || t.length !== 2) throw new Error('bad tags ' + t);
    start = t[0] + '|' + t[1];
  }
  read(tags);
  return start.length + start;
}
say(check([ '{{', '}}' ]));
try { check([ 1 ]); } catch (e) { say(e.message); }
function late(x) {
  var seen;
  const see = () => { seen = x; }, get = () => seen;
  const a = get();
  see();
  return [ a, get(), seen ].map(String).join();
}
say(late('late'), late(n > 0));
function loop(k) {
  var sum;
  const add = i => { sum = (sum || 0) + i; };
  for (let i = 0; i < k; i++) add(i);
  return sum;
}
say(loop(n + 3), loop(0));

const want = [
  'x 2 undefined',
  'y 1 undefined undefined',
  'true,1,2',
  '5{{|}}',
  'bad tags 1',
  'undefined,late,late undefined,true,true',
  '10 undefined'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
