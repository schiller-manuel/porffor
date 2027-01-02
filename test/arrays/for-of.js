// for...of over a list of numbers runs a copy without type checks
// it has to leave it at the first element that is not a number, and the general loop goes on from there
const show = v => Array.isArray(v) ? '[' + v.map(show).join(' ') + ']' : Object.is(v, -0) ? '-0' : typeof v === 'string' ? `'${v}'` : String(v);
const check = (name, got, want) => {
  if (show(got) !== show(want)) throw new Error(`${name}: got ${show(got)}, want ${show(want)}`);
};
const sum = list => { let t = 0; for (const x of list) t += x; return t; };

check('numbers', sum([ 1, 2, 3.5, -0 ]), 6.5);
check('empty', sum([]), 0);
check('string', sum([ 1, 2, 'a', 3 ]), '3a3');
check('undefined', sum([ 1, undefined, 3 ]), NaN);
check('hole', sum([ 1, , 3 ]), NaN);
check('null and true', sum([ 1, null, 3, true ]), 5);
check('uint8', sum(new Uint8Array([ 1, 255, 3 ])), 259);
check('int8', sum(new Int8Array([ 1, 255, 3 ])), 3);
check('clamped', sum(new Uint8ClampedArray([ 1, 300, 3 ])), 259);
check('uint16', sum(new Uint16Array([ 1, 65535 ])), 65536);
check('int16', sum(new Int16Array([ 1, 65535 ])), 0);
check('int32', sum(new Int32Array([ 1, 2 ** 31 ])), 1 - 2 ** 31);
check('uint32', sum(new Uint32Array([ 1, -1 ])), 2 ** 32);
check('float32', sum(new Float32Array([ 0.5, 0.1 ])), 0.5 + Math.fround(0.1));
check('float64', sum(new Float64Array([ 0.5, NaN ])), NaN);
check('bigint64', (() => { let t = 0n; for (const x of new BigInt64Array([ 1n, 2n ])) t += x; return t === 3n; })(), true);
check('text', sum('12'), '012');
check('set', sum(new Set([ 4, 5 ])), 9);
check('map', sum(new Map([ [ 1, 2 ], [ 3, 4 ] ])), '01,23,4');
check('generator', sum((function* () { yield 1; yield 2; })()), 3);
check('iterator', sum({ [Symbol.iterator]() { let i = 0; return { next: () => ({ done: i === 3, value: i++ }) }; } }), 3);
const late = new Set([ 4, 5, 6 ]);
late.delete(4);
check('set with a deleted entry', sum(late), 11);

// the general loop goes on where the copy stopped
const odd = (list, at) => { let t = 0, i = 0; for (const x of list) { if (i++ === at) t += '|'; t += x; } return t; };
check('array, odd', odd([ 1, 2, 3, 4 ], 2), '3|34');
check('uint8, odd', odd(new Uint8Array([ 1, 2, 3, 4 ]), 2), '3|34');
check('float64, odd at the end', odd(new Float64Array([ 1, 2, 3.5, 4 ]), 3), '6.5|4');
check('int16, odd at the start', odd(new Int16Array([ 1, 2 ]), 0), '0|12');
check('int16, never odd', odd(new Int16Array([ 1, 2 ]), 5), 3);
check('known type, odd', (() => { let t = 0, i = 0; for (const x of new Uint16Array([ 1, 2, 3 ])) { if (i++ === 1) t += '|'; t += x; } return t; })(), '1|23');

// the body changes the list
check('store ahead', (() => { const a = [ 1, 2, 3 ]; let t = 0, i = 0; for (const x of a) { t += x; i++; if (i < 3) a[i] = 10; } return [ t, a ]; })(), [ 21, [ 1, 10, 10 ] ]);
check('store text ahead', (() => { const a = [ 1, 2, 3 ]; let t = 0, i = 1; for (const x of a) { t += x; if (i < 4) a[i] = i === 2 ? 5 : 'b'; i++; } return [ t, a ]; })(), [ '1b5b', [ 1, 'b', 5, 'b' ] ]);
check('grow', (() => { const a = [ 1, 2, 3 ]; let t = 0, i = 3; for (const x of a) { t += x; if (i < 40) a[i++] = 1; } return [ t, a.length ]; })(), [ 43, 40 ]);
check('grow through another name', (() => { const a = [ 1, 2, 3 ], b = a; let t = 0, i = 3; for (const x of a) { t += x; if (i < 40) b[i++] = 1; } return [ t, a.length ]; })(), [ 43, 40 ]);
check('grow and leave holes', (() => { const a = [ 1, 2, 3 ], b = a; let t = 0; for (const x of a) { t += x; if (x === 3) b[5] = 9; } return t; })(), NaN);
check('grow a row', (() => { const a = [ [ 1, 2 ], [ 3 ] ]; let t = 0, i = 1; for (const x of a[1]) { t += x; if (i < 5) a[1][i++] = 7; } return [ t, a ]; })(), [ 31, [ [ 1, 2 ], [ 3, 7, 7, 7, 7 ] ] ]);
check('push', (() => { const a = [ 1, 2, 3 ]; let t = 0; for (const x of a) { t += x; if (a.length < 40) a.push(1); } return [ t, a.length ]; })(), [ 43, 40 ]);
check('shrink', (() => { const a = [ 1, 2, 3, 4 ]; let t = 0; for (const x of a) { t += x; if (x === 2) a.length = 3; } return t; })(), 6);
check('shift', (() => { const a = [ 1, 2, 3, 4 ]; let t = 0; for (const x of a) { t += x; if (x === 2) a.shift(); } return t; })(), 7);
check('another list in the variable', (() => { let a = [ 1, 2, 3, 4 ], t = 0; for (const x of a) { t += x; a = [ 100 ]; } return t; })(), 10);
check('two names for one list', (() => { const a = [ 1, 2, 3 ], b = a; let i = 0, t = 0; for (const x of a) { b[2 - i] = x + 1; i++; t += x; } return [ t, a ]; })(), [ 5, [ 3, 3, 2 ] ]);
check('second list too short', (() => { const a = [ 1, 2, 3 ], b = [ 4, 5 ]; let i = 0, t = 0; for (const x of a) t += x * b[i++]; return t; })(), NaN);

