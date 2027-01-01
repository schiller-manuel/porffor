// loops over arrays made once outside of functions: which one it is is known, how long it is and what's in there isn't

const show = x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? `'${x}'` : String(x);
const check = (name, got, want) => {
  const text = Array.isArray(got) ? Array.from(got, show).join() : show(got);
  if (text !== want) throw new Error(`${name}: got ${text}, want ${want}`);
};
const error = f => { try { f(); } catch (e) { return e.name; } return 'none'; };

const bytes = new Uint8Array(16), words = new Int16Array([ 300, -2, 7, 32767 ]), doubles = new Float64Array([ 0.5, -0, NaN, 3 ]), none = new Int32Array(0);
const list = [ 5, 6, 7 ], rows = [ new Uint8Array([ 1, 2, 3 ]), new Uint8Array([ 4, 5 ]) ];

const fill = n => { for (let i = 0; i < n; i++) bytes[i] = i * 17; };
const sum = () => { let s = 0; for (let i = 0; i < bytes.length; i++) s += bytes[i]; return s; };
fill(16);
check('fill and sum', sum(), '2040');
fill(40);
check('past the end', [ sum(), bytes.length, 16 in bytes ], '2040,16,false');
const past = n => { let s = 0; for (let i = 0; i < n; i++) s += bytes[i]; return s; };
check('reads past the end', [ past(16), past(17), past(0), past(-3) ], '2040,NaN,0,0');

const both = () => { for (let i = 0; i < words.length; i++) doubles[i] = words[i] * bytes[i]; return [ ...doubles ]; };
check('from two to a third', both(), '0,-34,238,1671117');
const signs = () => { let s = 0; for (let i = 0; i < doubles.length; i++) { doubles[i] = -doubles[i]; s += 1 / doubles[i]; } return [ s, ...doubles ]; };
check('signs of zeros', signs(), '-Infinity,-0,34,-238,-1671117');
const nothing = () => { let n = 0, last; for (let i = 0; i < none.length; i++) { n++; none[i] = 1; } for (let i = 0; i < 3; i++) { none[i] = 5; last = none[i]; } return [ n, last ]; };
check('empty', nothing(), '0,undefined');
const masked = n => { let s = 0; for (let i = -n; i < n; i++) s = s * 3 + bytes[i & 15] | 0; return s; };
check('masked', [ masked(20), masked(0) ], '56469620,0');
const nested = () => { let s = 0; for (let i = 0; i < words.length; i++) for (let j = 0; j < list.length; j++) s += words[i] * list[j]; return s; };
check('nested', nested(), '595296');
const table = k => { const row = rows[k]; let s = 0; for (let i = 0; i < row.length; i++) s += row[i] * bytes[row[i]]; return s; };
check('one of two', [ table(0), table(1), error(() => table(2)) ], "238,697,'TypeError'");
const either = x => { const a = x ? bytes : words; let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };
check('bytes or words', [ either(true), either(false) ], '2040,33072');

// lengths that change in the loop
const grow = n => { for (let i = 0; i < list.length && list.length < n; i++) list[list.length] = list[i] + 1; return list; };
check('grows', grow(9), '5,6,7,6,7,8,7,8,9');
const further = () => { let n = 0; for (let i = 0; i < list.length && i < 20; i += 2) { list[i + 4] = i; n = list.length; } return [ n, ...list ]; };
check('grows over its end', further(), '23,5,6,7,6,0,8,2,8,4,undefined,6,undefined,8,undefined,10,undefined,12,undefined,14,undefined,16,undefined,18');
const less = () => { let n = 0; for (let i = 0; i < list.length; i++) { n++; if (i === 3) list.length = 5; } return [ n, list.length ]; };
check('gets shorter', less(), '5,5');
const other = x => { for (let i = 0; i < list.length; i++) if (i === 2) list[i] = x; let s = 0; for (let i = 0; i < list.length; i++) s += list[i]; return s; };
check('other elements', [ other(0.5), other(-0), other('a'), other(undefined), other(1) ], "17.5,17,'11a60',NaN,18");
delete list[1];
check('a hole', other(1), 'NaN');

// buffers that get other sizes
const buffer = new ArrayBuffer(4, { maxByteLength: 12 }), open = new Uint8Array(buffer), part = new Uint8Array(buffer, 2, 2), ends = new Uint16Array(buffer, 2);
const sizes = n => { buffer.resize(n); for (let i = 0; i < 12; i++) open[i] = i + 1; let s = 0, t = 0, u = 0; for (let i = 0; i < open.length; i++) s += open[i]; for (let i = 0; i < part.length; i++) t += part[i]; for (let i = 0; i < ends.length; i++) u += ends[i]; return [ s, t, u ]; };
check('other sizes', [ ...sizes(4), ...sizes(12), ...sizes(3), ...sizes(0), ...sizes(7) ], '10,7,1027,78,7,10275,6,0,0,0,0,0,28,7,2568');

// the same bytes seen by two
const wide = new Int32Array(bytes.buffer, 4, 2);
const shared = () => { let s = 0; for (let i = 0; i < 8; i++) { bytes[4 + i] = i + 1; s = s * 5 + wide[i >> 2] | 0; } return s; };
check('shared bytes', shared(), '-1586217496');
const view = new DataView(bytes.buffer, 4, 8);
const viewed = n => { let s = 0; for (let i = 0; i < n; i++) { view.setUint8(i, i * 40); s += view.getInt16(i & 6) + bytes[4 + i]; } return s; };
check('through a view', [ viewed(8), error(() => viewed(9)) ], "-15116,'RangeError'");

// one that gets another value
let now = new Uint8Array([ 1, 2, 3 ]);
const swap = n => { let s = 0; for (let i = 0; i < now.length; i++) { s = s * 10 + now[i]; if (i === n) now = new Uint8Array([ 9, 8, 7, 6, 5 ]); } return s; };
check('another one', [ swap(9), swap(1), swap(9) ], '123,12765,98765');
let later;
const missing = () => { let s = 0; for (let i = 0; i < later.length; i++) s += later[i]; return s; };
check('none yet', error(missing), "'TypeError'");
later = new Uint8Array([ 3, 4 ]);
check('then one', missing(), '7');
later = null;
check('none again', error(missing), "'TypeError'");
const rounds = (a, n) => { let s = 0; for (let i = 0; i < n; i++) for (let k = 0; k < a.length; k++) s += a[k]; return s; };
check('null in a loop never run', [ rounds(null, 0), error(() => rounds(null, 1)), rounds(new Uint8Array(0), 3), rounds(new Uint8Array([ 2, 3 ]), 3) ], "0,'TypeError',0,15");
