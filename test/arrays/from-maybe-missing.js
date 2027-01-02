// Array.from, Object.groupBy and Map.groupBy of what a map, a list or a field gives, which can be missing
const show = v => Array.isArray(v) ? '[' + v.map(show).join(' ') + ']' : String(v);
const check = (name, got, want) => {
  if (show(got) !== want) throw new Error(`${name}: got ${show(got)}, want ${want}`);
};
const fails = (name, f, text = null) => {
  let e = null;
  try { f(); } catch (x) { e = x; }
  if (!(e instanceof TypeError) || text !== null && !e.message.startsWith(text + ' is not iterable')) throw new Error(`${name}: ${e === null ? 'no error' : e}`);
};
const one = process.argv.length > 5 ? 2 : 1;

class Bag {
  constructor(items) { this.items = items; this.next = null; }
  *[Symbol.iterator]() { yield* this.items; }
}
const bags = new Map([ [ 'some', new Bag([ one, 2, 3 ]) ], [ 'empty', new Bag([]) ] ]);
const lists = [ [ one, 2, 3 ], [] ], sets = { some: new Set([ one, 2, 3 ]), none: null };
let calls = 0;
const twice = x => { calls++; return x * 2; };

const ofBag = name => Array.from(bags.get(name));
const bagTwice = name => Array.from(bags.get(name), twice);
const bagWith = name => Array.from(bags.get(name), function (x, i) { calls++; return x * this.by + i; }, { by: 10 });
const listTwice = i => Array.from(lists[i], twice);
const setTwice = name => Array.from(sets[name], twice);
const ofNext = bag => Array.from(bag.next, twice);
const odd = x => { calls++; return x % 2 ? 'odd' : 'even'; };
const grouped = i => { const r = Object.groupBy(lists[i], odd); return Object.keys(r).map(k => [ k, r[k] ]); };
const groupedBag = name => [ ...Map.groupBy(bags.get(name), odd) ];

for (let round = 0; round < 3; round++) {
  calls = 0;
  check('bag', [ ofBag('some'), ofBag('empty') ], '[[1 2 3] []]');
  check('bag, mapped', [ bagTwice('some'), bagTwice('empty') ], '[[2 4 6] []]');
  check('bag, mapped with this', bagWith('some'), '[10 21 32]');
  check('list, mapped', [ listTwice(0), listTwice(1) ], '[[2 4 6] []]');
  check('set, mapped', setTwice('some'), '[2 4 6]');
  check('grouped', [ grouped(0), grouped(1) ], '[[[odd [1 3]] [even [2]]] []]');
  check('grouped bag', [ groupedBag('some'), groupedBag('empty') ], '[[[odd [1 3]] [even [2]]] []]');
  check('calls', calls, '18');

  fails('no bag', () => ofBag('none'), 'undefined');
  fails('no bag, mapped', () => bagTwice('none'), 'undefined');
  fails('no bag, mapped with this', () => bagWith('none'), 'undefined');
  fails('no list, mapped', () => listTwice(2), 'undefined');
  fails('null, mapped', () => setTwice('none'), 'object null');
  fails('undefined, mapped', () => setTwice('other'), 'undefined');
  fails('null in a field', () => ofNext(bags.get('some')), 'object null');
  fails('no list to group', () => grouped(2));
  fails('no bag to group', () => groupedBag('none'));
  check('calls for what is missing', calls, '18');
}
