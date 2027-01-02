// loops over arrays of numbers run a copy without type checks
// these are the values it has to hand to the general loop, and the ones C computes differently
const num = x => Object.is(x, -0) ? '-0' : String(x);
const check = (name, got, want) => {
  if (num(got) !== num(want)) throw new Error(name + ': got ' + num(got) + ', want ' + num(want));
};
const show = a => {
  const out = [];
  for (let i = 0; i < a.length; i++) out.push(i in a ? num(a[i]) : '-');
  return out.join(' ');
};
const error = f => {
  try { return f(); } catch (e) { return e.name; }
};
let order = '';
const thing = (name, v) => ({ valueOf() { order += name; return v; } });

// reads
const sum = (a, n) => { let s = 0; for (let i = 0; i < n; i++) s += a[i]; return s; };
check('sum', sum([ 1, 2.5, 3 ], 3), 6.5);
check('sum past the end', sum([ 1, 2, 3 ], 4), NaN);
check('sum of a hole', sum([ 1, , 3 ], 3), NaN);
check('sum past the capacity', (() => { const a = [ 1, 2 ]; a.length = 500; return sum(a, 500); })(), NaN);
check('sum with a string', sum([ 1, 2, 'a', 3 ], 4), '3a3');
check('sum with others', sum([ 1, true, null, false, 3 ], 5), 5);
check('sum of -0', sum([ -0, -0 ], 2), 0);
check('sum of infinities', sum([ 1, Infinity, -Infinity ], 3), NaN);
check('sum of objects', sum([ thing('a', 1), 2, thing('b', 3) ], 3) + order, '6ab');
check('sum of nothing', error(() => sum(undefined, 0)), 0);
check('sum of undefined', error(() => sum(undefined, 1)), 'TypeError');
check('sum of an object', sum({ 0: 1, 1: 2 }, 2), 3);
check('sum of a string', sum('123', 3), '0123');
check('sum of bigints', error(() => sum(new BigInt64Array(2), 2)), 'TypeError');
check('sum of floats', sum(new Float32Array([ 0.5, 0.1 ]), 2), 0.5 + Math.fround(0.1));
let reads = 0;
check('sum with a getter', sum(Object.defineProperty([ 1, 2, 3, 4 ], 1, { get() { reads++; return 10; } }), 4) + reads, 19);

const least = (a, n) => { let s = -0; for (let i = 0; i < n; i++) s = s * a[i]; return s; };
check('-0 times 1', least([ 1, 1 ], 2), -0);
check('-0 times -1', least([ -1 ], 1), 0);

const some = a => { let c = 0; for (let i = 0; i < a.length; i++) if (a[i]) c++; else c += 100; return c; };
check('truthy numbers', some([ 1, 0, -0, NaN, 0.5 ]), 302);
check('truthy others', some([ 1, '', 'a', null, undefined, {}, , false, true, 0 ]), 604);

// writes
const fill = (a, from, step, n) => { for (let i = 0; i < n; i++) a[i] = from + i * step; return a; };
check('fill', show(fill([], 1, 1, 5)), '1 2 3 4 5');
check('fill with -0 and NaN', show(fill([ 1, 2, 3 ], -0, -0, 2)) + show(fill([ 1, 2 ], NaN, 1, 2)), '-0 -0 3NaN NaN');
check('fill holes', show(fill([ , , 1, , ], 1, 1, 3)), '1 2 3 -');
check('fill past the end', show(fill([ 9, 9 ], 0, 1, 12)), '0 1 2 3 4 5 6 7 8 9 10 11');
check('fill past the end of typed arrays', show(fill(new Int16Array(3), 0, 1, 6)), '0 1 2');
check('fill an object', JSON.stringify(fill({}, 1, 1, 2)), '{"0":1,"1":2}');

