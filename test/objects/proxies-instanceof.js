// instanceof asks for the prototype of a proxy, also of one nobody knows and when no such object was ever made
const later = process.argv.length > 100;
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
let asked = 0;
const given = proto => ({ getPrototypeOf(o) { asked++; return proto === undefined ? Object.getPrototypeOf(o) : proto; } });
class Unmade { constructor(v) { this.v = v; } }
class Point {}
new Point();
const list = [ null, new Proxy({}, given(null)), new Proxy(new Point(), given()), new Proxy({}, given(Point.prototype)), new Proxy(new Point(), {}), new Proxy(new Proxy({}, given()), {}) ];
const [ nothing, empty, point, other, silent, inner ] = later ? [ list, list, list, list, list, list ] : list;
const isOne = (v, of) => v instanceof of;
const failure = (v, of) => { try { v instanceof of; } catch (e) { return e.constructor.name; } return 'nothing'; };

check(isOne(empty, Unmade), false, 'of a class without objects');
check(asked, 1, 'asked');
empty instanceof Unmade;
check(asked, 2, 'asked without need');
check(isOne(inner, Unmade), false, 'a proxy of a proxy');
check(asked, 3, 'the inner one');
check(isOne(nothing, Unmade), false, 'null');
check(isOne(silent, Unmade), false, 'without a trap');
check(asked, 3, 'nobody');

check(isOne(point, Point), true, 'a point');
check(isOne(other, Point), true, 'one that says so');
check(isOne(silent, Point), true, 'a point without a trap');
check(isOne(empty, Point), false, 'none');
check(asked, 6, 'all of them');
if (point instanceof Unmade || !(point instanceof Object)) throw new Error('in a condition');
check(asked, 8, 'in a condition');

check(failure(point, 1), 'TypeError', 'a number');
check(failure(point, {}), 'TypeError', 'an object');
check(failure(point, () => 1), 'TypeError', 'an arrow function');
check(asked, 8, 'nobody was asked');

function Kind() {}
Kind.prototype = later ? JSON.parse('[{}]')[0] : { b: 1 };
check(isOne(empty, Kind), false, 'a prototype of one of two kinds');
check(asked, 9, 'for that');
