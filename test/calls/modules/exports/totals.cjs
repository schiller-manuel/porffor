'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.total = total;
exports.average = average;
const item_1 = require('./item.cjs');
function total(items) { return items.reduce((sum, x) => sum + x.full(), 0); }
// calls one that is exported as well, which others can't replace here
function average(items) { return (0, exports.total)(items) / item_1.made; }
