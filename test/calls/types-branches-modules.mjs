// variables of other modules whose declaration didn't run
import { skipped, read } from './modules/branches/later.mjs';
import common from './modules/branches/common.cjs';

const got = [ typeof skipped, skipped?.a, read(), common.read(), common.found ].join(' ');
if (got !== 'undefined  undefined,,true undefined,,true 2') {
  console.log(got);
  process.exit(1);
}
