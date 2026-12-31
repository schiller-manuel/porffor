// what names nobody knows give of the language's own objects, and what is done with it
const later = process.argv.length > 100;
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}:\n${actual}, not\n${expected}`); };
const names = JSON.parse(later ? '1' : '["prototype","MAX_SAFE_INTEGER","length","nothing","EPSILON"]');
const of = (o, k) => o == null ? undefined : o[k];
const tried = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const known = { MAX_SAFE_INTEGER: 1, length: 'five', nothing: null };
const kinds = [ Number, String, Boolean, known ];
const each = f => kinds.map(o => names.map(n => f(of(o, n))).join()).join(' | ');

check(each(v => v < 5), 'true,false,true,false,true | true,false,true,false,false | true,false,true,false,false | false,true,false,true,false', 'less');
check(each(v => v + 1), '1,9007199254740992,2,NaN,1.0000000000000002 | 1,NaN,2,NaN,NaN | 1,NaN,2,NaN,NaN | NaN,2,five1,1,NaN', 'added');
check(each(v => `${v}`), '0,9007199254740991,1,undefined,2.220446049250313e-16 | ,undefined,1,undefined,undefined | false,undefined,1,undefined,undefined | undefined,1,five,null,undefined', 'as texts');
check(JSON.stringify([ Number, String, known ].map(o => names.slice(1).map(n => of(o, n)))), '[[9007199254740991,1,null,2.220446049250313e-16],[null,1,null,null],[1,"five",null,null]]', 'as JSON');
check(kinds.map(o => names.map(n => n in o).join()).join(' | '), 'true,true,true,false,true | true,false,true,false,false | true,false,true,false,false | false,true,true,true,false', 'in');

const more = [ Symbol, BigInt, Date, Map ];
check(more.map(o => tried(() => of(o, names[0]) < 5)).join(), 'TypeError,TypeError,TypeError,false', 'without a value');
check([ Number, String, Boolean ].map(o => tried(() => Object.create(of(o, names[0])) < 5)).join(), 'TypeError,TypeError,TypeError', 'one made from it');
check([ [ Number, 5 ], [ String, 'a' ], [ Boolean, true ] ].map(([ o, v ]) => {
  const { valueOf, toString } = of(o, names[0]);
  return [ v, Object(v), 1n, {}, undefined ].map(x => tried(() => valueOf.call(x) + toString.call(x)));
}).join(' | '), '55,55,TypeError,TypeError,TypeError | aa,aa,TypeError,TypeError,TypeError | 1true,1true,TypeError,TypeError,TypeError'.replace(/1true/g, 'truetrue'), 'their methods');
check([ 2, 37, 1 ].map(r => tried(() => of(Number, names[0]).toString.call(5, r))).join(), '101,RangeError,RangeError', 'radix');
let asked = 0;
check(tried(() => of(Number, names[0]).toString.call(5, { valueOf() { asked++; return 2; } })) + asked, '1011', 'a radix that is asked for');

const things = [ Number, Math, of(Map, names[0]), { a: of(Math, 'nothing'), b: of(String, names[2]) } ];
check(JSON.stringify(things), '[null,{},{},{"b":1}]', 'all of them as JSON');
Math.more = things[3];
Number.more = 1;
check(JSON.stringify(things.slice(0, 2)), '[null,{"more":{"b":1}}]', 'with something added');
check(`${of(Number, later ? 'x' : 'more')} ${(later ? 'x' : 'more') in Number} ${(later ? 'x' : 'more') in String}`, '1 true false', 'what was added');
Function.prototype.toJSON = function () { return this.name; };
check(JSON.stringify([ 5, of(things, 0), of(Map, [ 'x', 'groupBy' ][later ? 0 : 1]) ]), '[5,"Number","groupBy"]', 'with a toJSON');
Number.prototype.valueOf = () => 7;
check(tried(() => of(Number, names[0]) < 7) + tried(() => of(Number, names[0]) < 8), 'falsetrue', 'with another valueOf');
