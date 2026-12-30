// texts put together from values the compiler knows, also as the name of a property
let failed = 0;
const check = (name, got, want) => { if (got !== want) { failed++; console.log(`${name}: ${String(got)}, not ${String(want)}`); } };
const [ zero, one ] = JSON.parse('[0,1]');
const pick = (n, a, b) => n ? b : a;

class Seen { constructor(n) { this.n = n; } }
const found = {
  get(name) { return this['get' + name]; },
  getundefined: new Seen(1), getnull: new Seen(2), gettrue: new Seen(3), getfalse: new Seen(4), get5: new Seen(5), get0: new Seen(6), getNaN: new Seen(7), getx: new Seen(8)
};
const at = name => found['get' + name].n;
check('undefined', at(pick(zero, undefined, 'x')) + at(pick(one, undefined, 'x')) * 10, 81);
check('null', at(pick(zero, null, 'x')) + at(pick(one, null, 'x')) * 10, 82);
check('booleans', at(pick(zero, true, false)) + at(pick(one, true, false)) * 10, 43);
check('number', at(pick(zero, 5, 'x')) + at(pick(one, 5, 'x')) * 10, 85);
check('-0', at(pick(zero, -0, 'x')) + at(pick(one, -0, 'x')) * 10, 86);
check('NaN', at(pick(zero, NaN, 'x')) + at(pick(one, NaN, 'x')) * 10, 87);
check('all', [ undefined, null, true, false, 5, -0, NaN, 'x' ].map(x => at(x)).join(), '1,2,3,4,5,6,7,8');

const before = (n, a, b) => pick(n, a, b) + '.', after = (n, a, b) => '.' + pick(n, a, b), inside = (n, a, b) => `<${pick(n, a, b)}>`;
for (const [ name, f, l, r ] of [ [ 'before', before, '', '.' ], [ 'after', after, '.', '' ], [ 'inside', inside, '<', '>' ] ]) {
  check(name + ' undefined', f(zero, undefined, 'x') + f(one, undefined, 'x'), l + 'undefined' + r + l + 'x' + r);
  check(name + ' null', f(zero, null, true) + f(one, null, true), l + 'null' + r + l + 'true' + r);
  check(name + ' numbers', f(zero, 1.5, false) + f(one, 1.5, false), l + '1.5' + r + l + 'false' + r);
  check(name + ' bigint', f(zero, 7n, 'x') + f(one, 7n, 'x'), l + '7' + r + l + 'x' + r);
  check(name + ' array', f(zero, [ 1, 2 ], 'x') + f(one, [ 1, 2 ], 'x'), l + '1,2' + r + l + 'x' + r);
  check(name + ' object', f(zero, { toString: () => 'text', valueOf: () => 'value' }, 'x'), l + (name === 'inside' ? 'text' : 'value') + r);
}
const own = function () { return 'my ' + arguments; };
check('arguments', own(1), 'my [object Arguments]');
const listed = { '[object Arguments]': 'found' }, by = function () { return listed[arguments]; };
check('arguments as a name', by(1), 'found');
// both sides vary, and neither has to be a text
const both = (n, m) => pick(n, 'a', undefined) + pick(m, 'b', null), either = (n, m) => pick(n, 'a', 1) + pick(m, 'b', 2);
check('both', [ both(zero, zero), both(zero, one), both(one, zero) ].join(), 'ab,anull,undefinedb');
check('no text at all', String(both(one, one)), 'NaN');
check('either', [ either(zero, zero), either(zero, one), either(one, zero), either(one, one) ].join(), 'ab,a2,1b,3');

if (failed) throw new Error(failed + ' failed');
