'use strict';
function add(a, b) { return a + b; }
exports.add = add;
exports.scale = function (x, by = 2) { return x * by; };
exports.scope = function () { return this === exports ? 'exports' : typeof this; };
exports.all = (...list) => list.join('+');
exports.either = (a, b) => 'math ' + a + b;

let count = 0;
exports.next = () => ++count;
exports.counter = start => { let at = start; return exports.step = () => ++at; };

class Point { constructor(x) { this.x = x; } twice() { return this.x * 2; } }
exports.Point = Point;
exports.replace = f => { exports.add = f; };
exports.loose = undefined;
