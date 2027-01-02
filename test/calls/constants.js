// variables that only ever have one known value are replaced by it, unless a read can be too early to see it
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const name = f => { try { return f(); } catch (e) { return e.constructor.name; } };

// early reads: a var is undefined, a const throws, also through hoisted functions
function readVar() { return LATER; }
function readConst() { return LATER_CONST; }
function readDeep() { return [ 0 ].map(() => readVar())[0]; }
function readAfter() { return LATER + LATER_CONST; }
const closure = () => LATER;
check(readVar(), undefined, 'early var');
check(readDeep(), undefined, 'early var through a function');
check(closure(), undefined, 'early var in a closure');
check(name(readConst), 'ReferenceError', 'early const');
class Early { static own = LATER; static read() { return LATER; } }
var LATER = 4, SAME = LATER + 1, inside = (() => SAME)();
const LATER_CONST = LATER | 1;
check(readVar(), 4, 'late var');
check(readDeep(), 4, 'late var through a function');
check(closure(), 4, 'late var in a closure');
check(readConst(), 5, 'late const');
check(readAfter(), 9, 'only read late');
check(Early.own, undefined, 'static field');
check(Early.read(), 4, 'static method');
check(inside, 5, 'same statement');
var early = SELF === undefined, SELF = 1;
check(early, true, 'same statement, too early');

// anything that writes
var twice = 1; var twice = 2;
check(twice, 2, 'declared twice');
var again = 1; var again;
check(again, 1, 'declared again without a value');
let written = 1; const write = () => { written = 2; };
write();
check(written, 2, 'written in a closure');
let counted = 1; const count = () => counted++;
count();
check(counted, 2, 'counted in a closure');
let destructured = 1; [ destructured ] = [ 2 ];
check(destructured, 2, 'destructured');
let looped = 1; for (looped of [ 2, 3 ]);
check(looped, 3, 'written by a loop');
if (check === null) { var skipped = 1; }
check(skipped, undefined, 'declared where nothing runs');
const fixed = 1;
check(name(() => { fixed = 2; }), 'TypeError', 'write to a const');

// scopes
{ const LATER = 'inner'; check(LATER, 'inner', 'block'); }
check((LATER => LATER)(7), 7, 'param');
check((() => { var LATER = 8; return LATER; })(), 8, 'local var');
LATER: for (;;) { for (;;) break LATER; }

// values
const MINUS = -1, ZERO = -0, NOT = ~MINUS, KEY = 'key', INDEX = '1', PROTO = '__proto__', LENGTH = 'length', NONE = null;
check(1 / ZERO, -Infinity, 'negative zero');
check(NOT, 0, 'computed from another one');
const list = [ 1, 2, 3 ];
list[MINUS] = 'minus';
check(Object.keys(list).join(), '0,1,2,-1', 'negative index');
check(list[MINUS] + list[INDEX] + list[LENGTH], 'minus23', 'keys');
const object = { [KEY]: 1, LATER, [INDEX]: 2, PROTO };
check(JSON.stringify(object), '{"1":2,"key":1,"LATER":4,"PROTO":"__proto__"}', 'object literal');
object[PROTO] = { inherited: 3 };
check(object.inherited, 3, '__proto__ as a computed key');
check(`${MINUS}${KEY}${NONE}${ZERO}`, '-1keynull0', 'template');
check(name(() => LATER()), 'TypeError', 'called');
check(name(() => NONE.x), 'TypeError', 'property of null');
check(LATER.toFixed(1) + KEY.length + typeof NONE, '4.03object', 'methods');

// different constants with one value in a switch
const A = 0, B = 0, C = 1, S = 's', T = 's';
const pick = x => { switch (x) { case A: return 'a'; case B: return 'b'; case C: return 'c'; case MINUS: return 'minus'; case S: return 's'; case T: return 't'; case NONE: return 'none'; } };
check([ 0, -0, 1, -1, 's', null, 2 ].map(pick).join(), 'a,a,c,minus,s,none,', 'switch');