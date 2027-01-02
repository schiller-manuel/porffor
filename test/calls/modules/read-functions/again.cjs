'use strict';
// hands on what the other file has, some of it under other names
var math = require('./math.cjs');
exports.plus = math.add;
exports.scale = math.scale;
exports.own = { add: math.add, either: (a, b) => 'again ' + a + b };
module.exports.Point = math.Point;
exports.late = () => math.add;
