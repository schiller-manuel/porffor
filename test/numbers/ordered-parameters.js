// functions that put in order what they are given: numbers most of the time, but anything can come
const later = process.argv.length > 100;
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}:\n${actual}, not\n${expected}`); };
const said = [];
const thing = (n, name) => ({ valueOf() { said.push(name); return n; } });
const unknown = list => new Proxy(list, {});
const numbers = unknown([ 3, 1, 2.5, -0, 0, NaN, Infinity, -Infinity, 1.009765625, 1.0078125, 1.140625, 1.130859375, 2 ** 53, 5e-324 ]);
const others = unknown([ '10', '9', 'b', '', null, undefined, true, false, 5n, 2n ** 70n, thing(4, 'four'), thing('x', 'text'), thing(1n, 'one'), [ 7 ], [], {}, new Date(6) ]);

const order = (a, b) => {
  if (a < b) return '<';
  if (a > b) return '>';
  return a <= b && a >= b ? '=' : '?';
};
const between = (x, low, high) => {
  if (!(x >= low)) return 'low';
  if (x > high) return 'high';
  return x;
};
let largest = -Infinity;
const keep = x => { if (x > largest) largest = x; return largest; };
const all = (a, b) => {
  const rows = [];
  for (let i = 0; i < a.length; i++) {
    let row = '';
    for (let k = 0; k < b.length; k++) row += order(a[i], b[k]);
    rows.push(row);
  }
  return rows.join(' ');
};
for (let i = 0; i < 3; i++) check(all(numbers, numbers), '=>>>>?<>>>>><> <=<>>?<><<<<<> <>=>>?<>>>>><> <<<==?<><<<<<< <<<==?<><<<<<< ?????????????? >>>>>?=>>>>>>> <<<<<?<=<<<<<< <><>>?<>=><<<> <><>>?<><=<<<> <><>>?<>>>=><> <><>>?<>>><=<> >>>>>?<>>>>>=> <<<>>?<><<<<<=', 'numbers');
check(all(others, numbers), '>>>>>?<>>>>><> >>>>>?<>>>>><> ?????????????? <<<==?<><<<<<< <<<==?<><<<<<< ?????????????? <=<>>?<><<<<<> <<<==?<><<<<<< >>>>>?<>>>>><> >>>>>?<>>>>>>> >>>>>?<>>>>><> ?????????????? <=<>>?<><<<<<> >>>>>?<>>>>><> <<<==?<><<<<<< ?????????????? >>>>>?<>>>>><>', 'others and numbers');
check(said.join(), 'four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one', 'who was asked');
said.length = 0;
check(all(numbers, others), '<<?>>?>><<<?><>?< <<?>>?=><<<?=<>?< <<?>>?>><<<?><>?< <<?==?<=<<<?<<=?< <<?==?<=<<<?<<=?< ????????????????? >>?>>?>>>>>?>>>?> <<?<<?<<<<<?<<<?< <<?>>?>><<<?><>?< <<?>>?>><<<?><>?< <<?>>?>><<<?><>?< <<?>>?>><<<?><>?< >>?>>?>>><>?>>>?> <<?>>?<><<<?<<>?<', 'numbers and others');
check(said.join(), 'four,text,text,text,one,one,four,text,text,text,one,one,one,one,four,text,text,text,one,one,four,text,text,text,one,four,text,text,text,one,four,four,four,text,text,text,one,one,one,four,four,text,text,text,one,one,four,text,text,text,one,four,text,text,text,one,one,four,text,text,text,one,one,four,text,text,text,one,one,four,text,text,text,one,one,four,four,text,text,text,one,one,four,text,text,text,one', 'who was asked then');
said.length = 0;
check(all(others, others), '=<<>>?>>><><><><> >=<>>?>>><><>>><> >>=>???????<?>>>? <<<==?<=<<<<<<=<< <<?==?<=<<<?<<=?< ????????????????? <<?>>?=><<<?=<>?< <<?==?<=<<<?<<=?< <<?>>?>>=<>?><>?< >>?>>?>>>=>?>>>?> <<?>>?>><<=?><>?< >>>>???????=?>>>? <<?>>?=><<<?=<>?< ><<>>?>>><><>=><> <<<==?<=<<<<<<=<< >><>???????<?>>=? <<?>>?>>><>?><>?=', 'others');
check(said.join(), 'four,four,text,one,one,four,four,text,one,one,four,four,four,text,one,one,one,four,text,one,four,text,text,text,one,four,four,four,text,text,text,one,one,one,four,text,text,text,one,one,one,one,four,text,text,text,one,four,four,text,text,text,one,one,four,four,text,text,text,one,one,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,four,text,four,text,four,text,four,one,four,one,four,four,four,four,four,four,four,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,four,text,four,text,four,text,text,text,text,text,text,text,text,text,one,text,one,text,one,text,text,text,text,text,text,text,text,text,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,four,one,text,one,text,one,text,one,one,one,one,one,one,one,one,one,one,one,one,one,one,one,four,four,text,one,one,four,text,one,four,four,four,text,one,one,one,four,four,text,text,text,one,one', 'who was asked at last');

const list = [];
for (const x of [ ...numbers, '2', '3.5', 'x', null, undefined, 2n, ...others ]) list.push(String(typeof x === 'object' && x && !Array.isArray(x) ? typeof between(x, 1, 3) : between(x, 1, 3)));
check(list.join(), '3,1,2.5,low,low,low,high,low,1.009765625,1.0078125,1.140625,1.130859375,high,low,2,high,low,low,low,2,high,high,low,low,low,low,true,low,high,high,string,string,object,high,low,string,string', 'between');
check([ ...numbers, '1e400', null, 'y', 2n ** 80n ].map(keep).join(), '3,3,3,3,3,3,Infinity,Infinity,Infinity,Infinity,Infinity,Infinity,Infinity,Infinity,Infinity,Infinity,Infinity,Infinity', 'the largest');
largest = later ? 1 : '5';
check([ 40, '6', 7, NaN, undefined, 41, null, '5' ].map(keep).join(), '40,40,40,40,40,41,41,41', 'the largest, first a text');

const thrown = f => { try { return f(); } catch (e) { return e.constructor.name; } };
const odd = unknown([ Symbol('s'), Object.create(null), thing(Symbol('t'), 'symbol'), { valueOf() { throw new RangeError('no'); } }, 5 ]);
said.length = 0;
check(odd.map(x => odd.map(y => thrown(() => order(x, y))).join()).join(' | '), 'TypeError,TypeError,TypeError,RangeError,TypeError | TypeError,TypeError,TypeError,TypeError,TypeError | TypeError,TypeError,TypeError,RangeError,TypeError | RangeError,RangeError,RangeError,RangeError,RangeError | TypeError,TypeError,TypeError,RangeError,=', 'what can’t be put in order');
check(said.join(), 'symbol,symbol,symbol,symbol,symbol,symbol,symbol,symbol', 'who was asked for that');
