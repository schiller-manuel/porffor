// [ a, b ] = [ b, a ] and const [ a, b ] = [ x, y ] without an array for the values
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const fails = (name, fn, want) => {
  let got = 'nothing';
  try { fn(); } catch (e) { got = e.name; }
  check(name, got, want);
};

const steps = n => { let a = 1, b = 2; for (let i = 0; i < n; i++) [ a, b ] = [ b, a + 1 ]; return `${a} ${b}`; };
check('variables', `${steps(0)}, ${steps(1)}, ${steps(7)}`, '1 2, 2 2, 5 5');

const gcd = (a, b) => { while (b) [ a, b ] = [ b, a % b ]; return a; };
check('parameters', `${gcd(12, 18)} ${gcd(17, 5)} ${gcd(0, 4)}`, '6 1 4');

const fib = n => { let a = 0, b = 1; for (; n-- > 0; [ a, b ] = [ b, a + b ]); return a; };
check('loop update', `${fib(0)} ${fib(10)} ${fib(90)}`, '0 55 2880067194370816000');

const pairs = n => { let out = ''; for (let [ i, j ] = [ 0, n ]; i < j; [ i, j ] = [ i + 1, j - 1 ], out += ';') out += `${i} ${j}`; return out; };
check('loop init and update', pairs(5), '0 5;1 4;2 3;');

const rotate = () => { let a = 1, b = 'b', c = null; [ a, b, c ] = [ c, a, b ]; return `${a} ${b} ${c}`; };
check('three', rotate(), 'null 1 b');

const reverse = a => { for (let i = 0, j = a.length - 1; i < j; i++, j--) [ a[i], a[j] ] = [ a[j], a[i] ]; return a.join(); };
check('numbers', reverse([ 1, 2.5, 3, 4 ]), '4,3,2.5,1');
check('strings', reverse([ 'a', 'b', 'c' ]), 'c,b,a');
check('mixed', reverse([ 1, 'x', null, 7, {} ]), '[object Object],7,,x,1');
check('hole', reverse([ 1, , 3, 4 ]), '4,3,,1');
check('float64', reverse(new Float64Array([ 1.5, 2, -3 ])), '-3,2,1.5');
check('uint8', reverse(new Uint8Array([ 1, 2, 3 ])), '3,2,1');

const swap = (a, i, j) => { [ a[i], a[j] ] = [ a[j], a[i] ]; return `${a.length}:${a.join()}`; };
check('past the end', swap([ 1, 2, 3 ], 0, 5), '6:,2,3,,,1');
check('past the end, typed', swap(new Uint8Array([ 1, 2, 3 ]), 0, 7), '3:0,2,3');
check('not an index', swap([ 1, 2, 3 ], -1, 1), '3:1,,3');
check('same', swap([ 1, 2, 3 ], 1, 1), '3:1,2,3');

// values from left to right, then target by target
let order = '';
const o = {};
const log = (name, value) => { order += name + ' '; return value; };
[ log('o1', o)[log('k1', 'x')], log('o2', o)[log('k2', 'y')] ] = [ log('v1', 1), log('v2', 2) ];
check('order', order, 'v1 v2 o1 k1 o2 k2 ');
check('order, result', `${o.x} ${o.y}`, '1 2');

const accessors = { get a() { return log('get a', 1); }, set a(v) { log('set a', v); }, get b() { return log('get b', 2); }, set b(v) { log('set b', v); } };
order = '';
[ accessors.a, accessors.b ] = [ accessors.b, accessors.a ];
check('accessors', order, 'get b get a set a set b ');

// earlier targets change later ones, but not the values
const early = () => {
  let i = 0;
  const a = [ 10, 20, 30 ];
  [ i, a[i] ] = [ i + 2, i ];
  return `${i} ${a.join()}`;
};
check('index before', early(), '2 10,20,0');
const late = () => {
  let i = 0;
  const a = [ 10, 20, 30 ];
  [ a[i], i ] = [ i + 2, 1 ];
  return `${i} ${a.join()}`;
};
check('index after', late(), '1 2,20,30');
const twice = () => { let a = 1; [ a, a ] = [ a + 1, a + 2 ]; return a; };
check('same target', twice(), 3);

const list = () => { let a = 1, b = 2; [ a, b ] = [ b, a ], [ a, b ] = [ b * 10, a ], a++; return `${a} ${b}`; };
check('sequence', list(), '11 2');

