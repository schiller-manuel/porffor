// loops with variables that hold objects, lists or null, which their fast copies keep as they are
const lines = [];
const print = (...values) => {
  lines.push(values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null && !Array.isArray(x) ? JSON.stringify(x) : String(x)).join(' '));
};

// variables that hold objects or lists in loops
class V { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } }
const pts = [];
for (let i = 0; i < 50; i++) pts.push(new V(i, i * 0.5, 100 - i));

function sum1(list) { let s = 0; for (let i = 0; i < list.length; i++) { const p = list[i]; s += p.x * p.y + p.z; } return s; }
print('sum1', sum1(pts));
function sum2(list) { let s = 0; for (const p of list) s += p.x * p.y - p.z; return s; }
print('sum2', sum2(pts));
function pairs(list) {
  let s = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const q = list[j];
      const dx = p.x - q.x, dy = p.y - q.y;
      s += dx * dx + dy * dy;
      q.z += 1;
      p.z -= 0.5;
    }
  }
  return s;
}
print('pairs', pairs(pts), pts[3].z, pts[49].z, pts[0].z);
function chain(n) {
  let node = null;
  for (let i = 0; i < n; i++) node = { value: i, next: node };
  let s = 0, count = 0;
  while (node !== null) { s += node.value; node = node.next; count++; }
  return [ s, count ];
}
print('chain', JSON.stringify(chain(100)));
function chain2(n) {
  let node = null;
  for (let i = 0; i < n; i++) node = { value: i, next: node };
  let s = 0;
  while (node) { s += node.value; node = node.next; }
  return s;
}
print('chain2', chain2(100));
function best(list) {
  let b = null;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (b === null || p.y > b.y) b = p;
  }
  return b;
}
print('best', JSON.stringify(best(pts)));
function best2(list) {
  let b = null, at = -1;
  for (let i = 0; i < list.length; i++) {
    const v = list[i].z;
    if (b === null || v > b) { b = v; at = i; }
  }
  return [ b, at ];
}
print('best2', JSON.stringify(best2(pts)));
function find(list, x) { for (let i = 0; i < list.length; i++) if (list[i] === x) return i; return -1; }
print('find', find(pts, pts[17]), find(pts, null), find(pts, undefined), find(pts, {}));
function find2(list, x) { let at = -1; for (let i = 0; i < list.length; i++) { const p = list[i]; if (p === x) at = i; } return at; }
print('find2', find2(pts, pts[17]), find2(pts, null), find2([ 1, null, 'a', undefined, 'b' + 'c', NaN ], 'bc'), find2([ 1, null, 'a', undefined ], undefined), find2([ 1, NaN ], NaN), find2([ 1, -0 ], 0));
const m = []; for (let i = 0; i < 8; i++) { m.push([]); for (let j = 0; j < 9; j++) m[i].push(i * j + 0.25); }
function rows(m) { let s = 0; for (let i = 0; i < m.length; i++) { const row = m[i]; for (let j = 0; j < row.length; j++) s += row[j]; } return s; }
print('rows', rows(m));
function rows2(m) { for (let i = 0; i < m.length; i++) { const row = m[i], next = m[(i + 1) % m.length]; for (let j = 0; j < row.length; j++) row[j] = next[j] * 0.5 + row[j]; } }
rows2(m); print('rows2', rows(m), JSON.stringify(m[7]));
function nulls(list) { let s = 0, none = 0; for (let i = 0; i < list.length; i++) { const p = list[i]; if (p) s += p.x; else none++; } return [ s, none ]; }
print('nulls', JSON.stringify(nulls([ ...pts.slice(0, 5), null, pts[9], undefined, 0, '', pts[2] ])));
print('holes', JSON.stringify(nulls([ pts[1], , pts[2], , ])));
print('others', JSON.stringify(nulls([ pts[1], { y: 1, x: 2 }, { x: 5 }, [ 4 ], 'abc', 7 ])));

