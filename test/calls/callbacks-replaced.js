// arrays with methods of their own, and methods replaced for all
const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const list = [ 1, 2, 3 ];
const forEach = l => { let s = ''; l.forEach(x => { s += x; }); return s; };

// one array
list.map = function (f) { return 'own ' + this.length + f(5); };
same('own map', list.map(x => x + 1), 'own 36');
same('own map, new array', [ ...list ].map(x => x + 1), '2,3,4');
same('own map, others', [ list.filter(x => x > 1), list.some(x => x > 2) ], '2,3,true');
delete list.map;
same('own map deleted', list.map(x => x + 1), '2,3,4');
Object.defineProperty(list, 'some', { value: () => 'defined', configurable: true });
same('defined', list.some(x => x > 5), 'defined');
delete list.some;
const key = [ 'fi', 'nd' ].join('');
same('before a computed name', list.find(x => x > 1), 2);
Object.assign(list, { every: f => 'assigned' + f(1) });
same('assigned', list.every(x => x > 5), 'assignedfalse');

// objects with such methods are no arrays
const pairs = { reduce(f, x) { return f(x, 1) + 'pairs'; } };
same('of an object', pairs.reduce((a, x) => a + x, 4), '5pairs');
const { reduce } = Array.prototype;
same('taken out', reduce.call(list, (a, x) => a + x), 6);

// for all arrays
same('forEach', forEach(list), '123');
const old = Array.prototype.forEach;
Array.prototype.forEach = function (f) { f('replaced'); };
same('replaced', forEach(list), 'replaced');
let seen = '';
[ 1, 2 ].forEach(x => { seen += x; });
same('replaced, new array', seen, 'replaced');
Array.prototype.forEach = old;
same('restored', forEach(list), '123');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
