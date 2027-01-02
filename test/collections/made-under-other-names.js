// what new makes of something iterable doesn't depend on what the program has under that name by then
const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const n = JSON.parse('3') | 0;
const FirstSet = Set, FirstMap = Map, FirstWeakSet = WeakSet, FirstWeakMap = WeakMap;
const list = () => { const l = []; for (let i = 0; i < n; i++) l.push(i & 1); return l; }, pairs = () => list().map((x, i) => [ i, x ]);
const set = () => new FirstSet(list()), map = () => new FirstMap(pairs()), key = { n };
const weakSet = () => new FirstWeakSet([ key ]), weakMap = () => new FirstWeakMap([ [ key, n ] ]);
const groups = () => FirstMap.groupBy(list(), x => x), groupsOfNone = () => FirstMap.groupBy.call(undefined, list(), x => x);
const show = name => {
  const s = set(), m = map(), ws = weakSet(), wm = weakMap();
  check(`set ${name}`, `${s instanceof FirstSet} ${s.constructor === FirstSet} ${s.size} ${[ ...s ]}`, 'true true 2 0,1');
  check(`map ${name}`, `${m instanceof FirstMap} ${m.constructor === FirstMap} ${m.size} ${[ ...m ]}`, 'true true 3 0,0,1,1,2,0');
  for (const g of [ groups(), groupsOfNone() ]) check(`groups ${name}`, `${g instanceof FirstMap} ${g.size} ${g.get(0)} ${g.get(1)}`, 'true 2 0,0 1');
  check(`weak set ${name}`, `${ws instanceof FirstWeakSet} ${ws.has(key)} ${ws.has({})}`, 'true true false');
  check(`weak map ${name}`, `${wm instanceof FirstWeakMap} ${wm.get(key)} ${wm.has({})}`, 'true 3 false');
};
show('as it was');

const fail = name => () => { throw new Error(`${name} of the program was called`); };
globalThis.Set = class { constructor(x) { this.given = x; } add = fail('add'); };
globalThis.Map = class { constructor(x) { this.given = x; } get = fail('get'); set = fail('set'); };
globalThis.WeakSet = class { constructor(x) { this.given = x; } add = fail('add'); };
globalThis.WeakMap = class { constructor(x) { this.given = x; } set = fail('set'); };
show('with others');
check('others', `${new Set([ 1, 2 ]).given.length} ${new Map([ 1 ]).given.length} ${new WeakSet([ 1, 2, 3 ]).given.length} ${new WeakMap([]).given.length}`, '2 1 3 0');

// one that goes on to the first
globalThis.Set = class More extends FirstSet { add(x) { return super.add(x + 10); } };
show('with one that extends it');
check('extended', [ ...new Set(list()) ].join(), '10,11');
globalThis.Set = FirstSet;
globalThis.Map = FirstMap;
show('back');
