// a call whose result type is known at compile time, in every place an expression can be
const num = x => x * 2.5;
const int = x => (x * 3) | 0;
const uint = x => (x * 3) >>> 0;
const bool = x => x > 1;
const str = x => 'v' + (x | 0);
const undef = () => {};
const nul = () => null;
const nan = () => NaN;
const neg = () => -0;
const fns = [ num, int, uint, bool, str, undef, nul, nan, neg ];
const show = x => typeof x === 'symbol' ? x.toString() : typeof x === 'function' ? 'fn' : Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x);
const out = [];
const log = (name, ...v) => out.push(name + ': ' + v.map(show).join(' | '));
const trap = f => { try { return f(); } catch (e) { return e instanceof Error ? e.name : 'thrown ' + show(e); } };

const k = { x: 1 };

function thrower(which) {
  switch (which) {
    case 0: throw num(2);
    case 1: throw int(2);
    case 2: throw uint(2);
    case 3: throw bool(2);
    case 4: throw str(2);
    case 5: throw undef();
    case 6: throw nul();
    case 7: throw nan();
    case 8: throw neg();
  }
}
for (let i = 0; i < 9; i++) log('throw ' + i, trap(() => thrower(i)));

function sw(v) {
  const r = [];
  switch (v) { case num(2): r.push('num'); break; case int(3): r.push('int'); break; case bool(2): r.push('bool'); break; case str(1): r.push('str'); break; case undef(): r.push('undef'); break; case nul(): r.push('nul'); break; case neg(): r.push('neg'); break; default: r.push('none'); }
  switch (num(2)) { case v: r.push('A'); break; default: r.push('B'); }
  switch (bool(2)) { case v: r.push('C'); break; default: r.push('D'); }
  switch (undef()) { case v: r.push('E'); break; default: r.push('F'); }
  return r.join('');
}
for (const v of [ 5, 9, true, 'v1', undefined, null, 0, -0, NaN, false, '5' ]) log('switch', v, sw(v));

