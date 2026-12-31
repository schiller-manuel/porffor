// Array.from, Array.of and what promises have make something of what they are called on, also when nobody knows what that is
const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const known = JSON.parse('{"number":5}');
known.List = class List extends Array {};
known.Plain = function Plain(n) { this.given = n; };
known.Bytes = class Bytes extends Uint8Array {};
known.Later = class Later extends Promise {};
known.arrow = () => 1;
const show = f => {
  try {
    const r = f();
    return `${Array.isArray(r)} ${r.constructor === Array ? 'Array' : Object.keys(known).find(k => r.constructor === known[k])} ${r.length} ${r.given} ${r[0]} ${r[1]}`;
  } catch (e) {
    return e.name;
  }
};
const from = (C, x) => Array.from.call(C, x), mapped = (C, x) => Array.from.call(C, x, v => v * 2), of = (C, x) => Array.of.call(C, ...x), one = (C, x) => Array.of.call(C, x[0], x[1]);
for (const [ name, want, first ] of [
  [ 'List', 'true List 2 undefined 3 4' ], [ 'Plain', 'false Plain 2 undefined 3 4', 'false Plain 2 2 3 4' ], [ 'Bytes', 'TypeError' ], [ 'arrow', 'true Array 2 undefined 3 4' ],
  [ 'number', 'true Array 2 undefined 3 4' ], [ 'missing', 'true Array 2 undefined 3 4' ]
]) {
  const C = known[name];
  check(`from ${name}`, show(() => from(C, [ 3, 4 ])), want);
  check(`from ${name} with a function`, show(() => mapped(C, [ 1.5, 2 ])), want);
  check(`of ${name} with a list`, show(() => of(C, [ 3, 4 ])), first ?? want);
  check(`of ${name}`, show(() => one(C, [ 3, 4 ])), first ?? want);
}

// one known constructor or none
class Own extends Array {}
const some = n => Array.from.call(n > process.argv.length - 1 ? Own : undefined, [ n ]), few = n => Array.of.call(n > process.argv.length - 1 ? Own : null, n);
check('from a class', some(9999) instanceof Own, true);
check('from none', some(0) instanceof Own, false);
check('of a class', few(9999) instanceof Own, true);
check('of none', few(0) instanceof Own, false);

const kept = C => Promise.resolve.call(C, 1);
check('promise', kept(known.Later) instanceof known.Later, true);
for (const name of [ 'number', 'missing', 'arrow' ]) check(`promise of ${name}`, show(() => kept(known[name])), 'TypeError');
check('promise of an object', show(() => Promise.resolve.call(Math, 1)), 'TypeError');