{
  class V { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } }
  const dist = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); };
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push(new V(i % 7, i % 5, i));
  function near(list) {
    let total = 0;
    for (let i = 0; i < list.length; i++) {
      let min = Infinity;
      for (let j = 0; j < list.length; j++) if (i !== j) { const d = dist(list[i], list[j]); if (d < min) min = d; }
      total += min;
    }
    return total;
  }
  print('near', near(pts));
  const pick = (list, i) => list[i];
  function picked(list) { let s = 0; for (let i = 0; i < list.length; i++) { const p = pick(list, i); s += p.x; } return s; }
  print('picked', picked(pts));
  const choose = (a, b) => { if (a.x > b.x) return a; return b; };
  function chosen(list) { let s = 0; for (let i = 1; i < list.length; i++) s += choose(list[i - 1], list[i]).x; return s; }
  print('chosen', chosen(pts));
  const bodies = []; for (let i = 0; i < 12; i++) bodies.push({ pos: { x: i, y: 2 * i }, vel: { x: 1, y: -1 }, mass: 1 + i / 4, kids: [ i, i + 1, i + 2 ] });
  function step(list, dt) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      b.pos.x += b.vel.x * dt;
      b.pos.y += b.vel.y * dt;
    }
  }
  step(bodies, 0.5); step(bodies, 0.25);
  print('step', JSON.stringify(bodies[3]), JSON.stringify(bodies[11]));
  function kids(list) { let s = 0; for (let i = 0; i < list.length; i++) { const b = list[i]; for (let j = 0; j < b.kids.length; j++) s += b.kids[j] * b.mass; } return s; }
  print('kids', kids(bodies));
  function kids2(list) { let s = 0; for (const b of list) { const k = b.kids; for (let j = 0; j < k.length; j++) { k[j] += 1; s += k[j]; } } return s; }
  print('kids2', kids2(bodies), JSON.stringify(bodies[5].kids));
  const shapes = []; for (let i = 0; i < 30; i++) shapes.push(i % 3 === 0 ? { type: 'circle', r: i } : i % 3 === 1 ? { type: 'square', a: i } : { type: 'rect', w: i, h: 2 });
  function area(list) {
    let s = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.type === 'circle') s += p.r * p.r * 3;
      else if (p.type === 'square') s += p.a * p.a;
      else s += p.w * p.h;
    }
    return s;
  }
  print('area', area(shapes));
  function types(list, t) { let n = 0; for (let i = 0; i < list.length; i++) if (list[i].type === t) n++; return n; }
  print('types', types(shapes, 'circle'), types(shapes, 'ci' + 'rcle'), types(shapes, 5), types(shapes, undefined), types([ { type: 1 }, { type: 2 }, { type: 1 } ], 1));
  function other(list, x) { let s = 0; for (let i = 0; i < list.length; i++) { const p = list[i]; if (p !== x) s += p.z; } return s; }
  print('other', other(pts, pts[4]), other(pts, null), other(pts, pts));
  function mixed(list) { let s = 0, n = 0; for (let i = 0; i < list.length; i++) { const v = list[i]; if (v === null) n++; else s += v; } return [ s, n ]; }
  print('mixed', JSON.stringify(mixed([ 1, 2, null, 4.5, null ])), JSON.stringify(mixed([ 1, 'a', null, 4.5 ])), JSON.stringify(mixed([ 1, undefined, null, 4.5 ])), JSON.stringify(mixed([ 1, , 2 ])), JSON.stringify(mixed([ true, 1, null ])));
  function mixed2(list) { let s = 0, n = 0; for (let i = 0; i < list.length; i++) { const v = list[i]; if (v == null) n++; else if (v != undefined) s += v; } return [ s, n ]; }
  print('mixed2', JSON.stringify(mixed2([ 1, 2, null, 4.5, undefined, 0 ])));
  function last(list) { let p, q = null; for (let i = 0; i < list.length; i++) { q = p; p = list[i]; } return [ p, q ]; }
  print('last', JSON.stringify(last(pts)), JSON.stringify(last([])), JSON.stringify(last([ 1 ])));
  function lazy(list, k) { let s = 0; for (let i = 0; i < list.length; i++) { let p; if (i % 2 === k) p = list[i]; if (p) s += p.x; if (p === undefined) s += 1000; } return s; }
  print('lazy', lazy(pts, 0), lazy(pts, 1), lazy(pts, 2));
  function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const p = a[i], q = b[i]; s += p[0] * q[0] + p[1] * q[1]; } return s; }
  print('dot', dot([ [ 1, 2 ], [ 3, 4 ] ], [ [ 5, 6 ], [ 7, 8 ] ]), dot([ [ 1, 2 ], [ 3 ] ], [ [ 5, 6 ], [ 7, 8 ] ]), dot([ new Float64Array([ 1, 2 ]) ], [ [ 5, 6 ] ]));
  const chunks = [ new Float32Array([ 1, 2, 3.5 ]), new Float32Array([ 4, 5 ]), new Float32Array(3) ];
  function flat(list) { let s = 0; for (const c of list) for (let j = 0; j < c.length; j++) s += c[j]; return s; }
  print('flat', flat(chunks), flat([ [ 1, 2 ], new Uint8Array([ 3 ]) ]));
  function grow(lists) { for (let i = 0; i < lists.length; i++) { const l = lists[i]; for (let k = l.length; k < 10; k++) l[k] = k * i; } return JSON.stringify(lists); }
  print('grow', grow([ [], [ 1 ], [ 1, 2, 3 ] ]));
  function grow2(l, n) { for (let i = 0; i < n; i++) { const x = l; x[i] = i + 0.5; } return JSON.stringify(l); }
  print('grow2', grow2([], 5));
}

