import { log } from '../wrapped-runtime.mjs';
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);
var require_used = __commonJS((exports, module) => { log.push('used'); module.exports = class Used { get() { return 'used'; } }; });
var require_unused = __commonJS((exports) => { log.push('unused'); exports.unused = 1; });
export const Used = require_used();
export const unused = require_unused();
