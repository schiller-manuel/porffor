// variables that hold 58, 60, 88 and 108 kinds of objects, expressions and lists, as the rules of a grammar do
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Rule { constructor(pattern, alias) { this.pattern = pattern; this.alias = alias; } match(text) { return this.pattern.test(text) ? this.alias : ''; } }
class Pair extends Rule { constructor(pattern, alias, close) { super(pattern, alias); this.close = close; } match(text) { return super.match(text) + this.close; } }
const fewer = {
  comment: /#.*/, string: { pattern: /"[^"]*"/, greedy: true }, url: { pattern: /url/, inside: { scheme: /^\w+/ } }, number: { pattern: /\d+/ }, tag: { pattern: /<\w+/, inside: { name: /\w+/, open: { pattern: /</, alias: 'punctuation' } } },
  keyword: { pattern: /if|else/, alias: 'word' }, list: [ /x/, { pattern: /y/, alias: 'z' } ], one: { a: 1 }, two: { a: 1, b: 2 }, three: { a: 1, b: 2, c: 3 }, four: { b: 2 }, five: { b: 2, a: 1 }, six: { c: 3 }, seven: { c: 3, a: 1 }, eight: { c: 3, b: 2, a: 1 },
  t1: { pattern: 'text' }, t2: { pattern: 'text', alias: 5 }, t3: { pattern: null, alias: 'none' }, t4: { alias: 'only' }, t5: { alias: null }, t6: { pattern: 0 }, t7: { pattern: undefined, a: 2 }, t8: {}, t9: { length: 7 }, t10: { size: 1, pattern: /s/y },
  f1: { match(text) { return text + this.n; }, n: 1 }, f2: { match: text => text.length }, f3: { match(text) { return typeof this.pattern + text; } }, f4: { n: 2, get pattern() { return this.n > 1 ? /two/ : null; } }, f5: { pattern: /5/, match(text) { this.alias = text; return 5; } },
  r1: /r1/g, r2: /r2/i, r3: /r3/, m1: new Rule(/m/, 'made'), m2: new Pair(/<p/, 'pair', '>'), m3: new Pair(/q/, null, 0), g1: { deep: { deeper: { deepest: 1 } } }, g2: { deep: { deeper: 2 } }, g3: { deep: 3 }, g4: { deep: [ 4 ] },
  l1: [], l2: [ 1, 2 ], l3: [ 'a' ], l4: [ [ 1 ], [ 2 ] ], u1: { pattern: /u/, u: true }, u2: { pattern: /u/, v: false }, u3: { pattern: /u/, w: 0.5 }, u4: { pattern: /u/, x: -0 }, u5: { pattern: /u/, y: NaN }, u6: { pattern: /u/, z: 'z' },
  k1: { k: 1 }, k2: { k: 'k' }, k3: { k: true }, k4: { k: null }, k5: { k: 1.5 }, k6: { k: [] }, k7: { k: {} }, k8: { k: () => 8 }
};
const more = { ...fewer };
for (const [ i, x ] of [ { p0: 0 }, { p1: 0 }, { p2: 0 }, { p3: 0 }, { p4: 0 }, { p5: 0 }, { p6: 0 }, { p7: 0 }, { p8: 0 }, { p9: 0 }, { q0: '' }, { q1: '' }, { q2: '' }, { q3: '' }, { q4: '' }, { q5: '' }, { q6: '' }, { q7: '' }, { q8: '' }, { q9: '' },
  { p0: 0, alias: 'p' }, { p1: 0, alias: 'p' }, { p2: 0, alias: 'p' }, { p3: 0, alias: 'p' }, { p4: 0, alias: 'p' }, { p5: 0, alias: 'p' }, { p6: 0, alias: 'p' }, { p7: 0, alias: 'p' }, { p8: 0, alias: 'p' }, { p9: 0, alias: 'p' } ].entries()) more['more' + i] = x;