const copy = (a, b) => { for (let i = 0; i < b.length; i++) a[i] = b[i]; return a; };
const odd = [ 1.5, 2.5, -1.5, 300, -300, 4294967299.5, -2147483649, 1e20, NaN, Infinity, -0 ];
check('Int8Array', show(copy(new Int8Array(11), odd)), '1 2 -1 44 -44 3 -1 0 0 0 0');
check('Uint8Array', show(copy(new Uint8Array(11), odd)), '1 2 255 44 212 3 255 0 0 0 0');
check('Uint8ClampedArray', show(copy(new Uint8ClampedArray(11), odd)), '2 2 0 255 0 255 0 255 0 255 0');
check('Int16Array', show(copy(new Int16Array(11), odd)), '1 2 -1 300 -300 3 -1 0 0 0 0');
check('Uint16Array', show(copy(new Uint16Array(11), odd)), '1 2 65535 300 65236 3 65535 0 0 0 0');
check('Int32Array', show(copy(new Int32Array(11), odd)), '1 2 -1 300 -300 3 2147483647 1661992960 0 0 0');
check('Uint32Array', show(copy(new Uint32Array(11), odd)), '1 2 4294967295 300 4294966996 3 2147483647 1661992960 0 0 0');
check('Float32Array', show(copy(new Float32Array(11), odd)), '1.5 2.5 -1.5 300 -300 4294967296 -2147483648 100000002004087730000 NaN Infinity -0');
check('Float64Array', show(copy(new Float64Array(11), odd)), show(odd));
check('Array', show(copy([], odd)), show(odd));
check('strings to Uint8Array', show(copy(new Uint8Array(3), [ '7', '', 'x' ])), '7 0 0');
order = '';
check('objects to Uint8Array', show(copy(new Uint8Array(3), [ 1, thing('a', 2), thing('b', 3) ])) + order, '1 2 3ab');
check('bigints to Uint8Array', error(() => copy(new Uint8Array(3), [ 1, 2n ])), 'TypeError');

const bump = (a, n) => { for (let i = 0; i < n; i++) { a[i] += 1; a[i] *= 2; } return a; };
check('bump', show(bump([ 1, 2, 3 ], 2)), '4 6 3');
check('bump others', show(bump([ 1, 'a', , true, null, 1 ], 6)), '4 NaN NaN 4 2 4');
check('bump past the end', show(bump([ 1 ], 3)), '4 NaN NaN');
check('bump bytes', show(bump(new Uint8Array([ 127, 254, 255 ]), 4)), '0 254 0');

// memory shared between arrays
const mirror = (a, b, n) => { let s = 0; for (let i = 0; i < n; i++) { a[i] = i + 1; s += b[0]; } return s; };
const buffer = new ArrayBuffer(8);
check('two views', mirror(new Uint8Array(buffer), new Uint32Array(buffer), 4), 1 + 513 + 197121 + 67305985);
const one = [ 5, 5, 5 ];
check('one array twice', mirror(one, one, 3), 3);
const move = (a, n, by) => { for (let i = 0; i < n; i++) a[i + by] = a[i]; return a; };
check('overlapping copy', show(move([ 1, 2, 3, 4 ], 3, 1)) + show(move(new Uint8Array([ 1, 2, 3, 4 ]), 3, 1)), '1 1 1 11 1 1 1');

// buffers that change their size
const rab = new ArrayBuffer(8, { maxByteLength: 16 });
const all = new Uint8Array(rab), part = new Uint8Array(rab, 4, 4);
check('resizable', show(fill(all, 0, 2, 8)) + sum(all, 8), '0 2 4 6 8 10 12 1456');
rab.resize(10);
check('grown', show(fill(all, 1, 1, 12)) + sum(all, 10), '1 2 3 4 5 6 7 8 9 1055');
rab.resize(6);
check('shrunk', sum(part, 4) + show(fill(all, 1, 1, 12)), 'NaN1 2 3 4 5 6');

