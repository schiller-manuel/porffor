// functions called through unknown values that only read their arguments: no list is made, every read gives what a list would
const pick = {};
const by = k => pick[k];
const text = v => typeof v === 'string' ? JSON.stringify(v) : Object.is(v, -0) ? '-0' : Array.isArray(v) ? `[${v.map(text)}]` : typeof v === 'object' && v !== null ? `{${Object.keys(v).map(k => `${k}:${text(v[k])}`)}}` : String(v);
const show = (...x) => console.log(x.map(text).join(' '));
const given = [ [], [ 1 ], [ 1, 2 ], [ 'a', 'b', 'c' ], [ 1, -0, null, undefined, 'five' ], [ 1, 2, 3, 4, 5, 6, 7 ], [ { x: 1 }, [ 2 ], true, 4n, 5.5, 'six' ] ];
const all = (k, ...first) => show(k, ...given.map(list => by(k)(...first, ...list)), by(k)(...first), by(k)(...first, 1), by(k)(...first, 1, 2.5, 'x'), by(k).apply(null, [ ...first, 9, 8 ]), by(k).call(null, ...first, 7));

// by number
pick.first = (...list) => list[0];
pick.third = (...list) => list[2];
pick.after = (a, b, ...list) => [ a, b, list[0], list[3] ];
pick.firstOf = function () { return arguments[0]; };
pick.thirdOf = function (a) { return [ a, arguments[2], arguments.length ]; };
pick.length = (...list) => list.length;
pick.lengthAfter = (a, b, c, ...list) => list.length;
pick.lengthOf = function (a, b, c) { return arguments.length; };
for (const k of [ 'first', 'third', 'after', 'firstOf', 'thirdOf', 'length', 'lengthAfter', 'lengthOf' ]) all(k);
pick.last = (...list) => list[list.length - 1];
pick.lastOf = function () { return arguments[arguments.length - 1]; };
pick.beyond = function (...list) { return [ list[list.length], list[-1], list[1e9], list[1.5], list[2 ** 32], list[NaN] ]; };
pick.beyondOf = function () { return [ arguments[arguments.length], arguments[-1], arguments[1e9], arguments[1.5], arguments[2 ** 32] ]; };
for (const k of [ 'last', 'lastOf', 'beyond', 'beyondOf' ]) all(k);

// by any key
pick.key = (k, ...list) => list[k];
pick.keyOf = function (k) { return arguments[k]; };
for (const k of [ 0, 1, 3, -1, 1.5, -0, '0', '1', 'length', '01', 'none', NaN, true, null, undefined, 2 ** 31, 2 ** 32 - 1, 2 ** 32, 1e21 ]) show('key', k, by('key')(k), by('key')(k, 'a', 'b'), by('key')(k, 1, 2, 3, 4, 5), by('keyOf')(k), by('keyOf')(k, 'a', 'b'), by('keyOf')(k, 1, 2, 3, 4, 5));
show('symbol', typeof by('key')(Symbol.iterator, 1), typeof by('keyOf')(Symbol.iterator, 1), typeof by('key')('map', 1), by('key')({ toString: () => '1' }, 1, 2));

// loops, forwards, backwards, beyond the end, in the middle of something
pick.up = function (...list) { const out = []; for (let i = 0; i < list.length; i++) out.push(list[i]); return out; };
pick.down = function () { const out = []; for (let i = arguments.length; i--;) out.push(arguments[i]); return out; };
pick.over = function (...list) { const out = []; for (let i = -1; i <= list.length + 1; i++) out.push(list[i]); return out; };
pick.steps = function (a, ...list) { const out = [ a ]; let i = 0; while (i < list.length) out.push(list[i++], list[i++]); return out; };
pick.each = function (...list) { const out = []; for (const x of list) out.push(x, list.length); return out; };
pick.eachOf = function (a) { const out = [ a ]; for (const x of arguments) out.push(x); return out; };
pick.until = function (...list) { let n = 0; for (const x of list) { if (x === null || x === 'b') break; if (x === 2) continue; n++; } return n; };
pick.nested = function (...list) { const out = []; outer: for (const x of list) { for (const y of list) { if (y === 3) continue outer; if (x === 4) break outer; out.push([ x, y ].length + typeof y); } } return out.length; };
pick.returns = function (...list) { for (const x of list) if (typeof x === 'string') return x; return 'none of ' + list.length; };
pick.adds = function (n, ...list) { for (const x of list) n += x; return n; };
pick.big = function () { let n = 0, i = 0; for (; i < arguments.length; ++i) if (arguments[i] > n) n = arguments[i]; return n; };
for (const k of [ 'up', 'down', 'over', 'steps', 'each', 'eachOf', 'until', 'nested', 'returns' ]) all(k);
show('adds', by('adds')(1, 2, 3), by('adds')('a', 'b', 3), by('adds')(.5, 1, 2, 3, 4, 5), by('adds')(2n, 3n), by('adds')(1), by('adds')(1, undefined), by('big')(3, 9, 2, 7, 1), by('big')(), by('big')('12', 3));