const lit = [ num(1), int(1), uint(1), bool(1), str(1), undef(), nul(), nan(), neg() ];
log('array', lit, lit.length, lit[4], Object.is(lit[8], -0));
const obj = { a: num(1), b: int(1), c: bool(1), d: str(1), e: undef(), f: nul(), g: nan(), h: neg(), [num(2)]: 'k1', [int(2)]: 'k2', [bool(2)]: 'k3', [str(2)]: 'k4', [undef()]: 'k5', [nul()]: 'k6', [nan()]: 'k7', [neg()]: 'k8' };
log('object', obj, Object.keys(obj).join());
log('spread object', { ...num(1), ...bool(1), ...str(1), ...undef(), ...nul() });
log('spread array', trap(() => [ ...num(1) ]), trap(() => [ ...str(1) ].join()), trap(() => [ ...undef() ]), trap(() => [ ...nul() ]), trap(() => [ ...bool(1) ]));
log('spread call', trap(() => Math.max(...num(1))), trap(() => String(...str(1))), trap(() => fns.concat(...undef())));
log('template', `${num(1)}${int(1)}${bool(1)}${str(1)}${undef()}${nul()}${nan()}${neg()}`);
const tag = (s, ...v) => v.map(show).join('/');
log('tag', tag`${num(1)}${int(1)}${bool(1)}${str(1)}${undef()}${nul()}${nan()}${neg()}`);
log('cond', num(1) ? 1 : 2, int(0) ? 1 : 2, bool(0) ? 1 : 2, str(0) ? 1 : 2, undef() ? 1 : 2, nul() ? 1 : 2, nan() ? 1 : 2, neg() ? 1 : 2);
log('and', num(1) && 'x', num(0) && 'x', bool(0) && 'x', undef() && 'x', nul() && 'x', nan() && 'x', neg() && 'x', str(1) && 'x', 'x' && num(1), 'x' && bool(1), 'x' && undef());
log('or', num(1) || 'x', num(0) || 'x', bool(0) || 'x', undef() || 'x', nul() || 'x', nan() || 'x', neg() || 'x', str(1) || 'x', '' || num(1), '' || bool(1), 0 || undef());
log('nullish', num(0) ?? 'x', bool(0) ?? 'x', undef() ?? 'x', nul() ?? 'x', nan() ?? 'x', null ?? num(1), undefined ?? bool(1), null ?? nul());
log('not', !num(1), !num(0), !bool(1), !undef(), !nul(), !nan(), !str(1));
log('unary', -num(1), +bool(2), ~int(2), -str(1), +undef(), +nul(), -neg(), ~nan(), ~str(1));
log('typeof', typeof num(1), typeof int(1), typeof bool(1), typeof str(1), typeof undef(), typeof nul(), typeof nan());
log('void', void num(1), (num(1), int(1)), (undef(), bool(2)), delete num(1), delete undef());
log('member', num(1).toFixed(1), num(1).x, int(1)['toString'](), bool(1).toString(), str(1).length, str(1)[0], trap(() => undef().x), trap(() => nul().x), num(1)?.x, undef()?.x, nul()?.x.y.z, undef()?.(), str(1)?.length);
log('call', trap(() => num(1)()), trap(() => bool(1)()), trap(() => undef()()), trap(() => str(1)()), trap(() => new (num(1))()), trap(() => new (undef())()), trap(() => new (str(1))()));
log('index', [ 1, 2, 3, 4, 5, 6 ][int(1)], [ 1, 2, 3 ][num(1)], 'abcdef'[int(1)], [ 1 ][bool(1)], [ 1 ][undef()], { null: 7 }[nul()], { NaN: 8 }[nan()], [ 9 ][neg()], { v1: 3 }[str(1)]);
log('in', num(2) in { 5: 1 }, str(1) in { v1: 1 }, undef() in { undefined: 1 }, bool(1) in { false: 1 }, trap(() => 'a' in undef()));
log('instanceof', num(1) instanceof Object, undef() instanceof Object, trap(() => k instanceof num(1)), trap(() => k instanceof undef()));
let a = 1, b = '1', c, d = null, e = [ 1 ];
a += num(1); b += num(1); c += num(1); d += num(1); e += num(1);
log('assign +=', a, b, c, d, e);
a = 1; b = '1'; c = undefined; d = null; e = [ 1 ];
a += str(1); b += bool(1); c += undef(); d += nul(); e += nan();
log('assign +=', a, b, c, d, e);
a = 1; b = 0; c = undefined; d = null; e = '';
a &&= num(1); b ||= bool(2); c ??= int(1); d ??= undef(); e ||= nul();
log('assign logical', a, b, c, d, e);
a = 7; b = '9'; c = true;
a -= num(1); b *= int(1); c <<= int(1);
log('assign ops', a, b, c, 7 ** int(1), 7 % num(1), num(3) % 2, '3' * bool(2), int(3) / 0, num(1) - undef(), nul() + nul(), undef() + 1, bool(1) + bool(2), str(1) + nul(), num(1) + str(1), nan() + '');
const holder = { set s(v) { log('setter', v); }, get g() { return num(1); }, get h() { return undef(); } };
holder.s = num(1); holder.s = bool(1); holder.s = undef(); holder.s = nul(); holder.s = neg(); holder['s'] = str(1); holder[str(5)] = num(5); holder[num(5)] = bool(5);
log('holder', holder.g, holder.h, holder.v5, holder[12.5]);
const dflt = (p = num(1), q = bool(1), r = undef(), s = nul(), { t = str(1), u = neg() } = {}, [ v = nan() ] = []) => [ p, q, r, s, t, Object.is(u, -0), String(v) ];
log('defaults', dflt(), dflt(undefined, undefined, 1, 2, { t: 3 }, [ 4 ]));
const { p1 = num(1), p2 = bool(1), ...rest } = { p3: num(3), p4: undef(), p5: nul() };
const [ q1 = num(1), q2 = str(1), ...q3 ] = [ undef(), nul(), nan(), neg() ];
log('destructuring', p1, p2, rest, q1, q2, q3, trap(() => { const { x } = undef(); }), trap(() => { const [ x ] = num(1); }), trap(() => { const { x } = nul(); }));
({ a, b = num(9) } = { a: bool(1) }); [ c, d = undef() ] = [ num(4) ];
log('assign pattern', a, b, c, d);