// lengths the loop changes
const extend = a => { let s = 0; for (let i = 0; i < a.length && i < 20; i++) { s += a[i]; if (i < 10) a[i + 3] = i; } return s + '/' + show(a); };
check('extend', extend([ 1, 2 ]), 'NaN/1 2 - 0 1 2 3 4 5 6 7 8 9');
check('extend 3', extend([ 1, 2, 3 ]), '51/1 2 3 0 1 2 3 4 5 6 7 8 9');
const eat = a => { let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (a[i] === 3) a.length = 4; } return s; };
check('shorten', eat([ 1, 2, 3, 4, 5, 6 ]), 10);

// counters
const visit = (from, to, by) => { let s = 0, c = 0; for (let i = from; i < to; i += by) { s += i; c++; } return c + '/' + s; };
check('fractional', visit(0.5, 3, 1) + ' ' + visit(0, 1.1, 0.25), '3/4.5 5/2.5');
check('past 2^31', visit(2147483646, 2147483650, 1), '4/8589934590');
check('past 2^32', visit(4294967294, 4294967298, 1), '4/17179869182');
check('up to 2^53', visit(9007199254740989, 9007199254740992, 1), '3/27021597764222972');
check('from -0', visit(-0, 2, 1), '2/1');
check('no bound', visit(0, NaN, 1) + ' ' + visit(0, undefined, 1), '0/0 0/0');
check('others', visit('1', 2, 1) + ' ' + visit(true, '3', 1), '1/01 2/3');
order = '';
check('bound that is an object', visit(0, thing('b', 3), 1) + order, '3/3bbbb');
const down = (a, i) => { let s = 0; while (i--) s = s * 10 + a[i]; return s + '/' + i; };
check('down', down([ 1, 2, 3 ], 3), '321/-1');
check('down from inside', down([ 1, 2, 3 ], 2) + down([ 1, 2, 3 ], 0), '21/-10/-1');
const index = (a, from, by, n) => { let s = 0; for (let i = 0; i < n; i++) { s += a[from + i * by]; } return s; };
check('fractional index', index([ 1, 2, 3 ], 0, 0.5, 2), NaN);
check('negative index', index([ 1, 2, 3 ], -1, 1, 3), NaN);
check('-0 as index', index([ 1, 2, 3 ], -0, -0, 2), 2);
check('negative index with a value', index(Object.assign([ 1, 2 ], { '-1': 10 }), -1, 1, 3), 13);

// int32
const random = (x, n) => { for (let i = 0; i < n; i++) x = (x * 1103515245 + 12345) & 0x7fffffff; return x; };
check('product past 2^53', random(1, 20), 716526336);
const mix = (a, h) => { for (let i = 0; i < a.length; i++) { h = (h << 5) - h + a[i] | 0; h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h += h << 3; } return h; };
check('mix', mix([ 1, 2, 3, 4294967295, -2147483648 ], 7), 2139040022);
check('mix others', mix([ 1.9, NaN, Infinity, -1.9, 1e20 ], 7), 1315065860);
const shift = (x, n) => { let s = 0; for (let i = 0; i < n; i++) s += (x << i) + (x >> i) + (x >>> i); return s; };
check('shift', shift(-5, 40), 12851346076);
check('shift 2^32', shift(4294967301.5, 3), 51);
const wrap = (x, n) => { for (let i = 0; i < n; i++) x = x + x | 0; return x; };
check('wrap', wrap(1, 31) + ' ' + wrap(3, 30), '-2147483648 -1073741824');
const halve = (x, n) => { for (let i = 0; i < n; i++) x = x / 2 | 0; return x; };
check('halve', halve(-2147483648, 3) + ' ' + halve(4294967295, 1), '-268435456 2147483647');
const negate = (a, n) => { let s = 0; for (let i = 0; i < n; i++) s = -a[i]; return s; };
check('negated 0', negate([ 0 ], 1), -0);
check('negated -2^31', negate(new Int32Array([ -2147483648 ]), 1), 2147483648);
const maths = (a, n) => { let s = 0; for (let i = 0; i < n; i++) s += Math.abs(a[i]) + Math.floor(a[i]) + Math.max(a[i], 0) + Math.min(a[i], -0) + Math.sqrt(a[i]); return s; };
check('maths', maths([ 4, 9 ], 2), 44);
check('maths with NaN', maths([ 4, NaN ], 2), NaN);
const extreme = (a, b, n) => { let s = 0; for (let i = 0; i < n; i++) s = Math.max(a[i], b[i]) / Math.min(b[i], a[i]); return s; };
check('max and min of zeros', 1 / extreme([ -0 ], [ 1 ], 1) + ' ' + extreme([ 1 ], [ -0 ], 1), '0 -Infinity');

