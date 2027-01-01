'use strict';
exports.early = 'left';
const right = require('./right.cjs');
exports.late = right.seen.join();
exports.now = () => right.look();