const used = () => { let a, b; const r = [ a, b ] = [ 1, 2 ]; return `${a} ${b} ${r.length}`; };
check('value used', used(), '1 2 2');

// other numbers of values than targets, and patterns in patterns
let made = '';
const make = x => { made += x + ' '; return x; };
const counts = (a, b) => {
  let x, y, z, last, first;
  [ x, y, z ] = [ a, b ];
  [ first ] = [ make(b), make(a), make('c') ];
  [ , , last ] = [ a, b, z ];
  [] = [ make('d') ];
  return `${x} ${y} ${z} ${first} ${last}`;
};
check('counts', counts(1, 'b'), '1 b undefined b undefined');
check('counts, all made', made, 'b 1 c d ');
made = '';
const defaults = (a, b) => { const [ x = make('dx'), y = make('dy'), z = make('dz') ] = [ a, b ]; return `${x} ${y} ${z}`; };
check('defaults', `${defaults(1, undefined)}, ${defaults(undefined, null)}`, '1 dy dz, dx null dz');
check('defaults, made', made, 'dy dz dx dz ');
const nested = (a, b, c) => { let x, y, z; [ [ x, y ], z ] = [ [ a, b ], c ]; [ z, [ y, x ] ] = [ x, [ z, y ] ]; return `${x} ${y} ${z}`; };
check('nested', `${nested(1, 2, 3)}, ${nested('p', null, 'r')}`, '2 3 1, null r p');
const objects = (a, b) => { const [ { x, y }, { z = 9 } ] = [ { x: a, y: b }, {} ]; return `${x} ${y} ${z}`; };
check('objects', objects(1, 'b'), '1 b 9');
const holes = a => { const [ x = 'h', y, z = 'g' ] = [ , a, , ]; return `${x} ${y} ${z}`; };
check('holes', holes(5), 'h 5 g');
const spread = l => { const [ x, y, z ] = [ 0, ...l ]; return `${x} ${y} ${z}`; };
check('spread', `${spread([ 7 ])}, ${spread([ 7, 8, 9 ])}`, '0 7 undefined, 0 7 8');
const zeros = (a, b) => { [ a, b ] = [ b, a ]; return `${1 / a} ${1 / b}`; };
check('zeros', `${zeros(-0, 0)}, ${zeros(0, -0)}`, 'Infinity -Infinity, -Infinity Infinity');

const branches = c => { let a = 1, b = 2; if (c) [ a, b ] = [ b, a ]; else [ a, b ] = [ 3, a ]; return `${a} ${b}`; };
check('branches', `${branches(true)}, ${branches(false)}`, '2 1, 3 1');

const declared = x => { const [ a, b ] = [ x, 'z' ]; let [ c, d ] = [ b, a ]; var [ a2, c2 ] = [ a, c ]; var [ c2, a2 ] = [ a2, c2 ]; return `${a} ${b} ${c} ${d} ${a2} ${c2}`; };
check('declarations', declared(1), '1 z z 1 z 1');

fails('const target', () => { const a = 1; let b; [ b, a ] = [ 5, 6 ]; }, 'TypeError');
fails('before its declaration', () => { let [ a, b ] = [ 1, a ]; }, 'ReferenceError');
fails('unknown value', () => { let a, b; [ a, b ] = [ 1, missing ]; }, 'ReferenceError');
const half = {};
fails('null target', () => { let none = null; [ half.a, none.b ] = [ 7, 8 ]; }, 'TypeError');
check('null target, first', half.a, 7);

const closures = n => {
  const out = [];
  for (let i = 0; i < n; i++) { let [ a, b ] = [ i, i * 2 ]; out.push(() => `${a} ${b}`); [ a, b ] = [ b, a + 1 ]; }
  return out.map(f => f()).join();
};
check('closures', closures(3), '0 1,2 2,4 3');

class Pair {
  #a = 1;
  #b = 2;
  swap() { [ this.#a, this.#b ] = [ this.#b, this.#a ]; return `${this.#a} ${this.#b}`; }
}
check('private', new Pair().swap(), '2 1');

function* waits() { let a, b; [ a, b ] = [ yield 1, yield 2 ]; return `${a} ${b}`; }
const it = waits();
it.next();
it.next('x');
check('yield', it.next('y').value, 'x y');

const named = () => { let f, g; [ f, g ] = [ () => 1, function () {} ]; return `${f.name}|${g.name}`; };
check('function names', named(), '|');

let p = 1, q = 'q';
[ p, q ] = [ q, p ];
check('top level', `${p} ${q}`, 'q 1');
