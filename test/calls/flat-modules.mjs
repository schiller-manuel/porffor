// objects of several modules that become variables, with the same names in each
import { Config, levels, Counter, early, setLater, Later, texts } from './modules/flat-a.mjs';
import * as b from './modules/flat-b.mjs';
import standard, { Config as Other, level as otherLevel } from './modules/flat-b.mjs';
import common, { next } from './modules/flat-c.cjs';

const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const thrown = fn => {
  try { return fn(); } catch (e) { return e.name; }
};

const Local = { name: 'main', get: () => Local.name };
same('own object', [ Local.get(), Local.name ], [ 'main', 'main' ]);
same('of the first', [ Config.name, Config.next(), Config.next(), Config.count ], [ 'a', 1, 2, 2 ]);
same('of the second', [ Other.name, Other.next(), b.Config.next(), Other === b.Config, b.Config.count ], [ 'b', 11, 12, true, 12 ]);
Config.count = 7;
b.Config.count = 17;
same('written from outside', [ Config.next(), Config.count, Other.next() ], [ 8, 8, 18 ]);
same('levels', [ levels.LOW, levels.HIGH, otherLevel(), b.level() ], [ 1, 2, 'LOW:b', 'LOW:b' ]);
same('default', [ standard.name, standard.twice(4), b.default === standard, Object.keys(b.default) ], [ 'default', 8, true, [ 'name', 'twice' ] ]);
same('all exports', Object.keys(b), [ 'Config', 'default', 'level' ]);
Counter.step = 5;
same('functions', [ new Counter().n, new Counter().n, Counter.made ], [ 5, 10, 2 ]);
same('early', [ /Error/.test(early[0]), early[1] ], [ true, 'undefined' ]);
same('later', [ thrown(() => Later.f()), (setLater(), Later.f()) ], [ 'TypeError', 'later' ]);
same('common', [ common.name, common.next(), common.next(), common.Config.count, common.sub.deep.n ], [ 'c', 101, 102, 102, 1 ]);
common.Config.count = 5;
same('one module for all', [ next(), common.next() ], [ 6, 7 ]);
same('texts', texts, [ 'a', 'function', 'undefined' ]);
same('no globals', [ typeof globalThis.Config, typeof globalThis.Local, Object.keys(globalThis).filter(x => /Config|Local|Hidden/.test(x)) ], [ 'undefined', 'undefined', [] ]);

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
