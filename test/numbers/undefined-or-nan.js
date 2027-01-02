// NaN calculated from undefined. arithmetic takes both for the same, whatever tells them apart gets the right one
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const P = JSON.parse('[ 0.5, 1.5, 2.5, 7, 0, 1 ]'), far = P[3] | 0, no = P[4] | 0, yes = P[5] | 0;
const nums = () => { const r = []; for (let i = 0; i < 3; i++) r.push(+P[i]); return r; };
const own = nums(), miss = own[far];

// only calculated with
const point = (x, y) => ({ x, y });
const points = [ point(miss, miss * 2), point(miss * 2, miss), point(own[no], own[yes]) ];
const calculated = p => [ p.x * 2, p.y - 1, p.x + p.y, -p.x, +p.y, p.x / p.y, p.x % 2, p.x ** 0, p.y ** 1, p.x | 0, ~p.y, p.x >>> 1, p.x < 1, p.y >= 1, !p.x, p.y ? 1 : 2, p.x == 1, p.y != 1, p.x === 1, p.y !== 1, Math.max(p.x, 1), Math.abs(p.y), isNaN(p.x), Number(p.y), Number.isInteger(p.x), Number.isFinite(p.y) ].join();
check('calculated', points.map(calculated).join('\n'), 'NaN,NaN,NaN,NaN,NaN,NaN,NaN,1,NaN,0,-1,0,false,false,true,2,false,true,false,true,NaN,NaN,true,NaN,false,false\nNaN,NaN,NaN,NaN,NaN,NaN,NaN,1,NaN,0,-1,0,false,false,true,2,false,true,false,true,NaN,NaN,true,NaN,false,false\n1,0.5,2,-0.5,1.5,0.3333333333333333,0.5,1,1.5,0,-2,0,true,true,false,1,false,true,false,true,1,1.5,false,1.5,false,true');
const loop = (a, n) => { let last = a[n], s = 0; for (let i = 0; i < n; i++) { s += last; last = a[i] * last; } return s + ' ' + last; };
check('in a loop', [ loop(nums(), 3), loop(nums(), 2) ].join(), 'NaN NaN,3.75 1.875');

