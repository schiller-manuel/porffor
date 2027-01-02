// functions of the language as getters and setters: what they make is told apart like at a call
'use strict';
const check = (got, want, what) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const kept = { b: 2, c: 'x' };
const o = { a: 1 };
Object.defineProperties(o, {
  entries: { get: Object.entries.bind(null, kept) },
  values: { get: Object.values.bind(null, kept) },
  copy: { get: Object.assign.bind(null, {}, kept) },
  list: { get: Array.of },
  filled: { get: Array.of.bind(Array, 1, 'two') },
  made: { get: Object },
  itself: { get: Object.prototype.valueOf },
  found: { get: RegExp.prototype.exec.bind(/(b)(c)?/, 'abd') },
  parts: { get: String.prototype.split.bind('a-b', '-') },
  put: { set: Array.prototype.push.bind(kept.pushed = []) }
});
const any = process.argv.length > 90 ? 'a' : 'entries';
for (let i = 0; i < 12; i++) {
  check(o.entries, [ [ 'b', 2 ], [ 'c', 'x' ], [ 'pushed', kept.pushed ] ], 'entries');
  check(o.values[1] + o.values[0], 'x2', 'values');
  check(o.copy.c, 'x', 'a copy');
  check(o.list, [], 'an empty list');
  check(o.filled, [ 1, 'two' ], 'a filled list');
  check(o.made, {}, 'an object');
  check(o.itself === o, true, 'itself');
  check([ ...o.found ], [ 'b', 'b', undefined ], 'a match');
  check(o.parts, [ 'a', 'b' ], 'parts of a text');
  check(o[any].length, 3, 'by a name known at run time');
  o.put = i;
  check(kept.pushed.length, i + 1, 'a setter');
}
// each has its own
const one = o.made, two = o.made;
one.x = 1;
check(two, {}, 'two objects');
class Above { get all() { return super.all; } }
Object.defineProperty(Object.getPrototypeOf(Above.prototype), 'all', { get: Object.keys.bind(null, kept), configurable: true });
check(new Above().all, [ 'b', 'c', 'pushed' ], 'through super');
delete Object.prototype.all;
console.log('fine');