// rows
const total = m => { let s = 0; for (let i = 0; i < m.length; i++) for (let j = 0; j < m[i].length; j++) s += m[i][j]; return s; };
check('rows', total([ [ 1 ], [ 2, 3 ], [], [ 4 ] ]), 10);
check('rows of others', total([ [ 1 ], new Uint8Array([ 2, 3 ]), 'ab', {}, 5 ]), '6ab');
check('missing row', error(() => total([ [ 1 ], , [ 2 ] ])), 'TypeError');
const addRow = (m, to, from, n) => { for (let j = 0; j < n; j++) m[to][j] += m[from][j]; return m; };
check('two rows', addRow([ [ 1, 2 ], [ 3, 4 ] ], 0, 1, 2).map(show).join(), '4 6,3 4');
check('one row twice', addRow([ [ 1, 2 ], [ 3, 4 ] ], 1, 1, 2).map(show).join(), '1 2,6 8');
const same = [ 1, 2 ];
check('equal rows', addRow([ same, same ], 0, 1, 2).map(show).join(), '2 4,2 4');
const knot = [ 1, 2, 3 ];
knot[1] = knot;
const setRow = (m, r, v, n) => { for (let j = 0; j < n; j++) m[r][j] = v; };
error(() => setRow(knot, 1, 7, 3));
check('array in itself', show(knot), '7 7 3');
const firsts = (m, n) => { let s = 0; for (let i = 0; i < n; i++) { m[0] = m[i + 1]; s += m[0][0]; } return s; };
check('replaced row', firsts([ [ 1 ], [ 2 ], [ 3 ] ], 2), 5);

// branches that are left to the general loop
const seen = [];
const rare = (a, n) => {
  let s = 0;
  for (let i = 0; i < n; i++) {
    a[i] += 1;
    s += a[i];
    if (a[i] === 3) { seen.push(s); a[i] = 10; }
    s += 100;
  }
  return s;
};
const values = [ 1, 2, 3, 2, 5 ];
check('call in a branch', rare(values, 5) + '/' + show(values) + '/' + seen.join(), '518/2 10 4 10 6/105,312');
const find = (a, x) => { for (let i = 0; i < a.length; i++) { a[i]++; if (a[i] === x) return i; } return -1; };
const found = [ 1, 2, 3 ];
check('return in a branch', find(found, 3) + '/' + show(found), '1/2 3 3');
const guard = (a, n) => { let i = 0; try { for (; i < n; i++) { a[i] = i; if (i === 2) throw new RangeError('two'); } } catch (e) { return e.name + i; } return i; };
check('throw in a branch', guard([ 9, 9, 9, 9 ], 4) + guard([ 9 ], 2), 'RangeError22');