{
  // typed arrays, matrices and lists in variables; runs with this.elements
  const J = x => JSON.stringify(x);
  class M4 {
    constructor() { this.elements = [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ]; }
    mul(a, b) {
      const ae = a.elements, be = b.elements, te = this.elements;
      const a11 = ae[0], a12 = ae[4], a13 = ae[8], a14 = ae[12];
      const a21 = ae[1], a22 = ae[5], a23 = ae[9], a24 = ae[13];
      const b11 = be[0], b12 = be[4], b13 = be[8], b14 = be[12];
      const b21 = be[1], b22 = be[5], b23 = be[9], b24 = be[13];
      te[0] = a11 * b11 + a12 * b21; te[4] = a11 * b12 + a12 * b22; te[8] = a11 * b13 + a12 * b23 + a13; te[12] = a11 * b14 + a12 * b24 + a14;
      te[1] = a21 * b11 + a22 * b21; te[5] = a21 * b12 + a22 * b22; te[9] = a21 * b13 + a22 * b23 + a23; te[13] = a21 * b14 + a22 * b24 + a24;
      return this;
    }
  }
  const A = new M4, B = new M4, C = new M4;
  for (let i = 0; i < 16; i++) { A.elements[i] = i + 0.5; B.elements[i] = 16 - i; }
  C.mul(A, B); print('mul', J(C)); C.mul(C, C); print('mul2', J(C));
  B.elements = new Float32Array(B.elements); C.mul(A, B); print('mul3', J(C)); A.elements = [ 1, 2, 3 ]; C.mul(A, B); print('mul4', J(C.elements.map(String)));
  B.elements = null; try { C.mul(A, B); } catch (e) { print('mul5', e.constructor.name); }
  function life(grid) {
    const h = grid.length, w = grid[0].length, out = [];
    for (let y = 0; y < h; y++) {
      const row = [];
      const up = grid[(y + h - 1) % h], here = grid[y], down = grid[(y + 1) % h];
      for (let x = 0; x < w; x++) {
        const l = (x + w - 1) % w, r = (x + 1) % w;
        const n = up[l] + up[x] + up[r] + here[l] + here[r] + down[l] + down[x] + down[r];
        row.push(n === 3 || (n === 2 && here[x]) ? 1 : 0);
      }
      out.push(row);
    }
    return out;
  }
  let g = [ [ 0, 1, 0, 0, 0 ], [ 0, 0, 1, 0, 0 ], [ 1, 1, 1, 0, 0 ], [ 0, 0, 0, 0, 0 ], [ 0, 0, 0, 0, 0 ] ];
  for (let i = 0; i < 7; i++) g = life(g); print('life', J(g));
  function matmul(a, b, n) {
    const c = []; for (let i = 0; i < n; i++) c.push(new Array(n).fill(0));
    for (let i = 0; i < n; i++) { const ai = a[i], ci = c[i]; for (let k = 0; k < n; k++) { const aik = ai[k], bk = b[k]; for (let j = 0; j < n; j++) ci[j] += aik * bk[j]; } }
    return c;
  }
  const ma = [], mb = []; for (let i = 0; i < 7; i++) { ma.push([]); mb.push(new Float64Array(7)); for (let j = 0; j < 7; j++) { ma[i].push(i + j); mb[i][j] = i - j; } }
  print('matmul', J(matmul(ma, ma, 7)), J(matmul(ma, mb, 7)));
  function either(p, q, flag) { const t = flag ? p : q; let s = 0; for (let i = 0; i < t.length; i++) s += t[i]; return s; }
  print('either', either([ 1, 2 ], new Uint8Array([ 5, 6 ]), true), either([ 1, 2 ], new Uint8Array([ 5, 6 ]), false));
  function swapping(n) { let a = new Array(8).fill(1), b = new Array(8).fill(0); for (let r = 0; r < n; r++) { for (let i = 0; i < 8; i++) b[i] = a[i] + a[(i + 1) & 7] * 0.5; const t = a; a = b; b = t; } return J([ a, b ]); }
  print('swapping', swapping(1), swapping(2), swapping(5));
  function buckets(list, n) { const out = []; for (let i = 0; i < n; i++) out.push([]); for (let i = 0; i < list.length; i++) { const b = out[list[i] % n]; b.push(list[i]); } return J(out); }
  print('buckets', buckets([ 5, 3, 8, 1, 9, 2 ], 3));
  function lens(lists) { let n = 0; for (let i = 0; i < lists.length; i++) { const l = lists[i]; n += l.length; } return n; }
  print('lens', lens([ [ 1 ], [ 1, 2 ], new Uint8Array(4) ]), lens([ [ 1 ], 'abc', { length: 5 } ]), lens([ [], [ , , ] ]));
  function firsts(lists) { let n = 0; for (const [ a, b ] of lists) n += a * b; return n; }
  print('firsts', firsts([ [ 1, 2 ], [ 3, 4 ] ]));
  function tail(l) { let s = 0; for (let i = 0; i < l.length; i++) { const v = l[i]; if (v === undefined) s += 1; else if (v === null) s += 10; else if (v === 'x') s += 100; else if (v === true) s += 1000; else if (v === 5) s += 10000; } return s; }
  print('tail', tail([ undefined, null, 'x', true, 5, , 'X', false, 6, {}, [], -0, NaN ]));
  function strs(l) { let n = 0; for (let i = 0; i < l.length; i++) { const s = l[i]; for (let j = 0; j < s.length; j++) n += s.charCodeAt(j); } return n; }
  print('strs', strs([ 'abc', 'é', '€uro', '' ]));
  function sparse(n) { const l = []; l[5] = { x: 1 }; let s = 0; for (let i = 0; i < n; i++) { const p = l[i]; if (p !== undefined) s += p.x; } return s; }
  print('sparse', sparse(10));
  function resizable() { const buf = new ArrayBuffer(4, { maxByteLength: 8 }), u = new Uint8Array(buf); u.fill(3); const l = [ u, new Uint8Array([ 1, 2 ]) ]; let s = 0; for (let i = 0; i < l.length; i++) { const t = l[i]; for (let j = 0; j < t.length; j++) s += t[j]; } return s; }
  print('resizable', resizable());
}

