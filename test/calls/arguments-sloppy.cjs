// arguments and rest params in sloppy code, next to other bindings of the same name
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = 'threw ' + e.constructor.name + ' ' + e.message; }
  if (got !== want) throw new Error(name + ': got ' + got + ', want ' + want);
};

test('tdz', 'threw ReferenceError Cannot access \'r\' before initialization', () => { const f = (a = r.length, ...r) => a; return f(1) + ':' + f(undefined, 1); });
test('tdz2', 'threw ReferenceError Cannot access \'r\' before initialization', () => { const f = (a = r[0], ...r) => a; return f(undefined, 1); });
test('tdz3', 'threw ReferenceError Cannot access \'r\' before initialization', () => { const g = (...b) => b.length; const f = (a = g(...r), ...r) => a; return f(undefined, 1); });
test('varArgs2', '1', () => { return (function () { var arguments = [ 1 ]; return arguments.length; })(1, 2); });
test('paramArgs', '3', () => { return (function (arguments) { return arguments.length; })('abc', 2); });
test('letArgs', '4', () => { return (function () { { let arguments = 'abcd'; return arguments.length; } })(1, 2); });
test('letArgs2', '6', () => { return (function () { let n = arguments.length; { let arguments = 'abcd'; n += arguments.length; } return n; })(1, 2); });
test('varRest', '2:2', () => { return ((...a) => { var a; return a.length + ':' + a[1]; })(1, 2); });
test('varRest2', '1:undefined', () => { return ((...a) => { var a = [ 9 ]; return a.length + ':' + a[1]; })(1, 2); });
test('fnRest', 'function', () => { return ((...a) => { function a() {} return typeof a; })(1, 2); });
test('evalArgs', '3', () => { return (function () { return eval('arguments.length + arguments[0]'); })(1, 2); });
test('evalRest', '3', () => { return ((...a) => eval('a.length + a[0]'))(1, 2); });
test('evalWrite', '5', () => { return ((...a) => { eval('a[0] = 5'); return a[0]; })(1, 2); });
test('evalWriteArgs', '5', () => { return (function () { eval('arguments[0] = 5'); return arguments[0]; })(1, 2); });
test('withRest', '2:77', () => { const o = { length: 77 }; return ((...a) => { with (o) { return a.length + ':' + length; } })(1, 2); });
test('withRest2', '4', () => { const o = { a: 'xyz!' }; return ((...a) => { with (o) { return a.length; } })(1, 2); });
test('withArgs', '4', () => { const o = { arguments: 'xyz!' }; return (function () { with (o) { return arguments.length; } })(1, 2); });
test('has', 'true:false', () => { return (function () { return (0 in arguments) + ':' + (5 in arguments); })(1, 2); });
test('sameName', '4', () => { const f = (...a) => a.length, g = (a) => a.length; return f(1, 2, 3) + g('q'); });
test('nestedSame', '4', () => { const f = (...a) => { const g = (...a) => a.length; return g(1) + a.length; }; return f(1, 2, 3); });
test('nestedSame2', '8', () => { const f = (...a) => { const g = function (a) { return a.length; }; return g('hello') + a.length; }; return f(1, 2, 3); });
test('catchSame', '4', () => { const f = (...a) => { try { throw 'boom'; } catch (a) { return a.length; } }; return f(1); });
test('loopSame', '4', () => { const f = (...a) => { let n = 0; for (let a = 0; a < 3; a++) n += a; return n + a.length; }; return f(1); });
test('loopSame2', '8', () => { const f = (...a) => { let n = 0; for (const a of [ 'xx', 'yyy' ]) n += a.length + a[0].length; return n + a.length; }; return f(1); });
test('classFields', '3:1:2:4', () => { const f = (...a) => { class K { x = a.length; static y = a[0]; static { this.z = a[1]; } [a[2]] = 4; } return new K().x + ':' + K.y + ':' + K.z + ':' + new K().q; }; return f(1, 2, 'q'); });
test('del', 'undefined:2', () => { return (function () { delete arguments[0]; return arguments[0] + ':' + arguments.length; })(1, 2); });
test('paramWrite', '7:2', () => { return (function (x) { x = 7; return x + ':' + arguments.length; })(1, 2); });
test('comma', '6', () => { const f = (...a) => (0, a)[0]; return f(6); });
test('cond', '6', () => { const f = (c, ...a) => (c ? a : [ 0 ])[0]; return f(1, 6) + f(0, 6); });
test('void_', 'undefined', () => { const f = (...a) => void a[0]; return f(6); });
test('computedCall', '13', () => { const f = (...a) => a['length'] + a['1'] + a[`0`]; return f(6, 5); });
test('neg', 'undefined:undefined:5', () => { const f = (...a) => a[-1] + ':' + a[a.length] + ':' + a[a.length - 1]; return f(6, 5); });
test('proto', 'proto', () => { Array.prototype[7] = 'proto'; const f = (...a) => a[7]; const r = f(1); delete Array.prototype[7]; return r; });
test('applyExtra', '3', () => { const g = function () { return arguments.length; }; const f = function () { return g.apply(null, arguments, 1); }; return f(1, 2, 3); });
test('applyOne', '0', () => { const g = function () { return arguments.length; }; const f = function () { return g.apply(arguments); }; return f(1, 2, 3); });
test('applySelf', '4', () => { const f = function () { return arguments.length > 3 ? arguments.length : f.apply(null, [ 0, ...arguments ]); }; return f(1); });
test('applyOwn', 'own3', () => { const g = function () { return arguments.length; }; g.apply = function (t, a) { return 'own' + a.length; }; const f = function () { return g.apply(null, arguments); }; return f(1, 2, 3); });
test('callOwn', 'own3', () => { const g = function () { return arguments.length; }; g.call = function (t, ...a) { return 'own' + a.length; }; const f = function (...a) { return g.call(null, ...a); }; return f(1, 2, 3); });