// taken apart
pick.two = (...list) => { const [ a, b ] = list; return [ a, b ]; };
pick.defaults = (...list) => { const [ a = 'A', , c = list.length, [ d = 'D' ] = [] ] = list; return [ a, c, d ]; };
pick.others = (x, ...list) => { const [ a, ...more ] = list; return [ x, a, more, more.length ]; };
pick.othersOf = function () { const [ a, b, ...more ] = arguments; return [ a, b, more ]; };
pick.inParameters = (x, ...[ a, b = 'B', ...more ]) => [ x, a, b, more ];
pick.assigned = function (...list) { let a = 1, b = 2; [ a, b = a ] = list; return [ a, b ]; };
for (const k of [ 'two', 'defaults', 'others', 'othersOf', 'inParameters', 'assigned' ]) if (k !== 'defaults') all(k); else show(k, by(k)(), by(k)(1, 2), by(k)(undefined, 2, undefined, []), by(k)(1, 2, 3, 'text', 5));

// other arrays of it
pick.copy = (...list) => [ ...list ];
pick.around = (...list) => [ 'from', ...list, 'to', ...list, list.length ];
pick.aroundOf = function () { return [ 0, ...arguments, 0 ]; };
pick.slice = function () { return Array.prototype.slice.call(arguments); };
pick.slice1 = function (a) { return Array.prototype.slice.call(arguments, 1); };
pick.slice2 = function (a, b, c) { const list = Array.prototype.slice.call(arguments, 2); list.push(c); return list; };
pick.slice9 = function () { return [].slice.call(arguments, 9); };
pick.sliceEnd = function () { return Array.prototype.slice.call(arguments, 1, 3); };
pick.sliceBack = function () { return Array.prototype.slice.call(arguments, -2); };
pick.sliceRest = (...list) => Array.prototype.slice.call(list, 1);
pick.pushed = function (...list) { const out = [ 'x' ]; out.push(...list); out.unshift(...list); return out; };
for (const k of [ 'copy', 'around', 'aroundOf', 'slice', 'slice1', 'slice2', 'slice9', 'sliceEnd', 'sliceBack', 'sliceRest', 'pushed' ]) all(k);
const made = by('copy')(1, 2, 3); made.push(4); made[0] = 'own'; show('own', made, by('copy')(1, 2, 3));

// handed on
pick.take = function (...list) { return [ this === undefined ? 'no this' : typeof this, list ]; };
pick.takeTwo = function (a, b) { return [ a, b, arguments.length ]; };
pick.Make = class { constructor(a, ...list) { this.a = a; this.list = list; } };
pick.on = (...list) => by('take')(...list);
pick.onTwo = (...list) => by('takeTwo')(...list);
pick.onAfter = (x, ...list) => by('take')(x, 'then', ...list);
pick.onBefore = (...list) => by('takeTwo')(...list, 'last');
pick.onTwice = (...list) => by('take')(...list, ...list);
pick.onThis = function (...list) { return by('take').call({ list: 1 }, ...list); };
pick.onApply = function () { return by('take').apply(this, arguments); };
pick.onApplyList = function (...list) { return by('takeTwo').apply('self', list); };
pick.onNew = (...list) => new (by('Make'))(...list);
pick.onSuper = (...list) => { const K = class extends by('Make') { constructor(...own) { super('super', ...own); } }; return new K(...list); };
pick.onSuperArguments = (...list) => { const K = class extends by('Make') { constructor() { super(...arguments); } }; return new K(...list); };
pick.onReflect = function (...list) { return Reflect.apply(by('takeTwo'), null, list); };
pick.onMax = (...list) => Math.max(...list.length && typeof list[0] === 'number' ? list : [ 0 ]);
pick.onCodes = function () { return String.fromCharCode(...arguments).length; };
for (const k of [ 'on', 'onTwo', 'onAfter', 'onBefore', 'onTwice', 'onThis', 'onApply', 'onApplyList', 'onNew', 'onSuper', 'onSuperArguments', 'onReflect' ]) all(k);
show('max', by('onMax')(3, 9, 2), by('onMax')(), by('onMax')(-5), by('onCodes')(65, 66, 67, 68, 69), by('onCodes')());