// fields
const f1 = v => ({ v }), l1 = [ f1(miss), f1(miss * 2) ];
check('=== undefined', l1.map(o => o.v === undefined).join(), 'true,false');
const f2 = v => ({ v }), l2 = [ f2(miss), f2(miss * 2) ];
check('!= null', l2.map(o => o.v != null).join(), 'false,true');
const f3 = v => ({ v }), l3 = [ f3(miss), f3(miss * 2) ];
check('??', l3.map(o => (o.v ?? 5) * 2).join(), '10,NaN');
const f4 = v => ({ v }), l4 = [ f4(miss), f4(miss * 2) ];
check('typeof', l4.map(o => typeof o.v).join(), 'undefined,number');
const f5 = v => ({ v }), l5 = [ f5(miss), f5(miss * 2) ];
check('text', l5.map(o => `${o.v}`).join(), 'undefined,NaN');
const f6 = v => ({ v }), l6 = [ f6(miss), f6(miss * 2) ];
check('sum with a text', l6.map(o => 'a' + o.v).join(), 'aundefined,aNaN');
const f7 = v => ({ v }), l7 = [ f7(miss), f7(miss * 2) ];
check('String', l7.map(o => String(o.v)).join(), 'undefined,NaN');
const f8 = v => ({ v }), l8 = [ f8(miss), f8(miss * 2) ];
check('JSON', l8.map(o => JSON.stringify(o)).join(), '{},{"v":null}');
const f9 = v => ({ v }), l9 = [ f9(miss), f9(miss * 2) ];
check('Object.is', l9.map(o => Object.is(o.v, NaN) + ' ' + Object.is(undefined, o.v)).join(), 'false true,true false');
const f10 = v => ({ v }), l10 = [ f10(miss), f10(miss * 2) ];
check('switch', l10.map(o => { switch (o.v) { case 1: return 'one'; case undefined: return 'none'; } return 'other'; }).join(), 'none,other');
const f11 = v => ({ v }), l11 = [ f11(miss), f11(miss * 2) ];
check('each other', l11.map(o => l11.map(p => (o.v === p.v) + ' ' + (o.v == p.v)).join()).join(), 'true true,false false,false false,false false');
const f12 = v => ({ v }), l12 = [ f12(miss), f12(miss * 2) ];
check('itself', l12.map(o => { const { v } = o; return v !== v; }).join(), 'false,true');
const f13 = v => ({ v }), l13 = [ f13(miss), f13(miss * 2) ];
check('Number.isNaN', l13.map(o => Number.isNaN(o.v)).join(), 'false,true');
const f14 = v => ({ v }), l14 = [ f14(miss), f14(miss * 2) ];
check('default', l14.map(({ v = 7 }) => v).join(), '7,NaN');
const f15 = v => ({ v }), l15 = [ f15(miss), f15(miss * 2) ];
check('a key', l15.map(o => ({ undefined: 1, NaN: 2 })[o.v]).join(), '1,2');
const f16 = v => ({ v }), l16 = [ f16(miss), f16(miss * 2) ];
check('Object.values', l16.map(o => Object.values(o).map(String).join()).join(), 'undefined,NaN');
const f17 = v => ({ v }), l17 = [ f17(miss), f17(miss * 2) ];
check('Object.assign', l17.map(o => String(Object.assign({}, o).v)).join(), 'undefined,NaN');
const f20 = v => ({ v }), l20 = [ f20(miss), f20(miss * 2) ];
check('Map', l20.map(o => new Map([ [ NaN, 1 ], [ undefined, 2 ] ]).get(o.v)).join(), '2,1');
const f21 = v => ({ v }), l21 = [ f21(miss), f21(miss * 2) ];
check('Set', l21.map(o => new Set([ o.v ]).has(undefined)).join(), 'true,false');
const f22 = v => ({ v }), l22 = [ f22(miss), f22(miss * 2) ];
check('optional', l22.map(o => o.v?.toFixed(1)).join(), ',NaN');
const f23 = v => ({ v }), l23 = [ f23(miss), f23(miss * 2) ];
check('null and undefined first', l23.map(o => (null == o.v) + ' ' + (undefined != o.v)).join(), 'true false,false true');
let asked = 0;
const f24 = v => ({ v }), l24 = [ f24(miss), f24(miss * 2) ], counts = { valueOf() { asked++; return 1; } };
check('== an object', l24.map(o => (counts == o.v) + ' ' + asked).join(), 'false 0,false 1');
const f25 = v => ({ v }), l25 = [ f25(miss), f25(miss * 2) ], counts2 = { valueOf() { asked++; return 1; } };
check('an object ==', l25.map(o => (o.v == counts2) + ' ' + asked).join(), 'false 1,false 2');
const f26 = v => ({ v }), l26 = [ f26(miss), f26(miss * 2) ];
check('a property of it', l26.map(o => { try { return o.v.constructor === Number; } catch (e) { return e.name; } }).join(), 'TypeError,true');
const f27 = v => ({ v }), l27 = [ f27(miss), f27(miss * 2) ];
check('an element of it', l27.map(o => { try { return String(o.v[far]); } catch (e) { return e.name; } }).join(), 'TypeError,undefined');
const f28 = v => ({ v }), l28 = [ f28(miss), f28(miss * 2) ];
check('an empty pattern', l28.map(o => { try { const {} = o.v; return 'fine'; } catch (e) { return e.name; } }).join(), 'TypeError,fine');
const f29 = v => ({ v }), l29 = [ f29(miss), f29(miss * 2) ];
check('this from a field', l29.map(o => self.call(o.v)).join(), 'true,false');

