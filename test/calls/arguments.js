// arguments and rest params are only made into arrays when a function needs one
'use strict';
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = 'threw ' + e.constructor.name + ' ' + e.message; }
  if (got !== want) throw new Error(name + ': got ' + got + ', want ' + want);
};

test('write', '11', () => { const f = function () { arguments[0] = 9; return arguments[0] + arguments.length; }; return f(1, 2); });
test('writeLen', '1:undefined', () => { const f = (...a) => { a.length = 1; return a.length + ':' + a[1]; }; return f(1, 2); });
test('del', 'undefined:2', () => { const f = (...a) => { delete a[0]; return a[0] + ':' + a.length; }; return f(1, 2); });
test('incr', '2', () => { const f = (...a) => { a[0]++; return a[0]; }; return f(1, 2); });
test('dstr', '2:1', () => { const f = (...a) => { [ a[0], a[1] ] = [ a[1], a[0] ]; return a[0] + ':' + a[1]; }; return f(1, 2); });
test('forOf', '6', () => { const f = (...a) => { for (a[0] of [ 5, 6 ]); return a[0]; }; return f(1, 2); });
test('arrow', '3', () => { const f = function () { return (() => arguments[0] + arguments.length)(); }; return f(1, 2); });
test('arrowRest', '3', () => { const f = (...a) => (() => a[0] + a.length)(); return f(1, 2); });
test('leak', 'false:2', () => { const f = (...a) => a; const x = f(1, 2), y = f(1, 2); return (x === y) + ':' + x.length; });
test('redecl', '5', () => { const f = (...a) => { { let a = 5; return a; } }; return f(1, 2); });
test('reassign', '3:7', () => { const f = (...a) => { a = [ 7, 8, 9 ]; return a.length + ':' + a[0]; }; return f(1, 2); });
test('callThis', '3', () => { const f = (...a) => a[0](); return f(function () { return this.length; }, 2, 3); });
test('callThis2', '3', () => { const f = function () { return arguments[0](); }; return f(function () { return this.length; }, 2, 3); });
test('tag', '3', () => { const f = (...a) => a[0]`x`; return f(function () { return this.length; }, 2, 3); });
test('newOf', '2', () => { const f = (...a) => new a[0](a[1]).v; return f(function (x) { this.v = x; }, 2); });
test('holes', 'undefined:3', () => { const f = (...a) => a[1] + ':' + a.length; return f(...[ 1, , 3 ]); });
test('holesApply', 'undefined:3', () => { const f = function () { return arguments[1] + ':' + arguments.length; }; return f.apply(null, [ 1, , 3 ]); });
test('zero', '0:true:true', () => { const f = (...a) => a[0] + ':' + Object.is(a[0], 0) + ':' + Object.is(a[1], -0); return f(0, -0); });
test('zeroArr', 'true/0,false/0,false/null,false/undefined', () => { const f = (...a) => [ ...a ]; return f(0, -0, null, undefined).map(x => Object.is(x, 0) + '/' + String(x)).join(); });
test('strKey', '1:2:undefined:1:undefined:4', () => { const f = (k, ...a) => a[k]; return f('0', 1) + ':' + f('length', 1, 2) + ':' + f('x', 1) + ':' + f(0, 1) + ':' + f(true, 1) + ':' + f(-0, 4); });
test('bigKey', 'undefined:undefined:undefined:undefined', () => { const f = (k, ...a) => a[k]; return f(1e10, 1) + ':' + f(0.5, 1) + ':' + f(-1, 1) + ':' + f(Infinity, 1); });
test('objKey', '4:1', () => { let n = 0; const f = (k, ...a) => a[k] + a.length; return f({ toString() { n++; return '1'; } }, 1, 2) + ':' + n; });
test('typeofs', 'bigint:undefined', () => { const f = function () { return typeof arguments[0] + ':' + typeof arguments[5]; }; return f(1n); });
test('opt', '1:undefined:undefined', () => { const f = (...a) => a?.length + ':' + a[0]?.x + ':' + a?.[0]; return f(undefined); });
test('concat', '3:2', () => { const f = (...a) => [ 0 ].concat(a).length + ':' + a.length; return f(1, 2); });
test('many', '200:199', () => { const f = (...a) => a.length + ':' + a[199]; return f(...Array.from({ length: 200 }, (_, i) => i)); });
test('nested', '8', () => { const f = (...a) => a[a[a.length - 1]]; return f(7, 8, 9, 1); });
test('defaults', '1:0:2:1', () => { const f = (x, y = arguments_(x), ...r) => y + ':' + r.length; function arguments_() { return arguments.length; } return f(1) + ':' + f(1, 2, 3); });
test('defaults2', '1:5:3', () => { const f = function (x, y = arguments.length) { return y; }; return f(1) + ':' + f(1, 5) + ':' + f(1, undefined, 3); });
// not known when compiling, what is gets worked out there
const none = process.argv.length > 5 ? 1 : 0;
test('besideRest', '3:2:x:2:x,1:0:::', () => { const f = function (a, ...r) { return [ arguments.length, r.length, arguments[2], arguments[1], r.slice(1) ].join(':'); }; return f(none + 1, 2, 'x') + ',' + f(none + 1); });
test('besideRestLoop', '1;b;3;|b-3', () => { const f = function (a, ...r) { let s = ''; for (let i = none; i < arguments.length; i++) s += arguments[i] + ';'; return s + '|' + r.join('-'); }; return f(1, 'b', 3); });
test('ownApply', '3:1,none,2', () => { const o = { apply(a, b) { return b ? b.length + ':' + b[none] : 'none'; } }; const f = function () { return o.apply(null, arguments); }; class K { apply(x, y) { return y.length + none; } }
  const g = function (z) { return z.apply(null, arguments); }; return f(1, 2, 3) + ',' + (function () { return o.apply(arguments); })() + ',' + g(new K(), 1); });
