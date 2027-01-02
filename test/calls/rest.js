// rest parameters and `arguments` through every kind of call, and the lists of apply
const show = v => Array.isArray(v) ? '[' + Array.from(v, show).join() + ']' : typeof v === 'string' ? `'${v}'` : Object.is(v, -0) ? '-0' : String(v);
const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};

const fs = {
  all: (...list) => show(list),
  one: (a, ...list) => show(a) + show(list),
  four: (a, b, c, d, ...list) => show(a) + show(d) + show(list),
  six: (a, b, c, d, e, f, ...list) => show(a) + show(f) + show(list),
  args: function (a, ...list) { return arguments.length + show(a) + show(list) + show([ ...arguments ]); },
  loose: function (a, b) { return arguments.length + show(a) + show(b) + show([ ...arguments ]); },
  preset: (a = 5, ...list) => show(a) + show(list),
  count: (...list) => list.length,
  self: function (...list) { return (this === fs) + show(list); }
};
const values = [ 1, 'a', undefined, -0, null, true, 'long text', 8 ];
const wanted = {
  all: [ '[]', '[1]', "[1,'a']", "[1,'a',undefined]", "[1,'a',undefined,-0]", "[1,'a',undefined,-0,null]", "[1,'a',undefined,-0,null,true]", "[1,'a',undefined,-0,null,true,'long text']" ],
  one: [ 'undefined[]', '1[]', "1['a']", "1['a',undefined]", "1['a',undefined,-0]", "1['a',undefined,-0,null]", "1['a',undefined,-0,null,true]", "1['a',undefined,-0,null,true,'long text']" ],
  four: [ 'undefinedundefined[]', '1undefined[]', '1undefined[]', '1undefined[]', '1-0[]', '1-0[null]', '1-0[null,true]', "1-0[null,true,'long text']" ],
  six: [ 'undefinedundefined[]', '1undefined[]', '1undefined[]', '1undefined[]', '1undefined[]', '1undefined[]', '1true[]', "1true['long text']" ],
  args: [ '0undefined[][]', '11[][1]', "21['a'][1,'a']", "31['a',undefined][1,'a',undefined]", "41['a',undefined,-0][1,'a',undefined,-0]", "51['a',undefined,-0,null][1,'a',undefined,-0,null]",
    "61['a',undefined,-0,null,true][1,'a',undefined,-0,null,true]", "71['a',undefined,-0,null,true,'long text'][1,'a',undefined,-0,null,true,'long text']" ],
  loose: [ '0undefinedundefined[]', '11undefined[1]', "21'a'[1,'a']", "31'a'[1,'a',undefined]", "41'a'[1,'a',undefined,-0]", "51'a'[1,'a',undefined,-0,null]", "61'a'[1,'a',undefined,-0,null,true]",
    "71'a'[1,'a',undefined,-0,null,true,'long text']" ],
  preset: [ '5[]', '1[]', "1['a']", "1['a',undefined]", "1['a',undefined,-0]", "1['a',undefined,-0,null]", "1['a',undefined,-0,null,true]", "1['a',undefined,-0,null,true,'long text']" ],
  count: [ '0', '1', '2', '3', '4', '5', '6', '7' ],
  self: [ 'true[]', 'true[1]', "true[1,'a']", "true[1,'a',undefined]", "true[1,'a',undefined,-0]", "true[1,'a',undefined,-0,null]", "true[1,'a',undefined,-0,null,true]", "true[1,'a',undefined,-0,null,true,'long text']" ]
};

for (const name in fs) {
  const f = fs[name], [ a, b, c, d, e, g, h ] = values, at = values.slice.bind(values, 0);
  const calls = [
    () => fs[name](), () => fs[name](a), () => fs[name](a, b), () => fs[name](a, b, c), () => fs[name](a, b, c, d),
    () => fs[name](a, b, c, d, e), () => fs[name](a, b, c, d, e, g), () => fs[name](a, b, c, d, e, g, h)
  ];
  for (let n = 0; n < 8; n++) {
    const want = wanted[name][n];
    check(`${name} of ${n}`, String(calls[n]()), want);
    check(`${name} of ${n}, spread`, String(fs[name](...at(n))), want);
    check(`${name} of ${n}, apply`, String(f.apply(fs, at(n))), want);
    check(`${name} of ${n}, Reflect.apply`, String(Reflect.apply(f, fs, at(n))), want);
    check(`${name} of ${n}, bind`, String(f.bind(fs)(...at(n))), want);
    if (n > 0) check(`${name} of ${n}, bound first`, String(f.bind(fs, a)(...values.slice(1, n))), want);
    if (n > 0) check(`${name} of ${n}, call`, String(f.call(fs, ...at(n))), want);
  }
}

// constructors
class Point { constructor(...list) { this.list = list; this.target = new.target; } }
class Sub extends Point { }
class Own extends Point { constructor(first, ...more) { super(...more, first); } }
function Old(...list) { this.list = list; this.target = new.target; }
for (const C of [ Point, Sub, Own, Old ]) {
  const first = C === Own;
  check(`new ${C.name}`, show(new C().list), first ? '[undefined]' : '[]');
  check(`new ${C.name}(1)`, show(new C(1).list), '[1]');
  check(`new ${C.name}(1, 2)`, show(new C(1, 2).list), first ? '[2,1]' : '[1,2]');
  check(`new ${C.name}(1 to 6)`, show(new C(1, 2, 3, 4, 5, 6).list), first ? '[2,3,4,5,6,1]' : '[1,2,3,4,5,6]');
  check(`Reflect.construct(${C.name})`, show(Reflect.construct(C, [ 1, 2 ]).list), first ? '[2,1]' : '[1,2]');
  check(`${C.name}'s new.target`, String(new C(1, 2, 3).target === C), 'true');
}

