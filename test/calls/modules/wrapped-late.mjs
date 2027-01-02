import { log, t as __commonJSMin } from './wrapped-runtime.mjs';
import { limit } from './wrapped-shared.mjs';
var require_late = __commonJSMin((exports) => { log.push('late'); exports.late = limit(42); });
var late = require_late();
export default late.late;
