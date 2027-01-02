// Function.prototype does nothing when it's called: as the only function there, next to others and bound
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const later = x => process.argv.length > 99 ? null : x;
const nothing = later(Function.prototype);

check('called', [ nothing(), nothing(1, 2), nothing(...[ 1, 2, 3 ]) ], ',,');
check('bound', [ nothing.bind(1)(), nothing.bind(1).length, nothing.bind(1).name ], ',0,bound ');
const second = [ x => x + 1, Function.prototype ][process.argv.length > 99 ? 0 : 1];
check('one of two', [ second(1), second.call(null, 1), second.apply(null, [ 1 ]) ], ',,');

const refused = f => { try { f(); } catch (e) { return e.name; } };
check('null is none', refused(process.argv.length > 99 ? nothing : null), 'TypeError');

const two = later(new Proxy(function two(a, b) { return a + b; }, {})).bind(null, 1), one = two.bind(null, 2);
check('a proxy is bound', [ two.name, two.length, two(2), one.name, one.length, one() ], 'bound two,1,3,bound bound two,0,3');
console.log('fine');