const use = (rules, name, text) => {
  const rule = rules[name], pattern = rule.pattern || rule, seen = [];
  seen.push(typeof pattern, pattern === rule, 'pattern' in rule);
  if (pattern instanceof RegExp) { pattern.lastIndex = 0; seen.push(pattern.test(text), pattern.source); }
  seen.push(rule.alias ?? 'no alias', rule.length ?? 'no length', rule.a, rule.b, rule.k === null ? 'null' : typeof rule.k);
  if (typeof rule.match === 'function') seen.push(rule.match(text));
  if (Array.isArray(rule)) for (const x of rule) seen.push(typeof x, x.pattern?.source ?? x.source ?? 'no source');
  if (rule.inside) for (const key in rule.inside) seen.push(key, (rule.inside[key].pattern || rule.inside[key]).source, rule.inside[key].alias);
  rule.used = (rule.used ?? 0) + 1;
  return seen.map(String).join();
};
for (const name in fewer) say(name, use(fewer, name, '<p "if" 5 m url'));
for (const name in more) use(more, name, 'r1 r2 u');
say(Object.values(fewer).map(x => x.used).join(''), Object.values(more).map(x => x.used).join(''));
// in a variable of its own that is written, with values nobody knows between them
const walk = rules => {
  let last = null, sum = 0;
  for (const rule of rules) {
    if (last?.alias && !rule.alias) rule.alias = last.alias;
    sum += (rule.a ?? 0) + (rule.b ?? 0) + (rule.p5 ?? 0.5) + (rule.length | 0);
    last = rule;
  }
  return sum + ' ' + rules.map(x => x.alias ?? '-').join(' ');
};
say(walk(Object.values(more)));
say(walk([ ...Object.values(fewer), JSON.parse('{ "a": 5, "alias": "parsed" }'), ...JSON.parse('[ [ 1, 2, 3 ], { "b": 7 } ]') ]));
const made = n => [
  { a0: n }, { a1: n }, { a2: n }, { a3: n }, { a4: n }, { a5: n }, { a6: n }, { a7: n }, { a8: n }, { a9: n }, { b0: n, a: 1 }, { b1: n, a: 1 }, { b2: n, a: 1 }, { b3: n, a: 1 }, { b4: n, a: 1 }, { b5: n, a: 1 }, { b6: n, a: 1 }, { b7: n, a: 1 }, { b8: n, a: 1 }, { b9: n, a: 1 },
  { c0: n, b: 'b' }, { c1: n, b: 'b' }, { c2: n, b: 'b' }, { c3: n, b: 'b' }, { c4: n, b: 'b' }, { c5: n, b: 'b' }, { c6: n, b: 'b' }, { c7: n, b: 'b' }, { c8: n, b: 'b' }, { c9: n, b: 'b' }, { d0: n, f: x => x + n }, { d1: n, f: x => x * n }, { d2: n, f: x => x - n }, { d3: n, f() { return this.d3; } },
  { e0: n, a: 1, b: 2 }, { e1: n, a: 1, b: 2 }, { e2: n, a: 1, b: 2 }, { e3: n, a: 1, b: 2 }, { e4: n, a: 1, b: 2 }, { e5: n, a: 1, b: 2 }, { e6: n, a: 1, b: 2 }, { e7: n, a: 1, b: 2 }, { e8: n, a: 1, b: 2 }, { e9: n, a: 1, b: 2 }, { g0: [ n ] }, { g1: [ n ] }, { g2: [ n ] }, { g3: [ n ] },
  { h0: null, a: n }, { h1: null, a: n }, { h2: null, a: n }, { h3: null, a: n }, { h4: null, a: n }, { h5: null, a: n }, { i0: n / 2 }, { i1: n / 2 }, { i2: n / 2 }, { i3: n / 2 }, new Rule(/i4/, n), new Pair(/i5/, n, n)
];
for (const n of [ 1, 2.5, 'n' ]) say(made(n).map(o => `${o.a}${o.b}${o.f?.(3) ?? ''}${o.g2 ?? ''}${o.i3 ?? ''}${o.close ?? ''}`).join(' '), made(n).findIndex(o => o.e4 === n), made(n).filter(o => 'c7' in o).length);
const most = n => [
  { j0: n }, { j1: n }, { j2: n }, { j3: n }, { j4: n }, { j5: n }, { j6: n }, { j7: n }, { j8: n }, { j9: n }, { j10: n }, { j11: n }, { j12: n }, { j13: n }, { j14: n }, { j15: n }, { j16: n }, { j17: n },
  { k0: n, a: 1 }, { k1: n, a: 1 }, { k2: n, a: 1 }, { k3: n, a: 1 }, { k4: n, a: 1 }, { k5: n, a: 1 }, { k6: n, a: 1 }, { k7: n, a: 1 }, { k8: n, a: 1 }, { k9: n, a: 1 }, { k10: n, a: 1 }, { k11: n, a: 1 }, { k12: n, a: 1 }, { k13: n, a: 1 }, { k14: n, a: 1 }, { k15: n, a: 1 }, { k16: n, a: 1 }, { k17: n, a: 1 },
  { l0: n, b: 'b' }, { l1: n, b: 'b' }, { l2: n, b: 'b' }, { l3: n, b: 'b' }, { l4: n, b: 'b' }, { l5: n, b: 'b' }, { l6: n, b: 'b' }, { l7: n, b: 'b' }, { l8: n, b: 'b' }, { l9: n, b: 'b' }, { l10: n, b: 'b' }, { l11: n, b: 'b' }, { l12: n, b: 'b' }, { l13: n, b: 'b' }, { l14: n, b: 'b' }, { l15: n, b: 'b' }, { l16: n, b: 'b' }, { l17: n, b: 'b' },
  { m0: n, a: n, b: 2 }, { m1: n, a: n, b: 2 }, { m2: n, a: n, b: 2 }, { m3: n, a: n, b: 2 }, { m4: n, a: n, b: 2 }, { m5: n, a: n, b: 2 }, { m6: n, a: n, b: 2 }, { m7: n, a: n, b: 2 }, { m8: n, a: n, b: 2 }, { m9: n, a: n, b: 2 }, { m10: n, a: n, b: 2 }, { m11: n, a: n, b: 2 }, { m12: n, a: n, b: 2 }, { m13: n, a: n, b: 2 }, { m14: n, a: n, b: 2 }, { m15: n, a: n, b: 2 }, { m16: n, a: n, b: 2 }, { m17: n, a: n, b: 2 },
  { o0: n, length: 3 }, { o1: n, length: 3 }, { o2: n, length: 3 }, { o3: n, length: 3 }, { o4: n, length: 3 }, { o5: n, length: 3 }, { o6: n, length: 3 }, { o7: n, length: 3 }, { o8: n, length: 3 }, { o9: n, length: 3 }, { o10: n, length: 3 }, { o11: n, length: 3 }, { o12: n, length: 3 }, { o13: n, length: 3 }, { o14: n, length: 3 }, { o15: n, length: 3 }, { o16: n, length: 3 }, { o17: n, length: 3 },
  { q0: n, alias: 'q' }, { q1: n, alias: 'q' }, { q2: n, alias: 'q' }, { q3: n, alias: 'q' }, { q4: n, alias: 'q' }, { q5: n, alias: 'q' }, { q6: n, alias: 'q' }, { q7: n, alias: 'q' }, { q8: n, alias: 'q' }, { q9: n, alias: 'q' }, { q10: n, alias: 'q' }, { q11: n, alias: 'q' }, { q12: n, alias: 'q' }, { q13: n, alias: 'q' }, { q14: n, alias: 'q' }, { q15: n, alias: 'q' }, { q16: n, alias: 'q' }, { q17: n, alias: 'q' }
];
for (const n of Date.now() > 0 ? [ 1, 'n' ] : [ 7 ]) say(most(n).map(o => `${o.a}${o.b}${o.length ?? ''}${o.l3 ?? ''}${'q9' in o ? o.alias : ''}`).join(' '), most(n).findIndex(o => o.m4 === n));

