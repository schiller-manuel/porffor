'use strict';
const left = require('./left.cjs');
exports.look = () => [ left.early, left.late ].join();
exports.seen = [ left.early, typeof left.late, typeof left.now ];