// with own parameters that change, closures, and what is read after other calls
pick.changes = function (a, b) { a = 'new'; b = [ a, b ]; return [ a, b, arguments.length, ...[ arguments[0] === 'new' ? 'linked' : 'kept' ].slice(0, 0) ]; };
pick.lateRest = function (a = by('first')(3, 4, 5), ...list) { const before = list[0]; by('up')(7, 8, 9, 10, 11); return [ a, before, list[0], list.length, list[1] ]; };
pick.lateOf = function (a) { const before = arguments[1]; let waste = []; for (let i = 0; i < 2000; i++) waste = [ i, { i }, waste.length ]; return [ a, before === arguments[1], arguments[1], arguments.length, waste[0] ]; };
pick.again = function (n, ...list) { return n ? [ list[0], ...by('again')(n - 1, ...list, n), list.length ] : [ list.length ]; };
for (const k of [ 'changes', 'lateRest', 'lateOf' ]) all(k);
show('again', by('again')(0), by('again')(3), by('again')(5, 'a', 'b'));

// the same functions from calls that are known
const sum = function (...list) { let n = 0; for (let i = 0; i < list.length; i++) n += list[i]; return n; };
const count = function (a) { return [ a, arguments.length, arguments[1] ]; };
const join = (first, ...list) => { let t = first; for (const x of list) t += '-' + x; return t; };
Object.assign(pick, { sum, count, join });
show('known', sum(), sum(1), sum(1, 2), sum(1, 2, 3), sum(1, 2, 3, 4), sum(1, 2, 3, 4, 5), sum(1, 2, 3, 4, 5, 6), sum(1.5, 2), sum('a', 2), count(), count(1), count(1, 2), count('a', 'b', 'c'), count(1, 2, 3, 4), count(1, 2, 3, 4, 5), count(1, 2, 3, 4, 5, 6), join('a'), join('a', 'b'), join('a', 'b', 3), join(1, 2, 3, 4, 5, 6));
show('unknown', by('sum')(), by('sum')(1, 2, 3), by('sum')(1, 2, 3, 4, 5, 6, 7), by('sum')('a', 1), by('count')(), by('count')(1, 2), by('count')({}, 2, 3, 4, 5), by('join')('a', 'b', 'c'), by('join')(1, 2, 3, 4, 5, 6, 7));
show('callbacks', [ 5, 6 ].map(count), [ 5, 6, 7 ].reduce(sum), [ 'x', 'y' ].map((...list) => list[1] + list[0] + list[2].length), 'a1b2'.replace(/([a-z])(\d)/g, (...list) => list[2] + list[1] + list[3]), [ 3, 1, 2 ].sort(function () { return arguments[0] - arguments[1]; }));
show('getters', { get x() { return arguments.length; } }.x, Object.defineProperty({}, 'y', { set(...list) { pick.set = [ list[0], list.length ]; } }).y = 5, pick.set);

// what is thrown, and lists in what catches it
pick.throws = function (...list) { try { if (list.length > 2) throw list[2]; return list[0]; } catch (e) { return [ 'caught', e, list.length, list[0] ]; } finally { pick.seen = list.length; } };
pick.throwsOf = function () { for (const x of arguments) if (typeof x === 'object') throw new RangeError(arguments.length + ' given'); return 'fine'; };
all('throws');
show('throwsOf', ...given.map(list => { try { return by('throwsOf')(...list); } catch (e) { return e.message; } }), pick.seen);