test('ownOrNativeApply', '2:3', () => { const f = function (z) { return z.apply(null, arguments); }; return f({ apply: (a, b) => b.length + none }, 1) + ':' + f((...a) => a.length + none, 1, 2); });
test('pastTheEnd', '2,3,,', () => { const f = function (k) { return arguments[k + 1]; }; const r = []; for (let k = none; k < 4; k++) r.push(f(k, 2, 3)); return r.join(); });
test('generatorArguments', '1|3,b0,2', () => { const f = function* (k) { yield arguments.length; for (let i = k; i < arguments.length; i++) yield arguments[i]; }; return [ ...f(none + 1) ].join() + '|' + [ ...f(none + 1, 'b' + none, none + 2) ].join(); });
test('tryCatch', 'no:2:1:fin', () => { const f = (...a) => { try { if (a.length > 1) throw a[1]; return 'no'; } catch (e) { return e + ':' + a[0]; } finally { if (a[0] === 'z') return 'fin'; } }; return f(1) + ':' + f(1, 2) + ':' + f('z', 1); });
test('recursion', '21', () => { const f = (...a) => a.length === 0 ? 0 : a[0] + f(...a.slice(1)); return f(1, 2, 3, 4, 5, 6); });
test('recursion2', '7', () => { const f = function (n) { return n === 0 ? arguments.length : f.apply(this, [ n - 1, ...arguments ]); }; return f(6); });
test('spreadMiddle', '0-1-2-9:1-2-1-2:1-2', () => { const g = (...b) => b.join('-'); const f = (...a) => g(0, ...a, 9) + ':' + g(...a, ...a) + ':' + g(...a); return f(1, 2); });
test('callMany', 't1-1-2-2:12:u1-2', () => { const g = function (...b) { return this + b.join('-'); }; const f = (...a) => g.call('t', 1, ...a, 2) + ':' + g.call(...a) + ':' + g.call('u', ...a); return f(1, 2); });
test('applyUserRest', '1:changed:3:true:4', () => { const o = { apply(t, a) { a[0] = 'changed'; a.push(1); return a; } }; const f = (...z) => { const before = z[0], r = o.apply(null, z); return before + ':' + z[0] + ':' + z.length + ':' + (o.apply(null, z) === r) + ':' + r.length; }; return f(1, 2); });
test('applyMixed', '0/undefined:1/1:6/1', () => { const g = function (...z) { return z.length + '/' + z[0]; }; const f = function () { if (arguments.length === 0) return g.call(this); return g.apply(this, arguments); }; return f() + ':' + f(1) + ':' + f(1, 2, 3, 4, 5, 6); });
test('applyRun', '2:4', () => { let n = 0; const g = function (...z) { return this.q + z.length; }; const f = function () { return g.apply({ q: ++n }, arguments); }; return f(1) + ':' + f(1, 2); });
test('applyMath', '9:2:-Infinity:Infinity', () => { const f = function () { return Math.max.apply(null, arguments) + ':' + Math.min.apply(Math, arguments); }; return f(4, 9, 2) + ':' + f(); });
test('applyPush', '6', () => { const out = []; const f = function () { Array.prototype.push.apply(out, arguments); [].push.apply(out, arguments); return out.length; }; f(1, 2); return f(3); });
test('sliceCall', '2,31,2,3', () => { const f = function () { return Array.prototype.slice.call(arguments, 1).join() + [].slice.call(arguments).join(); }; return f(1, 2, 3); });
test('sliceFrom', '0[],3[1,b,],0[],0[],2[3,4],5[3,4,5,6,7]', () => {
  const from0 = function () { return [].slice.call(arguments, 0); }, from2 = function (a) { return [].slice.call(arguments, 2); };
  return [ from0(), from0(1, 'b', null), from2(1), from2(1, 2), from2(1, 2, 3, 4), from2(1, 2, 3, 4, 5, 6, 7) ].map(x => x.length + '[' + x + ']').join();
});
test('sliceStart', '2,3:3:3:2,3:2:1,2,3', () => {
  const from = function (n) { return [].slice.call(arguments, n); }, last = function () { return [].slice.call(arguments, -1); }, until = function () { return [].slice.call(arguments, 1, 3); };
  const half = function () { return [].slice.call(arguments, 1.5).length; }, unset = function () { return [].slice.call(arguments, undefined); };
  return [ from(1, 2, 3), last(1, 2, 3), from(2, 9, 3), until(1, 2, 3, 4), half(1, 2, 3), unset(1, 2, 3) ].join(':');
});
test('sliceOwn', 'first,3,4,end:2,3,4:first,end:2', () => {
  const f = function () { const l = [].slice.call(arguments, 1); l.push('end'); l[0] = 'first'; return l + ':' + [].slice.call(arguments, 1); };
  return f(1, 2, 3, 4) + ':' + f(1, 2);
});
test('sliceTree', '900:a0', () => {
  const h = function (type, props) { return { type, props, children: [].slice.call(arguments, 2) }; }, count = v => v.children.reduce((n, x) => n + (typeof x === 'object' ? count(x) : 1), 1);
  let n = 0, v;
  for (let i = 0; i < 100; i++) n += count(v = h('a' + none, { id: i }, h('b', null), h('c', { id: none }, 'text', h('d', null, 'x', 'y', 'z')), 'more'));
  return n + ':' + v.type;
});
test('sliceOther', '2,3:3:own1', () => {
  const f = function (g) { return g.call(arguments, 1); }, own = { slice(n) { return 'own' + n; } };
  return [ f([].slice, 2, 3), f(function () { return this.length; }, 2, 3), (function () { return own.slice.call(arguments, 1); })() ].join(':');
});
test('sliceUnknown', 'a,b,0:b,0,b', () => {
  const seen = [];
  'ab'.replace(/(a)(b)/, function () { seen.push([].slice.call(arguments, 1, -1)); });
  return seen + ':' + [ 'b' ].map(function () { return [].slice.call(arguments); });
});
test('arrayFrom', '1,2,31,2,3', () => { const f = function () { return Array.from(arguments).join() + [ ...arguments ].join(); }; return f(1, 2, 3); });
test('optCall', 'undefined:3', () => { const f = function (g) { return g?.apply(null, arguments); }; return f(null) + ':' + f(function () { return arguments.length; }, 1, 2); });
test('notFn', 'TypeError', () => { const f = function (g) { return g.apply(null, arguments); }; try { return f({}); } catch (e) { return e.constructor.name; } });
test('notFnSpread', 'TypeError', () => { const f = (g, ...a) => g(...a); try { return f({}, 1); } catch (e) { return e.constructor.name; } });
test('newApply', '3:8', () => { const f = function (C) { return new C(...arguments); }; return f(Array, 1, 2).length + ':' + f(class { constructor() { this.n = arguments.length; } }, 1, 2, 3, 4, 5, 6, 7).n; });
test('newTarget', 'true:2:false', () => { const F = function () { return { t: new.target === F, n: arguments.length }; }; const f = (...a) => new F(...a); const r = f(1, 2); return r.t + ':' + r.n + ':' + F(1).t; });
test('bound', 'b1-2-3-4:c:d1-2-3', () => { const g = function (...z) { return this.x + z.join('-'); }; return g.bind({ x: 'b' }, 1, 2)(3, 4) + ':' + g.bind({ x: 'c' })() + ':' + g.bind({ x: 'd' }, 1).bind({ x: 'e' }, 2)(3); });
test('reflect', 'r1-2', () => { const g = function (...z) { return this + z.join('-'); }; const f = function () { return Reflect.apply(g, 'r', arguments); }; return f(1, 2); });
test('getter', '2', () => { const o = { get f() { return function (...z) { return this === o && z.length; }; } }; const f = (...a) => o.f(...a); return f(1, 2); });
test('method', 'k1k2k5', () => { class K { constructor(v) { this.v = v; } m(...z) { return this.v + z.length; } n() { return this.m.apply(this, arguments); } o(...z) { return this.m(...z); } p() { return this.m.call(this, ...arguments); } } const k = new K('k'); return k.n(1) + k.o(1, 2) + k.p(1, 2, 3, 4, 5); });
test('superArgs', '3:3', () => { class P { m(...z) { return z.length; } } class Q extends P { m() { return super.m(...arguments) + ':' + super.m.apply(this, arguments); } } return new Q().m(1, 2, 3); });
test('fields', 'outer2args!3', () => { const x = 'outer'; class P { constructor(...z) { this.n = z.length; } } class Q extends P { x = x; } const args = 'args!'; class R extends P { y = args; } return new Q(1, 2).x + new Q(1, 2).n + new R(1).y + new R(1, 2, 3).n; });
test('proxy', '4', () => { const g = new Proxy(function (...z) { return z.length; }, {}); const f = function () { return g.apply(null, arguments) + g(...arguments); }; return f(1, 2); });
test('proxyTrap', 'm,21', () => { const g = new Proxy(function () {}, { apply(t, th, z) { z[0] = 'm'; return z.join(); } }); const f = function () { return g.apply(null, arguments) + arguments[0]; }; return f(1, 2); });
test('gen', '2,5', () => { const f = function* (...a) { yield a.length; yield a[0]; }; return [ ...f(5, 6) ].join(); });
test('genArgs', '2,5', () => { const f = function* () { yield arguments.length; yield arguments[0]; }; return [ ...f(5, 6) ].join(); });
test('callback', '3:0,3:1', () => { return [ 3, 4 ].map(function () { return arguments.length + ':' + arguments[1]; }).join(); });
test('callbackRest', '3:0,3:112', () => { return [ 3, 4 ].map((...a) => a.length + ':' + a[1]).join() + [ 1, 2, 3 ].reduce((...a) => a.length + a[0], 0); });
test('strings', 'ab1nullundefinedABx1y3', () => { return 'a'.concat('b', 1, null) + String() + String(undefined) + String.fromCharCode(65, 66) + String.raw`x${1}y` + String.fromCodePoint(97, 0x1f600).length; });
test('arrays', '1:2,3,4:1,7,8,9,3:4,5,1:0:2:5:NaN:7,8:3:1,2:q,2,3', () => { const a = [ 1, 2, 3, 4 ]; const r = a.splice(1); const b = [ 1, 2, 3 ]; b.splice(1, 1, 7, 8, 9); const c = [ 1 ]; c.unshift(4, 5); return a + ':' + r + ':' + b + ':' + c + ':' + [ 1, 2, 1 ].lastIndexOf(1, undefined) + ':' + [ 1, 2, 1 ].lastIndexOf(1) + ':' + [ 5 ].reduce((x, y) => x + y) + ':' + [ 5 ].reduce((x, y) => x + y, undefined) + ':' + Array.of(7, 8) + ':' + Array(3).length + ':' + new Array(1, 2) + ':' + [ 1, 2, 3 ].toSpliced(0, 1, 'q'); });
test('reduceEmpty', 'TypeError', () => { try { return [].reduce((a, b) => a); } catch (e) { return e.constructor.name; } });
test('math', '-Infinity:NaN:3:1:5:true', () => { return Math.max() + ':' + Math.max(1, NaN) + ':' + Math.max(1, '3', 2) + ':' + Math.min(3, 1) + ':' + Math.hypot(3, 4) + ':' + Object.is(Math.max(-0, 0), 0); });
test('dates', '0:123:NaN', () => { const d = new Date(2020, 1, 3, 4, 5, 6, 7); const e = new Date(d.getTime()); e.setHours(1, 2); e.setMonth(3); return (d.getTime() - new Date(2020, 1, 3, 4, 5, 6, 7).getTime()) + ':' + e.getHours() + e.getMinutes() + e.getMonth() + ':' + new Date(undefined).getTime(); });
test('assign', '{"a":1,"b":2,"c":3}', () => { return JSON.stringify(Object.assign({ a: 1 }, { b: 2 }, null, { c: 3 })); });