// what built-ins make of an argument
const f32 = v => ({ v }), l32 = [ f32(miss), f32(miss * 2) ];
check('new Array', l32.map(o => { try { return new Array(o.v).length; } catch (e) { return e.name; } }).join(), '1,RangeError');
const f35 = v => ({ v }), l35 = [ f35(miss), f35(miss * 2) ];
check('Boolean and Symbol', l35.map(o => Boolean(o.v) + String(Symbol(o.v))).join(), 'falseSymbol(),falseSymbol(NaN)');
const f36 = v => ({ v }), l36 = [ f36(miss), f36(miss * 2) ];
const named = { get indexOf() { return Array.prototype.indexOf; }, 0: 1.5, 1: miss, length: 2 };
Reflect.ownKeys(named);
const list36 = [ 1.5, 2.5, 3.5 ], found36 = [];
for (const o of l36) for (let i = 0; i < 2; i++) found36.push((i & 1 ? list36 : named).indexOf(o.v));
check('a method from a getter', found36.join(), '1,-1,-1,-1');

const f49 = v => ({ v }), l49 = [ f49(miss), f49(miss * 2) ], either = [ String, x => 1 ];
let t49 = ''; for (const o of l49) for (let i = 0; i < 2; i++) t49 += either[i](o.v) + ' ';
check('one of two functions', t49, 'undefined 1 NaN 1 ');
const a1 = [ miss ], a2 = [ miss ]; a1[no] = miss * 2; if (yes) a2[no] = miss;
check('a list for a number', [ Math.abs(a1), Math.abs(a2), Number(a1), Number(a2), isNaN(a1), isNaN(a2) ].join(), 'NaN,0,NaN,0,true,false');

// elements
const list = () => { const r = [ 0.5, 1.5, 2.5, 3.5 ]; r[0] = miss; r[1] = miss * 2; return r; };
const e1 = [ 0.5, 1.5, 2.5 ]; e1[no] = miss; e1[yes] = miss * 2;
check('elements', e1.map(x => x === undefined).join(), 'true,false,false');
const e2 = [ 0.5, 1.5, 2.5 ]; e2[no] = miss; e2[yes] = miss * 2;
check('join', e2.join('|'), '|NaN|2.5');
const e3 = [ 0.5, 1.5, 2.5 ]; e3[no] = miss; e3[yes] = miss * 2;
check('as text', '' + e3, ',NaN,2.5');
const e4 = [ 0.5, 1.5, 2.5 ]; e4[no] = miss; e4[yes] = miss * 2;
check('indexOf and includes', [ e4.indexOf(undefined), e4.indexOf(NaN), e4.includes(undefined), e4.includes(NaN), e4.lastIndexOf(undefined) ].join(), '0,-1,true,true,0');
const e5 = [ 0.5, 1.5 ]; e5[no] = miss * 2;
check('no undefined there', [ e5.indexOf(undefined), e5.includes(undefined), e5.includes(NaN) ].join(), '-1,false,true');
const e9 = [ 0.5, 1.5, 2.5 ]; e9[no] = miss; e9[yes] = miss * 2;
check('pop and shift', [ e9.shift() === undefined, e9.shift() === undefined, e9.pop() === undefined, e9.pop() === undefined ].join(), 'true,false,false,true');
const e10 = [ 0.5, 1.5, 2.5 ]; e10[no] = miss; e10[yes] = miss * 2;
const [ x10 = 8, y10 = 9 ] = e10;
check('a pattern', [ x10, y10 ].join(), '8,NaN');
const e12 = [ 0.5, 1.5, 2.5 ]; e12[no] = miss; e12[yes] = miss * 2;
let t12 = ''; for (const x of e12) t12 += x === undefined ? 'none ' : x + ' ';
check('for-of', t12, 'none NaN 2.5 ');
const e13 = [ 0.5, 1.5, 2.5 ]; e13[no] = miss; e13[yes] = miss * 2;
check('spread list', [ 1, ...e13 ].map(x => typeof x).join(), 'number,undefined,number,number');
const e14 = [ 0.5, 1.5, 2.5 ]; e14[no] = miss; e14[yes] = miss * 2;
check('spread arguments', ((a, b) => (a === undefined) + ' ' + (b === undefined))(...e14), 'true false');
const e15 = [ 0.5, 1.5, 2.5 ]; e15[no] = miss; e15[yes] = miss * 2;
check('copies', [ e15.slice(), e15.concat([ 1.5 ]), Array.from(e15), e15.filter(() => true), [ ...e15 ] ].map(l => (l[0] === undefined) + ' ' + (l[1] === undefined)).join(), 'true false,true false,true false,true false,true false');
const twice = (a, n) => { for (let i = 0; i < n; i++) a[i] = a[i] * 2; return a; };
const firstMissing = () => { const r = nums(); r[no] = miss; return r; };
const e16 = twice(firstMissing(), 3); let t16 = ''; for (let i = 0; i < 3; i++) t16 += (e16[i] === undefined) + ' ';
check('written where it was read', t16, 'false false false ');
const e17 = []; for (let i = 0; i < 4; i++) e17.push(own[i] * 2);
const missing = r => { let s = ''; for (let i = 0; i < r.length; i++) s += (r[i] === undefined) + ' '; return s; };
const e18 = [ miss ]; e18.push(...e17);
check('added to others', missing([ miss, ...e17 ]) + missing(e18), 'true false false false false true false false false false ');
const hollow = n => { const r = new Array(n); r[0] = miss * 2; r[1] = own[no] + miss; return r; };
let t2 = ''; hollow(4).forEach((x, i) => { t2 += i + String(x) + ' '; });
check('holes in forEach', t2, '0NaN 1NaN ');
const stack = []; stack.push(own[far]); stack.push(own[far] * 2);
check('pushed', stack.map(x => String(x)).join(), 'undefined,NaN');
const s1 = [], s2 = [];
for (let i = 0; i < 3; i++) { s1.push(own[far] * i); s2.push(own[far] * i); }
let t3 = ''; for (let i = 0; i < 5; i++) t3 += (s1.pop() === undefined) + ' ' + (s2.shift() === undefined) + ' ';
check('taken out until nothing is left', t3, 'false false false false false false true true true true ');
const raw = [ 0.5, 1.5 ], bytes = new Float64Array(new BigUint64Array([ 0xFFFA000000000001n, 0xFFF8000000000000n ]).buffer); raw[no] = bytes[no]; raw[yes] = bytes[yes]; raw.push(miss);
check('bytes as they are', raw.map(x => x === undefined).join(), 'false,false,true');