const buffer = new ArrayBuffer(4, { maxByteLength: 8 }), view = new Uint8Array(buffer);
view[0] = 1;
view[3] = 4;
check('grow a buffer', (() => { let t = 0, n = 0; for (const x of view) { t += x; if (n++ === 0) buffer.resize(6); view[5] = 9; } return [ t, n ]; })(), [ 14, 6 ]);

// ways out
check('break', (() => { let t = 0; for (const x of [ 1, 2, 3, 4 ]) { if (x === 3) break; t += x; } return t; })(), 3);
check('continue', (() => { let t = 0; for (const x of [ 1, 2, 3, 4 ]) { if (x === 3) continue; t += x; } return t; })(), 7);
check('return', (a => { for (const x of a) if (x > 2) return x; })([ 1, 2, 3, 4 ]), 3);
check('labels', (() => { let t = 0; outer: for (const y of [ 10, 20 ]) for (const x of [ 1, 2, 3 ]) { if (x === 2) continue outer; if (y === 20) break outer; t += x + y; } return t; })(), 11);
check('own label', (() => { let t = 0; a: for (const x of [ 1, 2, 3 ]) { if (x === 1) continue a; if (x === 3) break a; t += x; } return t; })(), 2);
check('throw', (() => { let t = 0; try { for (const x of [ 1, 2, 3 ]) { t += x; if (x === 2) null.x; } } catch { return t; } })(), 3);

// what the elements are written to
check('var', (() => { for (var x of [ 1, 2, 3 ]) { if (x === 2) break; } return x; })(), 2);
check('var, empty list', (() => { var x = 7; for (var x of []) x++; return x; })(), 7);
check('var, text at the end', (() => { let n = 0; for (var x of [ 1, 2, 'c' ]) n++; return [ x, n ]; })(), [ 'c', 3 ]);
check('var, text in between', (() => { let t = ''; for (var x of [ 1, 2, 'c', 4 ]) t = x; return [ x, t ]; })(), [ 4, 4 ]);
check('outer variable', (() => { let x = 'none', n = 0; for (x of [ 5, 6 ]) n += x; return [ x, n ]; })(), [ 6, 11 ]);
check('outer variable, empty list', (() => { let x = 'none', n = 0; for (x of []) n += x; return [ x, n ]; })(), [ 'none', 0 ]);
check('element', (() => { const o = [ 0 ]; let n = 0; for (o[0] of [ 5, 6 ]) n += o[0]; return [ o, n ]; })(), [ [ 6 ], 11 ]);
check('property', (() => { const o = {}; let n = 0; for (o.x of [ 5, 6 ]) n += o.x; return [ o.x, n ]; })(), [ 6, 11 ]);
check('changed in the body', (() => { let t = 0; for (let x of [ 1, 2, 3 ]) { x *= 2; t += x; } return t; })(), 12);
check('const changed in the body', (() => { let t = 0; try { for (const x of [ 1, 2, 3 ]) { t += x; x++; } } catch (e) { return [ t, e.name ]; } })(), [ 1, 'TypeError' ]);
check('captured', (() => { const f = []; for (const x of [ 1, 2, 3 ]) f.push(() => x); return f.map(g => g()); })(), [ 1, 2, 3 ]);
check('list named like the variable', (() => { try { for (const x of x) return x; } catch (e) { return e.name; } })(), 'ReferenceError');
check('patterns', (() => { let t = 0; for (const [ a, b ] of [ [ 1, 2 ], [ 3, 4 ] ]) t += a * b; return t; })(), 14);

check('min and max', (a => { let lo = Infinity, hi = -Infinity; for (const x of a) { if (x < lo) lo = x; if (x > hi) hi = x; } return [ lo, hi ]; })([ 3, -1, 7.5 ]), [ -1, 7.5 ]);
check('hash', (a => { let h = 0x811c9dc5; for (const c of a) h = Math.imul(h ^ c, 0x01000193) >>> 0; return h; })(new Uint8Array([ 1, 2, 3, 250 ])), 4180939907);

let top = 0;
for (const x of [ 1, 2, 3 ]) top += x;
for (var last of [ 1, 2, 'x' ]) top += last;
check('top level', [ top, last ], [ '9x', 'x' ]);