// every call has an array of its own
const kept = [];
const keep = { all: (...list) => { kept.push(list); list.push('more'); return list; } };
for (let i = 0; i < 6; i++) for (const name in keep) keep[name](i, i + 1);
check('arrays of their own', show(kept), "[[0,1,'more'],[1,2,'more'],[2,3,'more'],[3,4,'more'],[4,5,'more'],[5,6,'more']]");
const grown = keep.all();
for (let i = 0; i < 40; i++) grown.push(i);
check('an empty one grows', grown.length + ',' + grown[40], '41,39');
grown.length = 2;
grown[5] = 1;
check('and has holes', Object.keys(grown).join(), '0,1,5');

// apply: what counts as a list
const all = (...list) => list.length + show(list);
check('no list', all.apply(null), '0[]');
check('null', all.apply(null, null), '0[]');
check('undefined', all.apply(null, undefined), '0[]');
check('holes', all.apply(null, [ 1, , 3 ]), '3[1,undefined,3]');
check('only holes', all.apply(null, Array(5)), '5[undefined,undefined,undefined,undefined,undefined]');
check('a list longer than its memory', (() => { const list = []; list.length = 300; list[1] = 'x'; const got = all.apply(null, list); return got.length + got.slice(0, 27); })(), "2998300[undefined,'x',undefined");
check('array-like', all.apply(null, { length: 2, 0: 'a', 1: 'b', 2: 'c' }), "2['a','b']");
check('array-like without a length', all.apply(null, {}), '0[]');
check('array-like with missing ones', all.apply(null, { length: 3, 1: 'b' }), "3[undefined,'b',undefined]");
check('arguments', (function () { return all.apply(null, arguments); })(1, 2, 3), '3[1,2,3]');
check('bytes', all.apply(null, new Uint8Array([ 1, 2, 255 ])), '3[1,2,255]');
check('floats', all.apply(null, new Float64Array([ 1.5, -0, NaN ])), '3[1.5,-0,NaN]');
check('BigInts', all.apply(null, new BigInt64Array([ -1n, 2n ** 62n ])), '2[-1,4611686018427387904]');
check('a part of a buffer', all.apply(null, new Uint16Array(new Uint16Array([ 1, 2, 3, 4 ]).buffer, 2, 2)), '2[2,3]');
check('no bytes', all.apply(null, new Uint8Array(0)), '0[]');
check('a text object', all.apply(null, new String('ab')), "2['a','b']");
for (const no of [ 1, 'text', true, 1n, Symbol() ]) {
  let error;
  try { all.apply(null, no); } catch (e) { error = e; }
  check('apply with ' + String(no), String(error instanceof TypeError), 'true');
  error = undefined;
  try { Reflect.apply(all, null, no); } catch (e) { error = e; }
  check('Reflect.apply with ' + String(no), String(error instanceof TypeError), 'true');
}

// getters run in order, the length first and once
let log = '';
const watched = {
  get length() { log += 'length '; return { valueOf() { log += 'valueOf '; return 2.9; } }; },
  get 0() { log += '0 '; return 'a'; },
  get 1() { log += '1 '; return 'b'; }
};
check('getters', all.apply(null, watched), "2['a','b']");
check('order', log, 'length valueOf 0 1 ');
const list = [ 1, 2, 3 ];
Object.defineProperty(list, 1, { get() { return this === list ? 'got' : 'other'; } });
check('an array with a getter', all.apply(null, list), "3[1,'got',3]");

// apply doesn't iterate
const quiet = [ 1, 2 ];
quiet[Symbol.iterator] = () => { throw new Error('iterated'); };
check('an iterator of its own', all.apply(null, quiet), '2[1,2]');

// the list is a copy
const shared = [ 1, 2 ];
check('changed in the call', (function (...own) { shared[0] = 'x'; own[1] = 'y'; return show(own) + show(shared); }).apply(null, shared), "[1,'y']['x',2]");
check('as arguments', (function () { shared[0] = 'z'; arguments[1] = 'w'; return show([ ...arguments ]) + show(shared); }).apply(null, shared), "['x','w']['z',2]");

// builtins with many arguments
const nums = Array.from({ length: 200 }, (_, i) => i * 37 % 101);
check('Math.max.apply', String(Math.max.apply(null, nums)), '100');
check('Math.min(...)', String(Math.min(...nums, -3)), '-3');
check('fromCharCode.apply', String.fromCharCode.apply(null, new Uint8Array([ 72, 105, 33 ])), 'Hi!');
check('push.apply', String([].push.apply(list, [ 4, 5 ])), '5');
check('concat', show([ 0 ].concat(...[ [ 1 ], 2, [ [ 3 ] ] ], 4)), '[0,1,2,[3],4]');

// index keys on a prototype show through holes
Array.prototype[1] = 'proto';
try {
  check('a hole with something behind it', all.apply(null, [ 1, , 3 ]), "3[1,'proto',3]");
  check('a rest array has no holes', all(1, undefined, 3), '3[1,undefined,3]');
  check('nor when it is short', (() => { const own = ((...list) => list)(1); own.length = 2; return show(own[1]); })(), "'proto'");
} finally {
  delete Array.prototype[1];
}
check('and nothing after that', all.apply(null, [ 1, , 3 ]), '3[1,undefined,3]');

console.log('ok');
