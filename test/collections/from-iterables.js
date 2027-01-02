// new Map(x), new Set(x) and the weak ones: lists and other maps and sets are added in c unless that can run code
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
const text = v => typeof v === 'string' ? '"' + v + '"' : Object.is(v, -0) ? '-0' :
  Array.isArray(v) ? '[' + v.map(text).join(' ') + ']' : typeof v === 'object' && v !== null ? '{' + Object.keys(v) + '}' : String(v);
const eq = (name, actual, expected) => check(name, text(actual), expected);
const all = x => [ ...x ];

eq('nothing', [ new Set().size, new Set(null).size, new Set(undefined).size, new Set([]).size, new Map([]).size, new Set('').size ], '[0 0 0 0 0 0]');
eq('duplicates', all(new Set([ 1, '1', 1, NaN, NaN, 0, -0, 'a', 'b' + '', 'a' ])), '[1 "1" NaN 0 "a" "b"]');
eq('duplicate keys', all(new Map([ [ 1, 'a' ], [ 2, 'b' ], [ 1, 'c' ], [ -0, 'd' ], [ 0, 'e' ] ])), '[[1 "c"] [2 "b"] [0 "e"]]');
eq('long and short pairs', all(new Map([ [ 1 ], [], [ 2, 3, 4 ] ])), '[[1 undefined] [undefined undefined] [2 3]]');
eq('holes', all(new Set([ 1, , 3, , ])), '[1 undefined 3]');
eq('pairs with holes', all(new Map([ [ , 1 ], [ 2, , ] ])), '[[undefined 1] [2 undefined]]');
eq('pairs of other kinds', all(new Map([ [ 1, 2 ], new Int8Array([ 3, 4 ]), { 0: 5, 1: 6 }, new String('xy') ])), '[[1 2] [3 4] [5 6] ["x" "y"]]');
eq('texts', all(new Set('hello')), '["h" "e" "l" "o"]');
eq('typed arrays', all(new Set(new Uint8Array([ 3, 3, 4 ]))), '[3 4]');
eq('generators', all(new Map(function* () { yield [ 1, 2 ]; yield [ 3, 4 ]; }())), '[[1 2] [3 4]]');
eq('iterators', all(new Set([ 5, 6, 5 ].values())) + '' + all(new Set(new Map([ [ 7, 8 ] ]).keys())) + all(new Map([ 5, 6 ].entries())), '"5,670,5,1,6"');

for (const size of [ 1, 7, 8, 9, 10, 31, 32, 33, 100, 1000, 1025, 5000 ]) {
  const list = [], pairs = [];
  for (let i = 0; i < size; i++) list.push(i % 3 === 0 ? 'k' + i : i * 1.5), pairs.push([ list[i], i ]);
  const set = new Set(list), map = new Map(pairs);
  check('set of ' + size, all(set).join(), list.join());
  check('map of ' + size, all(map.values()).join(), pairs.map(p => p[1]).join());
  for (let i = 0; i < size; i++) check('entry ' + i + ' of ' + size, set.has(list[i]) && map.get(list[i]), i);
  check('no entry of ' + size, set.has('k1') || set.has(size * 1.5 + 0.25) || map.has(NaN), false);

  // copies stay on their own, also of ones with gaps
  for (const gaps of [ 0, 2, 5 ]) {
    if (gaps !== 0) for (let i = 0; i < size; i += gaps) set.delete(list[i]), map.delete(list[i]);
    const left = all(set).join(), values = all(map.values()).join();
    const copy = new Set(set), other = new Map(map), more = new Set(set.values()), others = new Map(map.entries());
    for (const [ name, x ] of [ [ 'copy', copy ], [ 'copy of values', more ] ]) {
      check(name + ' of ' + size + '/' + gaps, all(x).join(), left);
      check('size of the ' + name + ' of ' + size + '/' + gaps, x.size, set.size);
    }
    check('map copy of ' + size + '/' + gaps, all(other.values()).join(), values);
    check('map copy of entries of ' + size + '/' + gaps, all(others.values()).join(), values);
    copy.add('new');
    copy.delete(list[1]);
    other.set('new', 1);
    other.set(list[size - 1], 'changed');
    check('has of the copy', copy.has('new') && !copy.has(list[1]) && other.has('new') && other.get(list[size - 1]) === 'changed', true);
    check('the first one of ' + size + '/' + gaps, all(set).join() + all(map.values()).join(), left + values);
    for (let i = 0; i < size; i++) check('has like ' + i, more.has(list[i]) && others.has(list[i]), set.has(list[i]));
  }
}

// code that runs while they are filled
{
  const seen = [];
  const list = [ 1, 2, 3 ];
  Object.defineProperty(list, 1, { get() { seen.push('get'); return 'got'; } });
  eq('a getter', all(new Set(list)), '[1 "got" 3]');
  eq('the getter ran', seen, '["get"]');

  class Loud extends Set { add(x) { seen.push(x); return super.add(x + 1); } }
  eq('own add', all(new Loud([ 1, 2 ])), '[2 3]');
  eq('own add saw', seen.slice(1), '[1 2]');
  class Quiet extends Map { get twice() { return this.size * 2; } }
  const quiet = new Quiet([ [ 1, 2 ], [ 3, 4 ] ]);
  eq('subclass', [ quiet.twice, quiet.get(3), quiet instanceof Quiet, all(quiet) ], '[4 4 true [[1 2] [3 4]]]');

  let closed = 0;
  const closing = { [Symbol.iterator]: () => ({ next: () => ({ done: false, value: 5 }), return() { closed++; return {}; } }) };
  let error = '';
  try { new Map(closing); } catch (e) { error = e.name; }
  check('no pair', error + closed, 'TypeError1');
  for (const bad of [ [ 1 ], [ [ 1, 2 ], null ], 5, {} ]) {
    error = '';
    try { new Map(bad); } catch (e) { error = e.name; }
    check('bad pairs ' + text(bad), error, 'TypeError');
  }
}

// weak ones, whose values may refer to their own keys
{
  const keys = [], symbols = [];
  for (let i = 0; i < 40; i++) keys.push({ i }), symbols.push(Symbol('s' + i));
  const weak = new WeakMap(keys.map(key => [ key, { key, list: [ key.i ] } ]));
  const marks = new WeakSet(keys);
  for (let round = 0; round < 60; round++) {
    for (let i = 0; i < 30; i++) {
      const lost = { round, i };
      weak.set(lost, { lost, text: 'value ' + round + i });
      marks.add(lost);
      check('a fresh one', weak.get(lost).text, 'value ' + round + i);
      if (i % 4 === 0) check('deleted', weak.delete(lost) && !weak.has(lost) && marks.delete(lost) && !marks.has(lost), true);
    }
    const k = keys[round % 40];
    if (round % 3 === 0) weak.set(k, { key: k, list: [ k.i, round ] });
    weak.set(symbols[round % 40], [ round ]);
    for (let i = 0; i < 40; i += 7) {
      const v = weak.get(keys[i]);
      check('value of ' + i, v.key === keys[i] && v.list[0] === i && marks.has(keys[i]), true);
    }
    check('symbol', weak.get(symbols[round % 40])[0], round);
  }
  check('never added', weak.has({}) || marks.has({}) || weak.delete({}) || marks.delete({}), false);
  let error = '';
  try { weak.set(1, 1); } catch (e) { error = e.name; }
  try { marks.add('a'); } catch (e) { error += e.name; }
  check('no key', error, 'TypeErrorTypeError');
}

console.log('ok');
