// map and filter ask the array for its constructor
const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};

class List extends Array {
  sum() { return this.reduce((a, x) => a + x, 0); }
}
class Plain extends Array {
  static get [Symbol.species]() { return Array; }
}
const of = (C, ...x) => { const list = new C(); list.push(...x); return list; };
const list = of(List, 1, 2, 3), plain = of(Plain, 1, 2, 3);
for (const [ name, x, C ] of [ [ 'List', list, List ], [ 'Plain', plain, Array ] ]) {
  same(name + ' map', x.map(y => y + 1).constructor === C, true);
  same(name + ' filter', x.filter(y => y > 1).constructor === C, true);
  same(name + ' values', x.map(y => y + 1).filter(y => y > 2), '3,4');
}
same('sum', [ list.sum(), list.map(x => x * 2).sum() ], '6,12');

// an ordinary array with a constructor of its own
const own = [ 1, 2, 3 ];
own.constructor = { [Symbol.species]: function (n) { this.length = 0; this.made = n; } };
const made = own.map(x => x * 2);
same('own constructor', [ Array.isArray(made), made.made, made[2] ], 'false,3,6');
const kept = own.filter(x => x > 1);
same('own constructor, filter', [ Array.isArray(kept), kept.made, kept[0], kept[1] ], 'false,0,2,3');
same('own constructor, the others', [ own.some(x => x > 2), own.reduce((a, x) => a + x), own.find(x => x > 1) ], 'true,6,2');
own.constructor = undefined;
same('no constructor', Array.isArray(own.map(x => x)), true);

const changed = [ 1, 2, 3 ];
Object.setPrototypeOf(changed, List.prototype);
same('changed prototype', [ changed.map(x => x) instanceof List, changed.filter(x => x > 1) instanceof List ], 'true,true');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