// variables, parameters, results
const variable = (a, n) => { let v = a[n]; const was = v === undefined; if (n > 3) v = v * 2; return was + ' ' + (v === undefined); };
check('a variable', variable(nums(), far), 'true false');
const phis = (a, n) => { let v = a[n], s = ''; for (let i = 0; i < 3; i++) { s += v === undefined ? 'u' : 'n'; v = v * 2; } return s; };
check('a variable of a loop', phis(nums(), far), 'unn');
const counter = first => { let v = first; return { twice() { v = v * 2; }, none: () => v === undefined }; };
const c1 = counter(miss), n1 = c1.none(); c1.twice();
check('a captured variable', n1 + ' ' + c1.none(), 'true false');
const back = (a, n, twice) => twice ? a[n] * 2 : a[n];
check('a result', (back(own, far, no) === undefined) + ' ' + (back(own, far, yes) === undefined), 'true false');
const early = (a, b, n, more) => { let s = 0; for (let i = 0; i < n; i++) { const x = b[i]; s += x; if (s > 100) return x; } return a[n + more] * 2; };
const long = []; for (let i = 0; i < 8; i++) long.push(+P[i % 3]);
check('a result out of a loop', [ early(nums(), long, 6, 1), early(nums(), long, 1, 0), early(nums(), nums(), 5, 1) ].map(x => x === undefined).join(), 'false,false,false');
function each() { let s = ''; for (let i = 0; i < arguments.length; i++) s += arguments[i] === undefined; return s; }
check('arguments one by one', each(miss, miss * 2, 1.5) + each(miss * 2), 'truefalsefalsefalse');
function passes() { return each(...arguments) + each.apply(null, arguments) + Array.prototype.map.call(arguments, x => x === undefined); }
check('arguments given on', passes(miss, miss * 2) + passes(miss * 2, miss), 'truefalsetruefalsetrue,falsefalsetruefalsetruefalse,true');
const rest = (...r) => r.map(x => x === undefined).join();
check('rest', rest(miss, miss * 2) + rest(miss * 2, miss), 'true,falsefalse,true');
function self() { return this === globalThis; }
const thrown = twice => { try { throw twice ? miss * 2 : miss; } catch (e) { return e === undefined; } };
check('thrown', thrown(no) + ' ' + thrown(yes), 'true false');
const inTry = (a, n) => { let v = a[n]; try { if (n > 3) v = v * 2; if (n > 4) throw n; } catch { return v === undefined; } return 'no'; };
check('in a try', inTry(own, far), false);
class A { #v; constructor(v) { this.#v = v; } get v() { return this.#v; } none() { return this.#v === undefined; } }
class B extends A { constructor(v) { super(v); } }
check('private', [ new A(miss).none(), new A(miss * 2).none(), new B(miss * 2).none(), new B(miss * 2).v === undefined ].join(), 'true,false,false,false');
const stored = [], native = Object.defineProperty({}, 'v', { set: x => { stored.push(String(x)); } });
native.v = miss; native.v = miss * 2;
check('a defined setter', stored.join(), 'undefined,NaN');
const f50 = v => ({ v }), l50 = [ f50(miss), f50(miss * 2) ], nans = { [Symbol.hasInstance]: Number.isNaN };
check('instanceof by a built-in', l50.map(o => o.v instanceof nans).join(), 'false,true');

const g1 = v => ({ v }), g2 = v => ({ v, w: 1 }), ga1 = [ g1(miss), g1(+P[1]) ], ga2 = [ g2(miss), g2(+P[1]) ];
let gs = 0; for (const o of [ ga1[no], ga2[no], ga1[yes], ga2[yes] ]) gs += o.v * 2;
ga1[yes].v = own[far] * 2; ga2[yes].v = own[far] * 2;
check('only asked for one of two in one place', [ gs, ga1[no].v === undefined, ga1[yes].v === undefined ].join(), 'NaN,true,false');
const g3 = v => ({ v }), g4 = v => ({ v, w: 1 }), ga3 = [ g3(miss), g3(+P[1]) ], ga4 = [ g4(miss), g4(+P[1]) ];
gs = 0; for (const o of [ ga3[no], ga4[no], ga3[yes], ga4[yes] ]) gs += o.v * 2;
ga3[yes].v = own[far] * 2; ga4[yes].v = own[far] * 2;
check('only asked for the other', [ gs, ga4[no].v === undefined, ga4[yes].v === undefined ].join(), 'NaN,true,false');
const numbers = k => { const r = []; for (let i = 4; i < 6; i++) r.push(+P[i]); r.push(own[k] * 2); return r; };
const takes = (list, t, n) => { let last = 0, k = 0; for (let i = 0; i < n; i++) { const x = list.shift(); k += t[x]; last = x; } return [ last === undefined, k ]; };
check('taken out in a loop', [ takes(numbers(yes), nums(), far - 4), takes(numbers(far), nums(), far - 4), takes(numbers(far), nums(), far - 3) ].join(), 'false,NaN,false,NaN,true,NaN');

// what nobody knows gets them
const box = JSON.parse('{ "a": 1 }'), key = Object.keys(box)[0];
const f40 = v => ({ v }), l40 = [ f40(miss), f40(miss * 2) ];
box.f = l40; const names = Object.keys(l40[0]);
check('unknown names', l40.map(o => String(o[names[0]])).join(), 'undefined,NaN');
const own2 = JSON.parse('{ "a": 1 }'), f43 = v => ({ v }), l43 = [ f43(miss), f43(miss * 2) ];
own2[key] = i => l43[i & 1].v;
check('given back to anyone', [ String(own2[key](0)), String(own2[key](1)) ].join(), 'undefined,NaN');
const own3 = JSON.parse('{ "a": 1 }'), f44 = v => ({ v }), l44 = [ f44(miss), f44(miss * 2) ];
function keeps(a) { own3[key] = arguments; return String(own3[key][0]); }
check('arguments that are kept', l44.map(o => keeps(o.v)).join(), 'undefined,NaN');
const own4 = JSON.parse('{ "a": 1 }'), f45 = v => ({ v }), l45 = [ f45(miss), f45(miss * 2) ];
check('in a list anyone can read', l45.map(o => { own4[key] = [ ...own, o.v, 2.5 ]; return String(own4[key][3]); }).join(), 'undefined,NaN');
const own5 = JSON.parse('{ "a": 1 }'), f46 = v => ({ v }), l46 = [ f46(miss), f46(miss * 2) ];
const others = (...r) => { own5[key] = r; };
check('rest anyone can read', l46.map(o => { others(o.v, 1.5); return String(own5[key][0]); }).join(), 'undefined,NaN');
const own6 = JSON.parse('{ "a": 1 }'), f47 = v => ({ v }), l47 = [ f47(miss), f47(miss * 2) ];
function* last(n) { yield 1; return l47[n].v; }
check('the result of a generator', [ no, yes ].map(n => { own6[key] = last(n); own6[key].next(); return String(own6[key].next().value); }).join(), 'undefined,NaN');
const own8 = JSON.parse('{ "a": 1 }'), f51 = v => ({ v }), l51 = [ f51(miss), f51(miss * 2) ];
check('by name', l51.map(o => { own8.named = o.v; return String(own8.named); }).join(), 'undefined,NaN');
const own9 = JSON.parse('{ "a": 1 }'), f52 = v => ({ v }), l52 = [ f52(miss), f52(miss * 2) ];
check('in an object', l52.map(o => { own9.r = { [key]: 1, b: o.v }; return String(own9.r.b); }).join(), 'undefined,NaN');
const own10 = JSON.parse('{ "a": 1 }'), f53 = v => ({ v }), l53 = [ f53(miss), f53(miss * 2) ];
check('in a class', l53.map(o => { own10.r = class { static b = o.v; c = o.v; }; return String(own10.r.b) + String(new own10.r().c); }).join(), 'undefinedundefined,NaNNaN');
const own11 = JSON.parse('{ "a": 1 }'), f54 = v => ({ v }), l54 = [ f54(miss), f54(miss * 2) ];
check('in an array', l54.map(o => { own11.r = [ o.v ]; return String(own11.r[0]); }).join(), 'undefined,NaN');
const own12 = JSON.parse('{ "a": 1 }'), f55 = v => ({ v }), l55 = [ f55(miss), f55(miss * 2) ], r55 = [ 1.5, 2.5 ]; own12.r = r55;
check('put into an array', l55.map(o => { r55[no] = o.v; return String(own12.r[0]); }).join(), 'undefined,NaN');
const own13 = JSON.parse('{ "a": 1 }'), f56 = v => ({ v }), l56 = [ f56(miss), f56(miss * 2) ], r56 = [ 1.5 ]; own13.r = r56;
check('added to an array', l56.map(o => { r56.push(o.v); return String(own13.r[own13.r.length - 1]); }).join(), 'undefined,NaN');
const own14 = JSON.parse('[ { "a": 1 }, 2 ]'), f57 = v => ({ v }), l57 = [ f57(miss), f57(miss * 2) ], t57 = []; own14[0].f = x => { t57.push(String(x)); };
for (const o of l57) for (const x of own14) if (typeof x === 'object' && x) x.f(o.v);
check('given to a method', t57.join(), 'undefined,NaN');

let done = 0;
(async () => {
  const later = twice => new Promise(f => f(twice ? miss * 2 : miss));
  const slow = async twice => twice ? miss * 2 : miss;
  check('awaited', [ await later(no) === undefined, await later(yes) === undefined, await slow(yes) === undefined, await (miss * 2) === undefined ].join(), 'true,false,false,false');
  done++;
})().catch(e => { console.log(e.message); process.exitCode = 1; });
process.on('exit', () => { if (!done) process.exitCode = 1; });
