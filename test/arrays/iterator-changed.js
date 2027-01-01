// a program that gives arrays another iterator: everything that goes over arrays has to call it
const show = v => Object.prototype.toString.call(v) === '[object Array]' ? '[' + v.map(show).join(' ') + ']' : typeof v === 'string' ? `'${v}'` : String(v);
const check = (name, got, want) => {
  if (show(got) !== want) throw new Error(`${name}: got ${show(got)}, want ${want}`);
};
const two = function* () { yield 40; yield 41; };
const list = [ 1, 2 ];
const all = () => {
  const loop = [], [ first, ...rest ] = list, pushed = [];
  let a = 1, b = 2;
  for (const x of list) loop.push(x);
  [ a, b ] = [ b, a ];
  pushed.push(...list);
  return [
    loop, first, rest, pushed, Array.from(list), Array.from(list, x => x + 1), [ ...list ], [ 0, ...list, 5 ], [ ...list, ...list ],
    ((...args) => args)(...list), ((a, b) => b)(0, ...list), a, b
  ];
};

const before = '[[1 2] 1 [2] [1 2] [1 2] [2 3] [1 2] [0 1 2 5] [1 2 1 2] [1 2] 1 2 1]';
check('before', all(), before);
const values = Array.prototype[Symbol.iterator];
Array.prototype[Symbol.iterator] = two;
const during = all();
Array.prototype[Symbol.iterator] = values;
check('during', during, '[[40 41] 40 [41] [40 41] [40 41] [41 42] [40 41] [0 40 41 5] [40 41 40 41] [40 41] 40 40 41]');
check('after', all(), before);
console.log('ok');
