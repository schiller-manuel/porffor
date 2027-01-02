// functions of the language called with any number of arguments
const check = (got, want, what) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const n = process.argv.length, run = (f, self, args) => f.apply(self, args);
const via = function (list, name) { return run(list[name], list, [ ...arguments ].slice(2)); };
const items = [ { n: 1, s: 'one' }, { n: 2, s: 'two' }, { n: 3, s: 'three' } ], big = x => x.n > n - 1, names = l => l.map(x => x.s).join();

// what they give is as well known as when they are called with those
const ways = (l, what) => {
  check([ names(via(l, 'filter', big)), names(via(l, 'filter', big, {}, 1)), via(l, 'map', x => x.s + x.n, 0, 0).join() ], [ 'two,three', 'two,three', 'one1,two2,three3' ], what + ' new ones');
  check([ via(l, 'find', big).s, via(l, 'findIndex', big), via(l, 'findLast', big).s, via(l, 'some', big), via(l, 'every', big) ], [ 'two', 1, 'three', true, false ], what + ' looking');
  check([ via(l, 'indexOf', items[1]), via(l, 'indexOf', items[1], 2), via(l, 'includes', items[2]), via(l, 'includes'), via(l, 'at', 1).s, via(l, 'at').s ], [ 1, -1, true, false, 'two', 'one' ], what + ' one of them');
  check([ names(via(l, 'slice')), names(via(l, 'slice', 1)), names(via(l, 'slice', 1, 2)), names(via(l, 'slice', 1, 2, 3)) ], [ 'one,two,three', 'two,three', 'two', 'two' ], what + ' parts');
  check([ via(l, 'reduce', (a, x) => a + x.n, 10), via(l, 'reduce', (a, x) => (a.n ?? a) + x.n), via(l, 'reduceRight', (a, x) => a + x.s, '') ], [ 16, 6, 'threetwoone' ], what + ' sums');
  check([ names(via(l, 'concat')), names(via(l, 'concat', l)), via(l, 'concat', l, [ l ], 5, 6).length ], [ 'one,two,three', 'one,two,three,one,two,three', 9 ], what + ' longer ones');
};
ways(items, 'an array');
let asked = 0;
ways(new Proxy(items, { get(t, k, r) { asked++; return Reflect.get(t, k, r); } }), 'a proxy');
check(asked, 124, 'what the proxy was asked');

const numbers = [ 3, 1, 2 ], changed = [];
for (const [ name, ...args ] of [ [ 'sort' ], [ 'sort', (a, b) => b - a ], [ 'splice', 1 ], [ 'splice', 0, 0, 7, 8, 9 ], [ 'splice', 1, 1, 'text' ], [ 'splice' ], [ 'fill', 0, 3 ], [ 'pop', 1 ], [ 'reverse' ], [ 'shift' ], [ 'copyWithin', 0, 1 ] ]) {
  const r = via(numbers, name, ...args);
  changed.push(`${name} ${r === numbers ? 'itself' : r}: ${numbers}`);
}
check(changed, [ 'sort itself: 1,2,3', 'sort itself: 3,2,1', 'splice 2,1: 3', 'splice : 7,8,9,3', 'splice 8: 7,text,9,3', 'splice : 7,text,9,3', 'fill itself: 7,text,9,0', 'pop 0: 7,text,9', 'reverse itself: 9,text,7', 'shift 9: text,7', 'copyWithin itself: 7,7' ], 'changing it');
check([ [ '7.5' ], [ '7.5', 16 ], [] ].map(l => [ parseInt, parseFloat, String, Boolean, Array.isArray, isNaN ].map(f => String(run(f, null, l))).join()),
  [ '7,7.5,7.5,true,false,false', '7,7.5,7.5,true,false,false', 'NaN,NaN,,false,false,true' ], 'functions without an object');

// some of its own before those of a list
const o = { a: n, b: 'z' }, added = [ 1, 2 ], gone = added.splice(0, 1, n, ...Object.entries(o));
check([ [ 'q' ].concat('1', ...Object.entries(o)), [ 1 ].concat(n, 2, ...Object.keys(o))[3] + 1, gone, added, [ 1, 2 ].toSpliced(0, 1, n, ...Object.keys(o))[1] + 1 ],
  [ [ 'q', '1', 'a', n, 'b', 'z' ], 'a1', [ 1 ], [ n, [ 'a', n ], [ 'b', 'z' ], 2 ], 'a1' ], 'with others before');

// those that call a function, given none
const error = f => { try { return f() ?? 'nothing'; } catch (e) { return e.constructor.name; } };
const list = [ 1, 2, n ], other = JSON.parse('[[1,2,2],{"length":2,"0":2,"1":2}]'), no = [ undefined, null, 1, 'x', {} ];
for (const key of [ 'map', 'filter', 'some', 'every', 'find', 'findLast', 'findIndex', 'findLastIndex', 'flatMap', 'reduce', 'reduceRight', 'forEach' ]) {
  const of = Array.prototype[key], all = [ () => list[key](), () => other[0][key](), () => of.call(other[1]), () => via(list, key), () => via(other[0], key) ];
  for (const f of no) all.push(() => list[key](f), () => other[0][key](f), () => of.call(other[1], f), () => via(list, key, f), () => via(other[0], key, f));
  check([ ...new Set(all.map(error)) ], [ 'TypeError' ], key + ' without a function');
  const want = list[key](x => x) ?? 'nothing';
  check([ error(() => via(list, key, x => x)), error(() => other[0][key](x => x)) ], [ want, want ], key + ' with one');
}
check([ error(() => list.map()), error(() => list.filter(undefined)), error(() => list.reduce()) ], [ 'TypeError', 'TypeError', 'TypeError' ], 'called by name');
let read = 0;
const own = { get length() { read++; return 1; }, 0: 7 };
check([ error(() => Array.prototype.map.call(own)), error(() => Array.prototype.map.call(own, null)), error(() => run(Array.prototype.map, own, [])), read ], [ 'TypeError', 'TypeError', 'TypeError', 3 ], 'the length is read before');
// the function comes only later
const state = { sum: n - 2, list: other[0] }, later = f => { state.list.forEach(f); return state.sum; };
check([ error(() => later()), later(x => { state.sum += x; }), later(x => { state.sum *= x; }) ], [ 'TypeError', 5, 20 ], 'given later');
console.log('fine');
