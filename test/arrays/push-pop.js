// a.push(v) and a.pop() happen in place on plain arrays, everything else goes through the builtins
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const fails = (name, fn, want) => {
  let got = 'nothing';
  try { fn(); } catch (e) { got = e.name; }
  check(name, got, want);
};

// callers with changing types, so that nothing is known about a and v
const push = (a, v) => a.push(v);
const push2 = (a, v, w) => a.push(v, w);
const pop = a => a.pop();
const show = a => {
  let out = a.length + ':';
  for (const k of Object.keys(a)) out += ` ${k}=${String(a[k])}`;
  return out;
};

for (const [ name, v ] of [
  [ 'integer', 7 ], [ 'fraction', 0.1 ], [ 'zero', 0 ], [ 'minus zero', -0 ], [ 'nan', NaN ], [ 'infinity', -Infinity ],
  [ 'undefined', undefined ], [ 'null', null ], [ 'false', false ], [ 'string', 'ab' ], [ 'function', check ], [ 'object', {} ]
]) {
  const a = [ 1 ];
  check(name + ' push', push(a, v), 2);
  check(name + ' stored', a[1], v);
  check(name + ' push of two', push2(a, v, v), 4);
  check(name + ' stored second', a[3], v);
  check(name + ' pop', pop(a), v);
  check(name + ' length', a.length, 3);
}

const grown = [];
for (let i = 0; i < 1000; i++) check('push while growing', push(grown, i), i + 1);
let sum = 0;
while (grown.length > 0) sum += pop(grown);
check('pop all', sum, 499500);
check('pop of nothing', pop(grown), undefined);
check('length of nothing', grown.length, 0);
push(grown, 5);
check('push after', show(grown), '1: 0=5');

// objects have to survive collections
const kept = [];
for (let i = 0; i < 20000; i++) kept.push([ i, 'v' + i ], { i });
sum = 0;
for (let i = 0; i < kept.length; i += 2) sum += kept[i][0] + kept[i][1].length + kept[i + 1].i;
check('objects', sum, 400088890);

// holes and lengths past the capacity
const holes = [ 1, , 3 ];
check('hole', `${pop(holes)} ${pop(holes)} ${holes.length} ${pop(holes)}`, '3 undefined 1 1');
const longer = [];
longer.length = 100;
check('length only', `${push(longer, 5)} ${pop(longer)} ${pop(longer)} ${show(longer)}`, '101 5 undefined 99:');

// arrays with properties
const extra = [ 1, 2 ];
extra.x = 5;
check('own property', `${push(extra, 3)} ${pop(extra)} ${show(extra)}`, '3 3 2: 0=1 1=2 x=5');
const own = [ 1, 2 ];
own.push = v => 'own ' + v;
own.pop = () => 'own';
check('own methods', `${push(own, 3)} ${pop(own)} ${own.length}`, 'own 3 own 2');
for (const f of [ Object.freeze, Object.seal, Object.preventExtensions ]) {
  const a = f([ 1, 2 ]);
  fails(f.name, () => push(a, 3), 'TypeError');
  check(f.name + ' after', show(a), '2: 0=1 1=2');
}
const fixed = Object.defineProperty([ 1, 2 ], 'length', { writable: false });
fails('fixed length', () => push(fixed, 3), 'TypeError');

class Doubles extends Array { push(v) { return super.push(v * 2); } }
const doubles = new Doubles();
check('subclass', `${push(doubles, 3)} ${doubles[0]} ${pop(doubles)} ${doubles.length}`, '1 6 6 0');

// other receivers
const like = { length: 2, push: Array.prototype.push, pop: Array.prototype.pop };
check('array-like', `${push(like, 'q')} ${like[2]} ${pop(like)} ${like.length}`, '3 q q 2');
const other = { push(v) { return this === other && v; }, pop: () => 'popped' };
check('own class', `${push(other, 4)} ${pop(other)}`, '4 popped');
for (const v of [ null, undefined, 5, 'str' ]) {
  fails(`push on ${v}`, () => push(v, 1), 'TypeError');
  fails(`pop on ${v}`, () => pop(v), 'TypeError');
}
let none;
check('optional', `${none?.push(1)} ${[ 1 ]?.push(2)} ${[ 1, 2 ].pop?.()}`, 'undefined 2 2');

// arguments that change the array
const self = [ 1, 2, 3 ];
check('pop inside of push', `${self.push(self.pop(), self.pop())} ${show(self)}`, '3 3: 0=1 1=3 2=2');
check('length inside of push', `${self.push(self.length = 0, self.length)} ${show(self)}`, '2 2: 0=0 1=0');
let replaced = [ 1 ];
const first = replaced;
replaced.push((replaced = [], 5));
check('variable replaced', `${show(first)} ${show(replaced)}`, '2: 0=1 1=5 0:');
const many = [];
check('argument counts', `${many.push()} ${many.push(...[ 1, 2 ])} ${many.push(1, 2, 3, 4, 5, 6, 7, 8)} ${many.push(1, 2, 3, 4, 5, 6, 7, 8, 9)}`, '0 2 10 19');

// a setter for an index sees the values
let seen = 0;
Object.defineProperty(Array.prototype, 3, { set(v) { seen = v; }, get: () => 'inherited', configurable: true });
const inherits = [ 0, 1, 2 ];
check('setter on the prototype', `${push(inherits, 9)} ${seen} ${pop(inherits)} ${inherits.length}`, '4 9 inherited 3');
delete Array.prototype[3];
