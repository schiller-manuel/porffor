// a list with a prototype of its own next to uses of __proto__ that change none
const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};

const none = { __proto__: null, a: 1 };
const keys = Object.keys({ a: 1, [ '__proto__' ]: 2 }).filter(x => x !== '__proto__');
same('harmless', [ Object.getPrototypeOf(none), keys, [].__proto__ === Array.prototype ], ',a,true');

class List extends Array {
  sum() { return this.reduce((a, x) => a + x, 0); }
}
const list = [ 1, 2, 3 ], other = [ 1, 2, 3 ], ordinary = [ 1, 2, 3 ];
list.__proto__ = List.prototype;
Object.setPrototypeOf(other, List.prototype);
same('list', [ list.map(x => x * 2).sum(), list.filter(x => x > 1).sum(), list.some(x => x > 2) ], '12,5,true');
same('other', [ other.map(x => x * 2).sum(), other.filter(x => x > 1).sum(), other.find(x => x > 1) ], '12,5,2');
same('ordinary', [ ordinary.map(x => x * 2) instanceof List, ordinary.filter(x => x > 1) ], 'false,2,3');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