class A {
  f = num(1); g = bool(1); h = undef(); i = nul(); #p = num(3); static s = num(4); static t = neg(); static #q = bool(5); [str(9)] = 9; static [num(3)] = str(7);
  get p() { return this.#p; } set p(v) { this.#p = int(v); } add() { this.#p += num(1); this.#p++; return this.#p; } static q() { return A.#q; }
  has(x) { return trap(() => #p in x); }
  constructor(v) { this.v = num(v); this['w'] = bool(v); if (v === 3) return num(3); if (v === 4) return undef(); if (v === 5) return obj; }
}
class B extends A { constructor(v) { super(num(v)); this.z = str(v); super.y = num(6); if (v === 4) return undef(); if (v === 5) return obj; } m() { return super.p + num(1); } }
class C extends A { constructor(v) { super(v); if (v === 7) return num(7); } }
const inst = new A(1), b1 = new B(1);
log('class', inst, inst.p, (inst.p = 5, inst.p), inst.add(), A.s, Object.is(A.t, -0), A.q(), A[7.5], inst.has(num(1)), inst.has(inst), b1, b1.m(), new A(3), new A(4), new A(5) === obj, new B(4), new B(5) === obj, trap(() => new C(7)));
log('extends', trap(() => class extends num(1) {}), trap(() => class extends undef() {}), typeof class extends nul() {});
function oldCtor(v) { this.a = num(v); if (v === 2) return num(2); if (v === 3) return nul(); }
log('function ctor', new oldCtor(1), new oldCtor(2), new oldCtor(3));

function* gen() { const a = yield num(1); log('sent', a); const b = yield bool(2); log('sent', b); yield undef(); yield nul(); yield neg(); try { yield* num(1); } catch (e) { log('yield*', e.name); } yield* str(4); return num(7); }
const it = gen(); log('gen', it.next(num(9)), it.next(num(3)), it.next(undef()), it.next(), it.next(), it.next(), it.next(), it.next(), it.next(), it.next());
log('gen throw', trap(() => { const i = gen(); i.next(); i.throw(num(5)); }), gen().return(num(5)), gen().return(undef()));
log('for of', trap(() => { for (const x of num(1)); }), trap(() => { let r = ''; for (const x of str(12)) r += x; return r; }), trap(() => { for (const x of undef()); }));
log('for in', (() => { let r = ''; for (const x in num(1)) r += x; for (const x in str(12)) r += x; for (const x in undef()) r += x; for (const x in nul()) r += x; for (const x in bool(1)) r += x; return r; })());
let loops = 0; for (let i = num(0); bool(3 - i); i += num(0.4)) loops++; while (int(loops--)) if (loops < -5) break; do loops++; while (undef());
log('loops', loops);
log('callbacks', [ 1, 2, 3 ].map(num), [ 1, 2, 3 ].map(bool), [ 1, 2, 3 ].filter(bool), [ 1, 2, 3 ].map(undef), [ 3, 1, 2 ].sort(() => num(-1)), [ 1, 2, 3 ].reduce(() => num(3)), [ 1, 2 ].map(neg).map(x => Object.is(x, -0)), [ 1, 2, 3 ].some(num), [ 1, 2 ].every(undef), [ 1, 2, 3 ].find(bool), 'abc'.replace(/b/, num), 'abc'.replace('b', undef), JSON.stringify({ a: 1, b: { toJSON: () => num(4) } }), Array.from({ length: 3 }, (_, i) => bool(i)));
log('reflect', Reflect.apply(num, null, [ num(1) ]), num.call(null, int(1)), bool.apply(null, [ int(1) ]), num.bind(null, int(2))(), Reflect.construct(oldCtor, [ num(1) ]));
const m = new Map([ [ num(1), bool(1) ], [ undef(), nul() ], [ nan(), num(2) ] ]); m.set(neg(), str(1)); const s = new Set([ num(1), num(1), nan(), nan(), neg(), 0 ]);
log('map', m.get(2.5), m.get(undefined), m.get(NaN), m.get(0), m.size, s.size, [ ...m.keys() ].map(show).join(), [ ...s ].map(show).join());
const px = new Proxy({}, { get: (t, k) => num(1), has: () => num(1), set: () => num(1), deleteProperty: () => bool(2), ownKeys: () => [ str(1) ] });
log('proxy', px.a, 'z' in px, (px.q = num(3)), delete px.x);
const toPrim = { [Symbol.toPrimitive]: h => num(4) }, valOf = { valueOf: () => num(4) }, toStr = { toString: () => str(4) };
log('primitive', toPrim + 1, `${toPrim}`, valOf * 2, `${toStr}`, toPrim > 3, [ 1, 2 ][{ valueOf: () => 0, toString: () => int(0) }]);
label: { if (num(1)) break label; log('not here'); }
const iife = (() => num(1))(), iife2 = (function () { return bool(1); })(), iife3 = ((x) => { return undef(x); })(1);
log('iife', iife, iife2, iife3);
let cap = num(1), cap2 = bool(1), cap3 = undef(); const readCap = () => [ cap, cap2, cap3 ]; const setCap = () => { cap = str(1); cap2 = num(2); cap3 = nan(); };
log('captured', readCap()); setCap(); log('captured', readCap());
(function () { arguments[0] = num(8); arguments[1] = undef(); log('arguments', arguments[0], arguments[1], arguments.length); })(num(1), bool(1), str(1));
const eq = [ num(2) == 5, num(2) === 5, bool(2) == 1, undef() == null, undef() === null, nul() == undef(), nan() == nan(), neg() === 0, str(1) == 'v1', num(2) != '5', num(2) < str(1), undef() < 1, nul() >= 0, bool(1) < bool(2), num(1) == bool(1) ];
log('compare', eq.join());

(async () => {
  log('await', await num(1), await int(1), await bool(1), await str(1), await undef(), await nul(), Object.is(await neg(), -0), String(await nan()));
  const af = async w => { if (w === 0) return num(1); if (w === 1) return bool(1); if (w === 2) return undef(); if (w === 3) throw num(9); if (w === 4) throw undef(); return neg(); };
  for (let i = 0; i < 6; i++) await af(i).then(v => log('async ' + i, v), e => log('async throw ' + i, e));
  async function* ag() { yield num(1); const r = yield bool(1); log('ag sent', r); yield undef(); return num(3); }
  const g = ag(); log('ag', await g.next(), await g.next(num(6)), await g.next(), await g.next(), await g.next());
  for await (const x of [ num(1), bool(1), undef() ]) log('for await', x);
  await Promise.resolve(num(1)).then(num).then(bool).then(v => log('then', v));
  await Promise.reject(num(1)).catch(e => log('reject', e)).finally(num);
  await new Promise(r => r(num(1))).then(v => log('new Promise', v)); await new Promise((_, r) => r(undef())).catch(v => log('new Promise reject', v));
  await Promise.all([ num(1), bool(1), undef() ]).then(v => log('all', v)); await Promise.race([ num(1) ]).then(v => log('race', v)); await Promise.any([ num(1) ]).then(v => log('any', v));
  await Promise.allSettled([ num(1), Promise.reject(num(2)) ]).then(v => log('settled', v));
  finish();
})();

const expected = [
  'throw 0: thrown 5',
  'throw 1: thrown 6',
  'throw 2: thrown 6',
  'throw 3: thrown true',
  'throw 4: thrown v2',
  'throw 5: thrown undefined',
  'throw 6: thrown null',
  'throw 7: thrown NaN',
  'throw 8: thrown -0',
  'switch: 5 | numADF',
  'switch: 9 | intBDF',
  'switch: true | boolBCF',
  'switch: v1 | strBDF',
  'switch: undefined | undefBDE',
  'switch: null | nulBDF',
  'switch: 0 | negBDF',
  'switch: -0 | negBDF',
  'switch: NaN | noneBDF',
  'switch: false | noneBDF',
  'switch: 5 | noneBDF',
  'array: [2.5,3,3,false,"v1",null,null,null,0] | 9 | v1 | true',
  'object: {"0":"k8","5":"k1","6":"k2","a":2.5,"b":3,"c":false,"d":"v1","f":null,"g":null,"h":0,"true":"k3","v2":"k4","undefined":"k5","null":"k6","NaN":"k7"} | 0,5,6,a,b,c,d,e,f,g,h,true,v2,undefined,null,NaN',
  'spread object: {"0":"v","1":"1"}',
  'spread array: TypeError | v,1 | TypeError | TypeError | TypeError',
  'spread call: TypeError | v | TypeError',
  'template: 2.53falsev1undefinednullNaN0',
  'tag: 2.5/3/false/v1/undefined/null/NaN/-0',
  'cond: 1 | 2 | 2 | 1 | 2 | 2 | 2 | 2',
  'and: x | 0 | false | undefined | null | NaN | -0 | x | 2.5 | false | undefined',
  'or: 2.5 | x | x | x | x | x | x | v1 | 2.5 | false | undefined',
  'nullish: 0 | false | x | x | NaN | 2.5 | false | null',
  'not: false | true | true | true | true | true | false',
  'unary: -2.5 | 1 | -7 | NaN | NaN | 0 | 0 | -1 | -1',
  'typeof: number | number | boolean | string | undefined | object | number',
  'void: undefined | 3 | true | true | true',
  'member: 2.5 | undefined | 3 | false | 2 | v | TypeError | TypeError | undefined | undefined | undefined | undefined | 2',
  'call: TypeError | TypeError | TypeError | TypeError | TypeError | TypeError | TypeError',
  'index: 4 | undefined | d | undefined | undefined | 7 | 8 | 9 | 3',
  'in: true | true | true | true | TypeError',
  'instanceof: false | false | TypeError | TypeError',
  'assign +=: 3.5 | 12.5 | NaN | 2.5 | 12.5',
  'assign +=: 1v1 | 1false | NaN | 0 | 1NaN',
  'assign logical: 2.5 | true | 3 | undefined | null',
  'assign ops: 4.5 | 27 | 8 | 343 | 2 | 1.5 | 3 | Infinity | NaN | 0 | NaN | 1 | v1null | 2.5v1 | NaN',
  'setter: 2.5',
  'setter: false',
  'setter: undefined',
  'setter: null',
  'setter: -0',
  'setter: v1',
  'holder: 2.5 | undefined | 12.5 | true',
  'defaults: [2.5,false,null,null,"v1",true,"NaN"] | [2.5,false,1,2,3,true,"4"]',
  'destructuring: 2.5 | false | {"p3":7.5,"p5":null} | 2.5 | null | [null,0] | TypeError | TypeError | TypeError',
  'assign pattern: false | 22.5 | 10 | undefined',
  'class: {"f":2.5,"g":false,"i":null,"v9":9,"v":2.5,"w":false} | 7.5 | 15 | 18.5 | 10 | true | true | v7 | TypeError | true | {"f":2.5,"g":false,"i":null,"v9":9,"v":6.25,"w":true,"z":"v1","y":15} | 10 | {"f":2.5,"g":false,"i":null,"v9":9,"v":7.5,"w":true} | {"f":2.5,"g":false,"i":null,"v9":9,"v":10,"w":true} | true | {"f":2.5,"g":false,"i":null,"v9":9,"v":25,"w":true,"z":"v4","y":15} | true | TypeError',
  'extends: TypeError | TypeError | function',
  'function ctor: {"a":2.5} | {"a":5} | {"a":7.5}',
  'sent: 7.5',
  'sent: undefined',
  'yield*: TypeError',
  'gen: {"value":2.5,"done":false} | {"value":true,"done":false} | {"done":false} | {"value":null,"done":false} | {"value":0,"done":false} | {"value":"v","done":false} | {"value":"4","done":false} | {"value":17.5,"done":true} | {"done":true} | {"done":true}',
  'gen throw: thrown 12.5 | {"value":12.5,"done":true} | {"done":true}',
  'for of: TypeError | v12 | TypeError',
  'for in: 012',
  'loops: 0',
  'callbacks: [2.5,5,7.5] | [false,true,true] | [2,3] | [null,null,null] | [2,1,3] | 7.5 | [true,true] | true | false | 2 | aNaNc | aundefinedc | {"a":1,"b":10} | [false,false,true]',
  'reflect: 6.25 | 7.5 | true | 15 | {"a":6.25}',
  'map: false | null | 5 | v1 | 4 | 3 | 2.5,undefined,NaN,0 | 2.5,NaN,0',
  'proxy: 2.5 | true | 7.5 | true',
  'primitive: 11 | 10 | 20 | v4 | true | 1',
  'iife: 2.5 | false | undefined',
  'captured: [2.5,false,null]',
  'captured: ["v1",5,null]',
  'arguments: 20 | undefined | 3',
  'compare: true,true,true,true,false,true,false,true,true,false,false,false,true,true,false',
  'await: 2.5 | 3 | false | v1 | undefined | null | true | NaN',
  'async 0: 2.5',
  'async 1: false',
  'async 2: undefined',
  'async throw 3: 22.5',
  'async throw 4: undefined',
  'async 5: -0',
  'ag sent: undefined',
  'ag: {"value":2.5,"done":false} | {"value":false,"done":false} | {"done":false} | {"value":7.5,"done":true} | {"done":true}',
  'for await: 2.5',
  'for await: false',
  'for await: undefined',
  'then: true',
  'reject: 2.5',
  'new Promise: 2.5',
  'new Promise reject: undefined',
  'all: [2.5,false,null]',
  'race: 2.5',
  'any: 2.5',
  'settled: [{"status":"fulfilled","value":2.5},{"status":"rejected","reason":5}]',
];

function finish() {
  let failed = 0;
  for (let i = 0; i < Math.max(out.length, expected.length); i++) {
    if (out[i] === expected[i]) continue;
    failed++;
    console.log(`line ${i + 1}\n  is     ${out[i]}\n  should ${expected[i]}`);
  }
  if (failed) throw new Error(failed + ' of ' + expected.length + ' lines differ');
  console.log(expected.length + ' lines ok');
}
