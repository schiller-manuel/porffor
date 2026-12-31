// loops that fill Array(length), of arrays nobody knows and for functions nobody knows
const check = (actual, expected, what) => { const x = JSON.stringify(actual); if (x !== expected) throw new Error(`${what}: ${x}, not ${expected}`); };
const { lists, sizes } = JSON.parse('{"lists":[[1,2,3],[],["a",null,2.5]],"sizes":[0,2,"2",-1,1.5,null,true]}');
const map = (list, f) => {
  let at = -1;
  const length = list == null ? 0 : list.length, result = Array(length);
  while (++at < length) result[at] = f(list[at], at, list);
  return result;
};
const kept = [];
globalThis[process.argv[9] ?? 'kept'] = kept;
for (const list of [ ...lists, null ]) kept.push(map(list, x => x), map(list, (x, at) => at / 2), map(list, (x, at, all) => all.length));
check(kept, '[[1,2,3],[0,0.5,1],[3,3,3],[],[],[],["a",null,2.5],[0,0.5,1],[3,3,3],[],[],[]]', 'copies');
kept[0].push('more');
kept[0][6] = 1;
check([ kept[0], 5 in kept[0], kept[0].length ], '[[1,2,3,"more",null,null,1],false,7]', 'a copy that grows');

// what isn't a length is what the array holds, or an error
const made = size => { try { const x = Array(size); for (let i = 0; i < x.length; i++) if (!(i in x)) x[i] = -i; return x; } catch (e) { return e.name; } };
check(sizes.map(made), '[[],[0,-1],["2"],"RangeError","RangeError",[null],[true]]', 'sizes');
check(map({ length: 2, 0: 'x' }, x => x ?? 'none'), '["x","none"]', 'of an object with a length');
let threw;
try { map({ length: -2 }, x => x); } catch (e) { threw = e.name; }
check(threw, '"RangeError"', 'of a wrong length');