// handed on, up to 4 stay in registers
{
  const text = args => args.length + '[' + args.map(x => typeof x + (Object.is(x, -0) ? '-0' : x)).join() + ']';
  const show = function () { return text([ ...arguments ]); };
  function direct() { return show.apply(this, arguments); }
  function after(a, b, ...rest) { return show(...rest); }
  function reads(a, ...rest) { return rest.length + ':' + rest[0] + ':' + rest[3] + ':' + show(...rest); }
  function keeps() { const n = arguments.length, x = arguments[1]; return n + ':' + x + ':' + arguments[3] + ':' + [ ...arguments ].length + show.apply(null, arguments); }
  function make() { return new Made(...arguments).text; }
  function Made() { this.text = show.apply(this, arguments); }
  class Base { constructor() { this.text = show.apply(this, arguments); } }
  class Derived extends Base {}
  const wants = {
    direct: text,
    after: args => text(args.slice(2)),
    reads: args => { const rest = args.slice(1); return rest.length + ':' + rest[0] + ':' + rest[3] + ':' + text(rest); },
    keeps: args => args.length + ':' + args[1] + ':' + args[3] + ':' + args.length + text(args),
    make: text
  };
  const values = [ 0, -0, undefined, 'x', null, 1n, true ];
  for (let n = 0; n <= values.length; n++) {
    const args = values.slice(0, n);
    for (const [ name, f ] of Object.entries({ direct, after, reads, keeps, make })) {
      const want = wants[name](args);
      test(name + n, want, () => f(...args));
      test(name + n + 'apply', want, () => f.apply(1, args));
      test(name + n + 'bound', want, () => f.bind(1, ...args.slice(0, 2))(...args.slice(2)));
      test(name + n + 'proxy', want, () => new Proxy(f, {})(...args));
    }
    test('derived' + n, text(args), () => new Derived(...args).text);
    test('construct' + n, text(args), () => Reflect.construct(Made, args).text);
  }
  test('direct call', [ [], [ 1 ], [ 1, 2, 3, 4 ], [ 1, 2, 3, 4, 5 ] ].map(text).join(), () => [ direct(), direct(1), direct(1, 2, 3, 4), direct(1, 2, 3, 4, 5) ].join());
  test('direct call after', [ [], [], [ 3, 4, 5, 6 ], [ 3, 4, 5, 6, 7 ] ].map(text).join(), () => [ after(), after(1), after(1, 2, 3, 4, 5, 6), after(1, 2, 3, 4, 5, 6, 7) ].join());
  test('direct new', [ [], [ 1 ], [ 1, 2, 3, 4, 5 ], [ 1, 2, 3, 4, 5 ] ].map(text).join(), () => [ new Made(), new Made(1), new Made(1, 2, 3, 4, 5), new Derived(1, 2, 3, 4, 5) ].map(x => x.text).join());
}