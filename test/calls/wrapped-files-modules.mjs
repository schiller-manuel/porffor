// CommonJS files in the parts of a bundle
import { log, t as __commonJSMin } from './modules/wrapped-runtime.mjs';
import { limit, i as require_shared, require_direct } from './modules/wrapped-shared.mjs';
import { Used } from './modules/wrapped-package/index.js';
import { second, require_first, before } from './modules/wrapped-common.cjs';

let failed = 0;
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
test('modules before this one', 'own,used,unused', () => log);
log.length = 0;
var require_own = __commonJSMin((exports) => { log.push('own of main'); exports.limit = 7; exports.shared = require_shared(); });
var own = require_own();
test('order', 'own of main,shared,inner', () => log);
test('own ones of one name', '5,3,7', () => [ limit(9), limit(3), own.limit ]);
test('shared', '1,2,2,inner', () => [ own.shared.next(), require_shared().next(), require_shared().count, own.shared.inner.name ]);
test('exported where it is declared', 'true,true', () => [ require_direct().direct, require_direct() === require_direct() ]);
test('package', 'used', () => new Used().get());
test('bundle that is a CommonJS file', 'a,before,before,before', () => [ second('a'), require_first().first, before ]);
log.length = 0;
const late = await import('./modules/wrapped-late.mjs');
test('loaded later', '5,late', () => [ late.default, log ]);
if (failed > 0) throw new Error(failed + ' failed');
