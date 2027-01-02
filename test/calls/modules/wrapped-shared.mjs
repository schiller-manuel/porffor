import { log, t as __commonJSMin, n as __toESM } from './wrapped-runtime.mjs';
// other modules require this one
var require_shared = __commonJSMin((exports) => { log.push('shared'); exports.count = 0; exports.next = () => ++exports.count; exports.inner = require_inner(); });
var require_inner = __commonJSMin((exports) => { log.push('inner'); exports.name = 'inner'; });
// and this one only this module
var require_own = __commonJSMin((exports) => { log.push('own'); exports.limit = 5; exports.limited = (x) => x > exports.limit ? exports.limit : x; });
var import_own = __toESM(require_own());
const limit = (x) => import_own.limited(x);
export { limit, require_shared as i };
export var require_direct = __commonJSMin((exports) => { log.push('direct'); exports.direct = true; });