const want = [
  'comment object,true,false,false,#.*,no alias,no length,undefined,undefined,undefined',
  'string object,false,true,true,"[^"]*",no alias,no length,undefined,undefined,undefined',
  'url object,false,true,true,url,no alias,no length,undefined,undefined,undefined,scheme,^\\w+,undefined',
  'number object,false,true,true,\\d+,no alias,no length,undefined,undefined,undefined',
  'tag object,false,true,true,<\\w+,no alias,no length,undefined,undefined,undefined,name,\\w+,undefined,open,<,punctuation',
  'keyword object,false,true,true,if|else,word,no length,undefined,undefined,undefined',
  'list object,true,false,no alias,2,undefined,undefined,undefined,object,x,object,y',
  'one object,true,false,no alias,no length,1,undefined,undefined',
  'two object,true,false,no alias,no length,1,2,undefined',
  'three object,true,false,no alias,no length,1,2,undefined',
  'four object,true,false,no alias,no length,undefined,2,undefined',
  'five object,true,false,no alias,no length,1,2,undefined',
  'six object,true,false,no alias,no length,undefined,undefined,undefined',
  'seven object,true,false,no alias,no length,1,undefined,undefined',
  'eight object,true,false,no alias,no length,1,2,undefined',
  't1 string,false,true,no alias,no length,undefined,undefined,undefined',
  't2 string,false,true,5,no length,undefined,undefined,undefined',
  't3 object,true,true,none,no length,undefined,undefined,undefined',
  't4 object,true,false,only,no length,undefined,undefined,undefined',
  't5 object,true,false,no alias,no length,undefined,undefined,undefined',
  't6 object,true,true,no alias,no length,undefined,undefined,undefined',
  't7 object,true,true,no alias,no length,2,undefined,undefined',
  't8 object,true,false,no alias,no length,undefined,undefined,undefined',
  't9 object,true,false,no alias,7,undefined,undefined,undefined',
  't10 object,false,true,false,s,no alias,no length,undefined,undefined,undefined',
  'f1 object,true,false,no alias,no length,undefined,undefined,undefined,<p "if" 5 m url1',
  'f2 object,true,false,no alias,no length,undefined,undefined,undefined,15',
  'f3 object,true,false,no alias,no length,undefined,undefined,undefined,undefined<p "if" 5 m url',
  'f4 object,false,true,false,two,no alias,no length,undefined,undefined,undefined',
  'f5 object,false,true,true,5,no alias,no length,undefined,undefined,undefined,5',
  'r1 object,true,false,false,r1,no alias,no length,undefined,undefined,undefined',
  'r2 object,true,false,false,r2,no alias,no length,undefined,undefined,undefined',
  'r3 object,true,false,false,r3,no alias,no length,undefined,undefined,undefined',
  'm1 object,false,true,true,m,made,no length,undefined,undefined,undefined,made',
  'm2 object,false,true,true,<p,pair,no length,undefined,undefined,undefined,pair>',
  'm3 object,false,true,false,q,no alias,no length,undefined,undefined,undefined,0',
  'g1 object,true,false,no alias,no length,undefined,undefined,undefined',
  'g2 object,true,false,no alias,no length,undefined,undefined,undefined',
  'g3 object,true,false,no alias,no length,undefined,undefined,undefined',
  'g4 object,true,false,no alias,no length,undefined,undefined,undefined',
  'l1 object,true,false,no alias,0,undefined,undefined,undefined',
  'l2 object,true,false,no alias,2,undefined,undefined,undefined,number,no source,number,no source',
  'l3 object,true,false,no alias,1,undefined,undefined,undefined,string,no source',
  'l4 object,true,false,no alias,2,undefined,undefined,undefined,object,no source,object,no source',
  'u1 object,false,true,true,u,no alias,no length,undefined,undefined,undefined',
  'u2 object,false,true,true,u,no alias,no length,undefined,undefined,undefined',
  'u3 object,false,true,true,u,no alias,no length,undefined,undefined,undefined',
  'u4 object,false,true,true,u,no alias,no length,undefined,undefined,undefined',
  'u5 object,false,true,true,u,no alias,no length,undefined,undefined,undefined',
  'u6 object,false,true,true,u,no alias,no length,undefined,undefined,undefined',
  'k1 object,true,false,no alias,no length,undefined,undefined,number',
  'k2 object,true,false,no alias,no length,undefined,undefined,string',
  'k3 object,true,false,no alias,no length,undefined,undefined,boolean',
  'k4 object,true,false,no alias,no length,undefined,undefined,null',
  'k5 object,true,false,no alias,no length,undefined,undefined,number',
  'k6 object,true,false,no alias,no length,undefined,undefined,object',
  'k7 object,true,false,no alias,no length,undefined,undefined,object',
  'k8 object,true,false,no alias,no length,undefined,undefined,function',
  '2222222222222222222222222222222222222222222222222222222222 2222222222222222222222222222222222222222222222222222222222111111111111111111111111111111',
  '75 - - - - - word word word word word word word word word word word 5 none only only only only only only only only only only only r1 r2 u r1 r2 u r1 r2 u r1 r2 u made pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair p p p p p p p p p p',
  '77.5 - - - - - word word word word word word word word word word word 5 none only only only only only only only only only only only r1 r2 u r1 r2 u r1 r2 u r1 r2 u made pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair pair parsed parsed parsed',
  'undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedundefined4 undefinedundefined3 undefinedundefined2 undefinedundefined1 12 12 12 12 12 12 12 12 12 12 undefinedundefined undefinedundefined undefinedundefined1 undefinedundefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined0.5 undefinedundefined undefinedundefined1 38 1',
  'undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedundefined5.5 undefinedundefined7.5 undefinedundefined0.5 undefinedundefined2.5 12 12 12 12 12 12 12 12 12 12 undefinedundefined undefinedundefined undefinedundefined2.5 undefinedundefined 2.5undefined 2.5undefined 2.5undefined 2.5undefined 2.5undefined 2.5undefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined1.25 undefinedundefined undefinedundefined2.5 38 1',
  'undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedundefined3n undefinedundefinedNaN undefinedundefinedNaN undefinedundefinedn 12 12 12 12 12 12 12 12 12 12 undefinedundefined undefinedundefined undefinedundefinedn undefinedundefined nundefined nundefined nundefined nundefined nundefined nundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefinedNaN undefinedundefined undefinedundefinedn 38 1',
  'undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined undefinedb undefinedb undefinedb undefinedb1 undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefinedq undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined 58',
  'undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined 1undefined undefinedb undefinedb undefinedb undefinedbn undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb undefinedb n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 n2 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined3 undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefinedq undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined undefinedundefined 58'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