{
  // the first thing a loop ever sees is no object
  function a(list) { let s = 0; for (let i = 0; i < list.length; i++) { const p = list[i]; s += p.x; } return s; }
  try { print(a([ undefined ])); } catch (e) { print('a', e.constructor.name); }
  function b(list) { let s = 0; for (let i = 0; i < list.length; i++) { const p = list[i]; s += p.x; } return s; }
  print(b([ 5 ]), b([ 'text' ]), b([ [ 1 ] ]), b([ true ]));
  function c(list) { let s = 0; for (let i = 0; i < list.length; i++) s += list[i].x; return s; }
  try { print(c([ null ])); } catch (e) { print('c', e.constructor.name); }
  function d(list) { for (let i = 0; i < list.length; i++) { const p = list[i]; p.x = i; } return list.length; }
  print(d([ 5 ]), d([ 'text', 7 ]));
  function e(node) { let s = 0; while (node !== null) { s += node.v; node = node.next; } return s; }
  try { print(e(undefined)); } catch (x) { print('e', x.constructor.name); }
  function f(list) { let s = 0; for (const p of list) s += p.x + p.y; return s; }
  try { print(f([ , 1 ])); } catch (x) { print('f', x.constructor.name); }
  print(f([ 1 ]), f([ { x: 1, y: 2 } ]));
}

{
  // objects read with an index in loops
  const show = (name, v) => print(name, JSON.stringify(v));
  const codes = { 34: 5, 38: 7, 39: 'x', 60: 9.5 };
  function sum(text) { let s = 0; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i), e = codes[c]; if (e !== undefined) s += e; else s += c / 256; } return s; }
  function escapes(text) { let n = 0; for (let i = 0; i < text.length; i++) if (codes[text.charCodeAt(i)]) n++; return n; }
  const table = { 0: { x: 1, y: 2 }, 1: { x: 3, y: 4 }, 2: { x: 5, y: 6 } };
  function objs(t, n) { let s = 0; for (let i = 0; i < n; i++) { const p = t[i]; s += p.x * p.y; } return s; }
  function store(t, n) { for (let i = 0; i < n; i++) t[i] = i * 0.5; return t; }
  show('sum', sum('a"b&c<d'));
  show('sum text', sum('a"\'<d'));
  show('escapes', escapes('a"b&c<d"" zzz'));
  show('objs', objs(table, 3));
  show('objs list', objs([{ x: 1, y: 2 }, { x: 0.5, y: 8 }], 2));
  show('store', store({}, 5));
  show('store list', store([], 5));
  show('store both', store({ length: 2, a: 1 }, 3));
}

