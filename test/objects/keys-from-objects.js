// what an object becomes as a name can be a symbol, and a symbol it becomes has no text
const check = (name, got, want) => { if (String(got) !== want) throw new Error(`${name}: ${String(got)} instead of ${want}`); };
const fails = (name, f) => { let r; try { r = f(); } catch (e) { if (e instanceof TypeError) return; throw e; } throw new Error(`${name} gave ${String(r)}`); };
const later = process.argv[9] ?? '', held = JSON.parse('{}');
const any = x => { held.x = x; return held.x; };
const sym = Symbol('s');

// each of these objects is used once
var a = {}, b = {}, c = {}, d = {};
var calls = 0;
a[Symbol.toPrimitive] = function () { calls++; return sym; };
b[Symbol.toPrimitive] = function () { calls++; return sym; };
c[Symbol.toPrimitive] = function () { calls++; return sym; };
d[Symbol.toPrimitive] = function () { calls++; return sym; };
var has = { [sym]: 1, t: 2, 5: 3 };
check('in', a in has, 'true');
check('hasOwn', Object.hasOwn(has, b), 'true');
check('hasOwnProperty', has.hasOwnProperty(c), 'true');
check('read', has[d], '1');
check('calls', calls, '4');

const e = { toString() { return sym; } }, f = { toString() { return sym; } }, g = { toString() { return sym; } }, h = { toString() { return sym; } };
check('in with toString', e in { [sym]: 1 }, 'true');
check('hasOwn with toString', Object.hasOwn({ [sym]: 1 }, f), 'true');
check('hasOwnProperty with toString', ({ [sym]: 1 }).hasOwnProperty(g), 'true');
check('propertyIsEnumerable with toString', ({ [sym]: 1 }).propertyIsEnumerable(h), 'true');

class K { constructor(x) { this.x = x; } toString() { return this.x; } }
class P { constructor(x) { this.x = x; } [Symbol.toPrimitive](hint) { return hint === 'string' ? this.x : 0; } }
const o = { [sym]: 1, t: 2, 5: 3 };
const all = k => [ k in o, Object.hasOwn(o, k), o.hasOwnProperty(k), o[k] ].join();
[ sym, 't' + later, 5, 'no', Symbol('s') ].forEach((x, n) => {
  const want = [ 'true,true,true,1', 'true,true,true,2', 'true,true,true,3', 'false,false,false,', 'false,false,false,' ][n];
  check('class ' + n, all(new K(x)), want);
  check('class with toPrimitive ' + n, all(new P(x)), want);
});
const list = [ 1, 2 ];
list[sym] = 4;
check('array', [ new P(sym) in list, Object.hasOwn(list, new P(1)), new K('length') in list, list[new P(sym)] ].join(), 'true,true,true,4');

check('text of a symbol', String(any(sym)), 'Symbol(s)');
check('text of an object', String(any(new K('k'))), 'k');
fails('text of what becomes a symbol', () => String(new K(sym)));
fails('text of an unknown one', () => String(any(new P(sym))));
fails('text of a literal', () => String({ toString: () => sym }));
fails('template', () => `${new K(sym)}`);
console.log('ok');
