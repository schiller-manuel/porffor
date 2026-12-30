// Names and symbols of objects that are dictionaries, read and written at places that remember where they found them.
const check = (got, expected, what) => {
  if (got !== expected) throw new Error(`${what}: ${String(got)} instead of ${String(expected)}`);
};
const throws = (f, type, what) => {
  let error;
  try { f(); } catch (e) { error = e; }
  if (!(error instanceof type)) throw new Error(`${what}: ${error} instead of ${type.name}`);
};
const some = n => {
  const o = JSON.parse('{}');
  for (let i = 0; i < n; i++) o['key' + i] = i;
  return o;
};
const small = () => {
  const o = JSON.parse('{ "x": 0, "a": 1, "b": 2 }');
  delete o.x;
  return o;
};
const both = [ small, () => some(300) ];
const mark = Symbol('mark'), other = Symbol('other'), third = Symbol('third');

// symbols, among many keys
const readMark = o => o[mark], readOther = o => o[other], hasMark = o => mark in o, writeMark = (o, v) => { o[mark] = v; };
for (const make of both) {
  const o = make();
  for (let i = 0; i < 3; i++) {
    check(readMark(o), undefined, 'no symbol');
    check(hasMark(o), false, 'no symbol in');
  }
  o[third] = 'third';
  for (let i = 0; i < 3; i++) {
    writeMark(o, i);
    check(readMark(o), i, 'symbol');
    check(readOther(o), undefined, 'other symbol');
    check(hasMark(o), true, 'symbol in');
  }
  delete o[mark];
  check(readMark(o), undefined, 'deleted symbol');
  check(hasMark(o), false, 'deleted symbol in');
  check(o[third], 'third', 'symbol that stays');
  writeMark(o, { again: true });
  check(readMark(o).again, true, 'symbol added again');
  for (let i = 0; i < 700; i++) o['more' + i] = i;
  check(readMark(o).again, true, 'symbol after growing');
  check(o[third], 'third', 'symbol after growing');
  check(Object.getOwnPropertySymbols(o).length, 2, 'symbols');
  Object.prototype[other] = 'everywhere';
  check(readOther(o), 'everywhere', 'inherited symbol');
  delete Object.prototype[other];
  check(readOther(o), undefined, 'inherited symbol, deleted');
}

// many symbols, some with others' slots
{
  const o = some(20), symbols = [];
  for (let i = 0; i < 500; i++) symbols.push(Symbol(i));
  for (let i = 0; i < 500; i++) o[symbols[i]] = i;
  for (let i = 0; i < 500; i += 2) delete o[symbols[i]];
  for (let i = 0; i < 500; i++) check(o[symbols[i]], i % 2 ? i : undefined, 'symbol ' + i);
  for (let i = 0; i < 500; i++) check(symbols[i] in o, i % 2 === 1, 'symbol in ' + i);
  check(o.key7, 7, 'key among symbols');
}

// one key added and deleted many times, others around it
for (const make of both) {
  const o = make(), last = make === small ? 'b' : 'key299';
  for (let i = 0; i < 2000; i++) {
    o.fresh = i;
    if (i % 3 === 0) o['other' + i % 7] = i;
    check(o.fresh, i, 'added again');
    delete o.fresh;
    if (i % 5 === 0) delete o['other' + i % 7];
    check(o.fresh, undefined, 'deleted again');
    check('fresh' in o, false, 'deleted again, in');
  }
  check(last in o, true, 'others stay');
  o.fresh = 1;
  check(Object.keys(o).at(-1), 'fresh', 'order');
  check(Object.keys(o).length, new Set(Object.keys(o)).size, 'every key once');
}

// the empty text next to deleted entries
for (const make of both) {
  const o = make(), empty = o => o[''], name = o => o.fresh;
  o.gone = 1;
  o.after = 2;
  delete o.gone;
  check(empty(o), undefined, 'no empty text');
  check('' in o, false, 'no empty text in');
  o.fresh = 3;
  o[''] = 4;
  check(empty(o), 4, 'empty text');
  delete o[''];
  check(empty(o), undefined, 'empty text deleted');
  check(name(o), 3, 'name next to it');
  check(o[mark], undefined, 'symbol next to deleted entries');
}