const expected = [
  'sum1 23987.5',
  'sum2 16437.5',
  'pairs 650781.25 77 100 75.5',
  'chain [4950,100]',
  'chain2 4950',
  'best {"x":49,"y":24.5,"z":100}',
  'best2 [100,49]',
  'find 17 -1 -1 -1',
  'find2 17 -1 4 3 -1 1',
  'rows 1026',
  'rows2 1548.5625 [0.4375,7.6875,14.9375,22.1875,29.4375,36.6875,43.9375,51.1875,58.4375]',
  'nulls [21,4]',
  'holes [3,2]',
  'others [null,0]',
  'near 30',
  'picked 115',
  'chosen 145',
  'step {"pos":{"x":3.75,"y":5.25},"vel":{"x":1,"y":-1},"mass":1.75,"kids":[3,4,5]} {"pos":{"x":11.75,"y":21.25},"vel":{"x":1,"y":-1},"mass":3.75,"kids":[11,12,13]}',
  'kids 663',
  'kids2 270 [6,7,8]',
  'area 10850',
  'types 10 10 0 0 2',
  'other 776 780 780',
  'mixed [7.5,2] ["1a4.5",1] [null,1] [null,0] [2,1]',
  'mixed2 [7.5,2]',
  'last [{"x":4,"y":4,"z":39},{"x":3,"y":3,"z":38}] [null,null] [1,null]',
  'lazy 20058 20057 40000',
  'dot 70 NaN 17',
  'flat 15.5 6',
  'grow [[0,0,0,0,0,0,0,0,0,0],[1,1,2,3,4,5,6,7,8,9],[1,2,3,6,8,10,12,14,16,18]]',
  'grow2 [0.5,1.5,2.5,3.5,4.5]',
  'mul {"elements":[75.5,106.5,0,0,55.5,78.5,0,0,44,60,1,0,28,36,0,1]}',
  'mul2 {"elements":[11611,16401,0,0,8547,12073,0,0,6696,9456,1,0,4140,5844,0,1]}',
  'mul3 {"elements":[75.5,106.5,0,0,55.5,78.5,0,0,44,60,1,0,28,36,0,1]}',
  'mul4 ["NaN","NaN","0","0","NaN","NaN","0","0","NaN","NaN","1","0","NaN","NaN","0","1"]',
  'mul5 TypeError',
  'life [[0,0,0,0,0],[0,0,0,0,0],[0,0,1,0,0],[0,0,0,1,1],[0,0,1,1,0]]',
  'matmul [[91,112,133,154,175,196,217],[112,140,168,196,224,252,280],[133,168,203,238,273,308,343],[154,196,238,280,322,364,406],[175,224,273,322,371,420,469],[196,252,308,364,420,476,532],[217,280,343,406,469,532,595]] [[91,70,49,28,7,-14,-35],[112,84,56,28,0,-28,-56],[133,98,63,28,-7,-42,-77],[154,112,70,28,-14,-56,-98],[175,126,77,28,-21,-70,-119],[196,140,84,28,-28,-84,-140],[217,154,91,28,-35,-98,-161]]',
  'either 3 11',
  'swapping [[1.5,1.5,1.5,1.5,1.5,1.5,1.5,1.5],[1,1,1,1,1,1,1,1]] [[2.25,2.25,2.25,2.25,2.25,2.25,2.25,2.25],[1.5,1.5,1.5,1.5,1.5,1.5,1.5,1.5]] [[7.59375,7.59375,7.59375,7.59375,7.59375,7.59375,7.59375,7.59375],[5.0625,5.0625,5.0625,5.0625,5.0625,5.0625,5.0625,5.0625]]',
  'buckets [[3,9],[1],[5,8,2]]',
  'lens 7 9 2',
  'firsts 14',
  'tail 11112',
  'strs 9233',
  'sparse 1',
  'resizable 15',
  'a TypeError',
  'NaN NaN NaN NaN',
  'c TypeError',
  '1 2',
  'e TypeError',
  'f TypeError',
  'NaN 3',
  'sum 23.0390625',
  'sum text "5.37890625x9.50.390625"',
  'escapes 5',
  'objs 44',
  'objs list 6',
  'store {"0":0,"1":0.5,"2":1,"3":1.5,"4":2}',
  'store list [0,0.5,1,1.5,2]',
  'store both {"0":0,"1":0.5,"2":1,"length":2,"a":1}'
];
const failed = expected.flatMap((x, i) => lines[i] === x ? [] : [ `${lines[i]}, expected ${x}` ]);
if (failed.length > 0 || lines.length !== expected.length) throw new Error(`${lines.length} of ${expected.length} lines\n${failed.join('\n')}`);
console.log('ok');
