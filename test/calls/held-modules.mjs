// functions held by variables of other modules, also of one that hasn't run yet
import { inc, twice, old, pair, callPair, count, Point, early as earlyA } from './modules/held-a.mjs';
import * as all from './modules/held-a.mjs';
import start, { early as earlyB, isOdd } from './modules/held-b.mjs';

let failed = 0;
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
test('const', '2', () => inc(1));
test('let', '3', () => twice(inc, 1));
test('var', '7', () => old(3, 4));
test('from inner functions', '2,3', () => { const g = () => [ inc(1), twice(inc, 1) ]; return g(); });
test('through the namespace', '2,3', () => [ all.inc(1), all.twice(all.inc, 1) ]);
test('two of a pattern', '5,6,5,6', () => [ pair[0](4), pair[1](4), callPair(4) ]);
test('with a variable of its module', '1,2,3', () => [ count(), count(), all.count() ]);
test('constructor', '3,true', () => { const p = new Point(1, 2); return [ p.sum(), p instanceof Point ]; });
test('one value', 'true,inc', () => [ inc === all.inc, inc.name ]);
test('names used in both', 'a,b', () => [ all.name(), start() ]);
test('each other', 'true,false', () => [ isOdd(7), isOdd(4) ]);
// b ran before a
test('called before its module ran', 'TypeError,1', () => earlyB);
test('called after its module ran', 'b,true', () => earlyA);
if (failed > 0) throw new Error(failed + ' failed');
