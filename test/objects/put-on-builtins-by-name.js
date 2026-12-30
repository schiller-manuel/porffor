// what a program puts on the language's prototypes, found by names only known at runtime
let failed = 0;
const check = (name, got, want) => { if (got !== want) { failed++; console.log(`${name}: ${String(got)}, not ${String(want)}`); } };

Array.prototype.twice = function () { return this.map(x => x * 2); };
String.prototype.shout = function () { return this.toUpperCase() + '!'; };
Number.prototype.plus = function (n) { return this + n; };
Boolean.prototype.not = function () { return this.valueOf() ? 'no' : 'yes'; };
BigInt.prototype.up = function () { return this + 1n; };
Symbol.prototype.said = function () { return 'said ' + this.toString(); };
Object.prototype.told = function () { return 'told ' + this.n; };

const names = [ 'twice', 'shout', 'plus', 'not', 'up', 'said', 'told', 'none' ];
const [ twice, shout, plus, not, up, said, told, none ] = JSON.parse(JSON.stringify(names));
const [ list, text, number, yes, object ] = JSON.parse('[[1,2],"abc",3,true,{"n":5}]');

const run = (o, k, x) => o[k](x), kind = (o, k) => typeof o[k];
check('array', run(list, twice).join(), '2,4');
check('text', run(text, shout), 'ABC!');
check('number', run(number, plus, 4), 7);
check('boolean', run(yes, not), 'no');
check('bigint', run(2n ** 70n, up), 2n ** 70n + 1n);
check('symbol', run(Symbol('a'), said), 'said Symbol(a)');
check('object', run(object, told), 'told 5');
for (const o of [ list, text, number, yes, 1n, Symbol('b') ]) check('everything', kind(o, told), 'function');
check('others', [ kind(number, twice), kind(text, plus), kind(list, shout), kind(yes, up), kind(1n, not), kind(number, none) ].join(), Array(6).fill('undefined').join());

// one kind of value each
const ofNumber = (n, k) => n[k](1), ofText = (s, k) => s[k]();
check('a number', ofNumber(number * 2, plus), 7);
check('some text', ofText('x' + text, shout), 'XABC!');

class Point { constructor(n) { this.n = n; } }
const point = new Point(number);
check('an instance', point[told](), 'told 3');
const found = [];
for (const k in point) found.push(k);
check('for in', found.join(), 'n,told');

if (failed) throw new Error(failed + ' failed');
