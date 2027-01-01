// callbacks run in place at the top level of several modules, with the same names in each
import { list, sum, squares, getters, later } from './modules/callbacks-a.mjs';
import { list as other, results, use } from './modules/callbacks-b.mjs';

const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
let total = 0;
list.forEach(x => { total += x; });
const doubled = list.map(x => x * 2), get = list.map((x, i) => () => x + i);
same('imported list', [ total, doubled, list.reduce((a, x) => a + x) ], '6,2,4,6,6');
same('closures', get.map(f => f()), '1,3,5');
same('first module', [ sum, squares, getters.map(f => f()) ], '6,1,4,9,10,20,30');
same('same name, no array', other.map(x => x + 1), 'mapped 8');
same('second module', results, '2,3,4,mapped 1,true');
same('functions of other modules', [ use([ 1, 2 ]), use(list) ], '1-2,1-2-3');
later(4);
same('grown', [ list.map(x => x), list.some(x => x === 4), total ], '1,2,3,4,true,6');
// names of callbacks are no globals
same('names', [ typeof x, typeof globalThis.x, typeof globalThis.y ], 'undefined,undefined,undefined');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