// strings
const hash = (s, n) => { let h = 0; for (let i = 0; i < n; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
check('bytes', hash('abc', 3), 96354);
check('two bytes', hash('aé€😀', 5), 106333543);
check('past the end', hash('abc', 4) + ' ' + hash('', 1), '0 0');
check('string object', hash(new String('abc'), 3), 96354);
check('another charCodeAt', hash({ charCodeAt: i => i + 1 }, 3), 1026);
check('no string', error(() => hash(5, 1)), 'TypeError');

// what a loop leaves behind
const search = (m, x) => {
  let steps = 0;
  outer: for (let i = 0; i < m.length; i++) {
    for (let j = 0; j < 3; j++) {
      if (m[i][j] < 0) continue outer;
      if (m[i][j] === x) break outer;
      steps++;
    }
  }
  return steps;
};
check('labels', search([ [ 1, 2, 3 ], [ 1, -1, 5 ], [ 1, 5, 2 ] ], 5), 5);
const ends = a => { let last, i; for (i = 0; i < 3; i++) last = a[i] * 2; return last + '/' + i; };
check('last values', ends([ 1, 2, 3 ]) + ' ' + ends([ 1, 2, 'x' ]), '6/3 NaN/3');
const both = (a, x) => { for (let i = 0; i < a.length; i++) { x += a[i] / 2; x = a[i] > x; } return x; };
check('number and boolean', both([ 1, 2, 3 ], 0.5) + ' ' + both([ 1, 2, 3 ], 5), 'true true');
const both2 = (a, x) => { for (let i = 0; i < a.length; i++) { x = a[i] > 1; if (x) x = a[i]; } return x; };
check('boolean or number', both2([ 1, 2 ], 0) + ' ' + both2([ 2, 1 ], 0), '2 false');
check('completion', eval('var s = 0; for (var i = 0; i < 4; i++) { s += i; }'), 6);
check('empty completion', eval('3; for (var i = 0; i < 0; i++) { i; }'), undefined);

// names the copies use for themselves
const add = (a, b) => { let n0 = 0, n1 = 5; while (n0 < 3) { b[n0] = a[n0] + n1; n0++; n1++; } return n0 + ' ' + n1 + ' ' + show(b); };
check('n0', add([ 1, 2, 3, 4 ], [ 0, 0, 0, 0 ]), '3 8 6 8 10 0');
const was = (a, n) => { let was_i = 0, i = 0, s = 0; while (i < n) { was_i = was_i + 2; s += a[i] + was_i; i++; } return s + ' ' + was_i + ' ' + i; };
check('was_i', was([ 1, 2, 3, 'x', 5, 6 ], 5), '18x815 10 5');
const last = (a, n) => { let ran = 0, x; for (let i = 0; i < n; i++) { ran = ran + 1 | 0; x = a[i] + ran; } return ran + ' ' + x; };
check('ran', last([ 1, 2, 3, 4, 5, 6 ], 5), '5 10');

// a store that a continue skipped is not taken back
const skipping = (a, b) => {
  let i = -1, n = 0;
  do { i++; if (a[i] > 5) continue; a[i] = 1; n++; } while (b[i] > 0);
  return [ a.join(), i, n ].join(' ');
};
check('store before a continue', skipping([ 1, 2, 9, 3 ], [ 1, 1, 'x', 0 ]), '1,1,9,3 2 2');
const stepping = (a, by) => {
  let n = 0;
  for (let i = 0; i < a.length; i += by[i]) { if (a[i] > 5) continue; a[i] = 1; n++; }
  return [ a.join(), n ].join(' ');
};
check('store before a continue and an odd step', stepping([ 4, 2, 9, 3, 7 ], [ 1, 1, '1', 1, 1, 1 ]), '1,1,9,3,7 2');

// rows in the body and in what moves the loop on
const pairs = [];
for (let i = 0; i < 40; i++) pairs.push([ i % 3 + 1, i * 10 ]);
const rowsInTest = (m, n) => {
  let s = 0, i = 0, j = 0, c = 0;
  do { j = i & 1; s += m[i][1]; c++; } while ((i += m[j][0] + m[i][0]) < n);
  return [ s, i, j, c ].join(' ');
};
check('rows in the test', rowsInTest(pairs, 20), '600 20 0 7');
const rowsInStep = (m, n) => {
  let s = 0, c = 0;
  for (let i = 0; i < n; i += m[i ^ 1][0] + m[i][0]) { s += m[i][1]; c++; }
  return [ s, c ].join(' ');
};
check('rows in the step', rowsInStep(pairs, 20), '540 6');
