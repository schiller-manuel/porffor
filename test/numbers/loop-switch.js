// switch in loops, in functions that are read in place and in straight code
const lines = [];
const print = (...values) => {
  lines.push(values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null && !Array.isArray(x) ? JSON.stringify(x) : String(x)).join(' '));
};

// switch in loops and in functions read in place
const show = (name, x) => print(name + ': ' + (typeof x === 'object' ? JSON.stringify(x) : String(x)));

function counts(s) {
  let a = 0, b = 0, other = 0, last = 0;
  for (let i = 0; i < s.length; i++) {
    switch (s[i]) {
      case 'a': case 'e': case 'i': case 'o': case 'u': a++; break;
      case ' ': b++; break;
      default: other++; last = i;
    }
  }
  return [ a, b, other, last ];
}
function codes(s) {
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    switch (s.charCodeAt(i)) {
      case 97: sum += 1; break;
      case 98: sum += 10;
      case 99: sum += 100; break;
      case 32: continue;
      default: sum += 1000;
    }
    sum = (sum * 3) % 1000003;
  }
  return sum;
}
function middle(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) {
    switch (list[i]) {
      case 1: out += 1; break;
      default: out += 7; break;
      case 2: out += 2; break;
      case -3: out -= 3; break;
    }
  }
  return out;
}
function shared(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) {
    switch (list[i]) {
      case 1: out += 1; break;
      case 4: case 5: default: out += 7; break;
      case 2: out += 2;
    }
  }
  return out;
}
function doubled(list) {
  let out = 0;
  for (const x of list) {
    switch (x) {
      case 1: out += 1; break;
      case 1: out += 1000; break;
      case 2: { out += 5; if (x > 1) { out += 2; break; } out += 100; }
      case 3: out += 3; break;
    }
  }
  return out;
}
function inner(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) {
    switch (list[i]) {
      case 1:
        if (i > 3) { out += 1; break; }
        out += 50;
        if (i > 1) break;
        out += 100;
        break;
      case 2:
        for (let j = 0; j < 10; j++) { if (j === 5) break; out += j; }
        break;
      case 3: {
        const y = i * 2;
        if (y > 5) out += y;
          else break;
        out *= 2;
        break;
      }
      case 4: if (i > 2) return out + 0.5;
      case 5: out += 5;
    }
    if (out > 1e6) out -= 1e6;
  }
  return out;
}
function through(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) {
    switch (list[i]) {
      case 0: out += 1;
      case 1: out += 10;
      case 2: out += 100; break;
      case 3: out += 1000;
      default: out += 10000;
    }
  }
  return out;
}
function names(list) {
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < list.length; i++) {
    switch (list[i].kind) {
      case 'add': a += list[i].value; break;
      case 'sub': a -= list[i].value; break;
      case 'mul': b += list[i].value * 2; break;
      case '': c++; break;
      default: c += 100;
    }
  }
  return [ a, b, c ];
}
const Kind = { Add: 0, Sub: 1, Mul: 2 };
const ADD = 0, SUB = 1, MUL = 2;
function consts(list) {
  let a = 0;
  for (let i = 0; i < list.length; i++) {
    switch (list[i]) {
      case ADD: a += i; break;
      case SUB: a -= i; break;
      case MUL: a = (a * 3) % 10007; break;
    }
  }
  return a;
}
function kinds(list) {
  let a = 0;
  for (let i = 0; i < list.length; i++) {
    switch (list[i]) {
      case Kind.Add: a += i; break;
      case Kind.Sub: a -= i; break;
      case Kind.Mul: a = (a * 3) % 10007; break;
    }
  }
  return a;
}
function weight(kind, x) {
  switch (kind) {
    case 0: return x;
    case 1: return x * 2;
    case 2: x++;
    case 3: return x * 3;
    default: return -x;
  }
}
function weights(list) {
  let sum = 0;
  for (let i = 0; i < list.length; i++) sum += weight(list[i], i);
  return sum;
}
function f1(s, x, y, z) {
  switch (s) {
    case 0: return (x & y) ^ (~x & z);
    case 1: return x ^ y ^ z;
    case 2: return (x & y) ^ (x & z) ^ (y & z);
    case 3: return x ^ y ^ z;
  }
}
function sha(n) {
  let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476, e = 0xc3d2e1f0;
  for (let t = 0; t < n; t++) {
    const s = Math.floor(t / 20) % 4, T = ((a << 5 | a >>> 27) + f1(s, b, c, d) + e + 0x5a827999 + t) >>> 0;
    e = d; d = c; c = (b << 30 | b >>> 2) >>> 0; b = a; a = T;
  }
  return [ a, b, c, d, e ];
}
function rare(s) {
  let n = 0;
  const found = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    switch (c) {
      case '{': n++; break;
      case '}': n--; break;
      case '"': found.push(i); n += 3; break;
      case '\\': i++;
      case '/': found.push(-i); break;
      default: if (c > 'z') n += 2;
    }
  }
  return [ n, found ];
}
function nested(list) {
  let out = 0;
  outer: for (let i = 0; i < list.length; i++) {
    for (let j = 0; j < list.length; j++) {
      switch (list[j]) {
        case 1: switch (list[i]) { case 1: out += 1; break; case 2: continue outer; default: out += 10; } out += 1000; break;
        case 2: if (i === j) break outer; out += 3; break;
        case 3: break;
        default: out += 7;
      }
    }
    out += 0.25;
  }
  return out;
}
function whiles(s) {
  let i = 0, depth = 0, most = 0;
  while (true) {
    if (i >= s.length) break;
    switch (s.charAt(i++)) {
      case '(': if (++depth > most) most = depth; break;
      case ')': if (--depth < 0) return -i; break;
      case ';': return most * 100 + depth;
    }
  }
  return most;
}
class Lexer {
  constructor(s) { this.s = s; this.pos = 0; this.line = 1; }
  skip() {
    while (this.pos < this.s.length) {
      switch (this.s[this.pos]) {
        case '\n': this.line++;
        case ' ': case '\t': case '\r': this.pos++; break;
        default: return this.pos;
      }
    }
    return -1;
  }
}
function lexer(s) {
  const l = new Lexer(s), out = [];
  for (let i = 0; i < 20; i++) { const at = l.skip(); if (at < 0) break; out.push(at, l.line); l.pos++; }
  return out;
}
function trues(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) {
    switch (true) { case list[i] > 3: out++; break; case list[i] > 1: out += 10; break; default: out += 100; }
  }
  return out;
}
function zero(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) switch (list[i]) { case 0: out += 1; break; case 2147483647: out += 10; break; case -2147483648: out += 100; break; default: out += 1000; }
  return out;
}
function onlyDefault(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) switch (list[i]) { default: out += 1; }
  for (let i = 0; i < list.length; i++) switch (list[i]) { case 1: default: out += 1; }
  for (let i = 0; i < list.length; i++) switch (list[i]) { case 1: }
  for (let i = 0; i < list.length; i++) switch (list[i]) { }
  return out;
}
function floats(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) switch (list[i]) { case 0.5: out += 1; break; case 1.5: case 2.5: out += 10; break; default: out += 1000; }
  return out;
}

const texts = [ 'the quick brown fox', '', 'abc abc bca', '((a)(b))', '(()', '())', '((;', '{"a\\"b":[1,2,"}"]}/x', 'éèa→b', '𝄞a', ' \n\t x\n y  \r z' ];
const lists = [ [ 1, 2, 3, 4, 5, 1, 2, 3 ], [], [ 0, 1, 2, 3, 0, -0, 1, 5 ], [ 1.5, 2.5, 0.5, NaN, Infinity, -3, 2 ], [ 1, 'a', 2, null, 3 ], [ '1', '2', 1, undefined, 2 ],
  [ 2147483647, -2147483648, 4294967296, 0, 2147483648 ], [ 3, 3, 1, 1, 1, 2, 2, 2, 4, 4, 4, 4 ], [ true, false, 1, 0, 2 ], [ 1, 1, 3, 3, 3, 3 ] ];
for (let turn = 0; turn < 3; turn++) {
  for (const s of texts) for (const f of [ counts, codes, rare, whiles, lexer ]) show(f.name, f(s));
  for (const list of lists) for (const f of [ middle, shared, doubled, inner, through, consts, kinds, weights, nested, trues, zero, onlyDefault, floats ]) show(f.name, f(list));
}
const items = [];
for (let i = 0; i < 40; i++) items.push({ kind: [ 'add', 'sub', 'mul', '', 'x' + i ][i % 5], value: i });
show('names', names(items));
items.push({ kind: 5, value: 1 }, { kind: null, value: 2 }, { value: 3, kind: 'add' });
show('names', names(items));
show('sha', sha(200));
let text = '';
show('strings as lists', middle('1213') + ' ' + doubled('1213'));
show('typed', middle(new Uint8Array([ 1, 2, 3, 253 ])) + ' ' + middle(new Int8Array([ 1, 2, 3, 253 ])) + ' ' + middle(new Float64Array([ 1, 2, 3, -3 ])));
function others(list) {
  let out = 0;
  for (let i = 0; i < list.length; i++) {
    switch (list[i]) {
      case 1: out += 1; break;
      case 3: out += 1000;
      default: out += 10000;
    }
    switch (list[i]) {
      default: out += 5;
      case 2: out += 6; break;
      case 1: out += 9;
    }
    switch (list[i]) {
      default: out += 5; break;
      case 2: out += 6;
    }
    switch (list[i]) {
      case 5: case 4: out += 0.5;
      case 3: default: out += 0.25;
    }
  }
  return out;
}
for (const list of lists) show('others', others(list));

{
  // switch in straight code: vectors, reducers, shapes
  const show = (name, x) => print(name + ': ' + (typeof x === 'object' ? JSON.stringify(x) : String(x)));
  class Vec { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } }
  Vec.prototype.get = function (i) { switch (i) { case 0: return this.x; case 1: return this.y; case 2: return this.z; default: throw new Error('index is out of range: ' + i); } };
  Vec.prototype.set = function (i, v) {
    switch (i) {
      case 0: this.x = v; break;
      case 1: this.y = v; break;
      case 2: this.z = v; break;
      default: throw new Error('index is out of range: ' + i);
    }
    return this;
  };
  function area(s) {
    switch (s.kind) {
      case 'circle': return Math.PI * s.r * s.r;
      case 'rect': return s.w * s.h;
      case 'square': return s.w * s.w;
      default: return 0;
    }
  }
  function reduce(state, action) {
    switch (action.type) {
      case 'ADD': return { ...state, count: state.count + action.by };
      case 'SUB': return { ...state, count: state.count - action.by };
      case 'RESET': return { ...state, count: 0 };
      case 'NAME': {
        const { name } = action;
        return { ...state, name };
      }
      default: return state;
    }
  }
  function euler(m, order) {
    let x = 0, y = 0, z = 0;
    const m11 = m[0], m12 = m[4], m13 = m[8], m21 = m[1], m22 = m[5], m23 = m[9], m31 = m[2], m32 = m[6], m33 = m[10];
    switch (order) {
      case 'XYZ':
        y = Math.asin(Math.max(-1, Math.min(1, m13)));
        if (Math.abs(m13) < 0.9999999) { x = Math.atan2(-m23, m33); z = Math.atan2(-m12, m11); }
        else { x = Math.atan2(m32, m22); z = 0; }
        break;
      case 'YXZ':
        x = Math.asin(-Math.max(-1, Math.min(1, m23)));
        if (Math.abs(m23) < 0.9999999) { y = Math.atan2(m13, m33); z = Math.atan2(m21, m22); }
        else { y = Math.atan2(-m31, m11); z = 0; }
        break;
      default: x = m11 + m12 + m13; y = m21 * m22; z = m31 - m32;
    }
    return x + y * 10 + z * 100;
  }
  function color(p, h) {
    const { s, v } = p, i = Math.floor(h * 6), f = h * 6 - i, a = v * (1 - s), b = v * (1 - f * s), c = v * (1 - (1 - f) * s);
    switch (i % 6) {
      case 0: p.r = v; p.g = c; p.b = a; break;
      case 1: p.r = b; p.g = v; p.b = a; break;
      case 2: p.r = a; p.g = v; p.b = c; break;
      case 3: p.r = a; p.g = b; p.b = v; break;
      case 4: p.r = c; p.g = a; p.b = v; break;
      case 5: p.r = v; p.g = a; p.b = b; break;
    }
    return p.r * 100 + p.g * 10 + p.b;
  }
  function late(o, k) {
    let out = o.a * 2 + o.b;
    switch (k) {
      case 1: out += o.a;
      case 2: out += o.b * 3; break;
      case 3: out = out * o.a - o.b;
      case 4: if (out > 5) break; out -= 100; break;
      case 5: return 'text' + out;
      case 6: o.a++; o.b--;
      default: out *= 2;
    }
    o.c = out;
    return out + o.a + o.b + o.c;
  }
  for (let turn = 0; turn < 3; turn++) {
    const v = new Vec(1, 2.5, -3);
    for (let i = 0; i < 5; i++) {
      try { v.set(i, v.get(i) * 2 + i); } catch (e) { show('error', e.message); }
    }
    show('vec', v);
    for (const i of [ '0', null, undefined, 1.5, NaN, -0 ]) try { show('get', v.get(i)); } catch (e) { show('error', e.message); }
    show('areas', [ { kind: 'circle', r: 2 }, { kind: 'rect', w: 2, h: 3 }, { h: 1, w: 5, kind: 'square' }, { kind: 'x' }, { kind: 1 }, { kind: 'rect', w: '2', h: 3 } ].map(area));
    let state = { count: 0, name: 'a' };
    for (const x of [ { type: 'ADD', by: 5 }, { type: 'SUB', by: 2.5 }, { type: 'NAME', name: 'b' }, { type: '?' }, { type: 'ADD', by: '1' }, { type: 'RESET' }, { by: 3, type: 'ADD' } ]) show('state', state = reduce(state, x));
    const m = [ 0.36, 0.48, -0.8, 0, -0.8, 0.6, 0, 0, 0.48, 0.64, 0.6, 0, 1, 2, 3, 1 ];
    for (const order of [ 'XYZ', 'YXZ', 'ZXY', null ]) show('euler', euler(m, order).toFixed(9));
    const p = { r: 0, g: 0, b: 0, s: 0.5, v: 0.75 };
    for (let h = 0; h < 1.5; h += 0.125) show('color', color(p, h));
    for (let k = 0; k < 9; k++) { const o = { a: k + 1, b: 2, c: 0 }; show('late', late(o, k)); show('late', o); }
    show('late', late({ a: 'x', b: 1, c: 0 }, 1));
  }
}

{
  // straight code in a case, with breaks in branches
  const f = (o, p, k) => {
    let x = 0;
    switch (k) {
      case 1:
        if (p.a > 0) { x = p.a * p.b + p.c * p.d; } else x = p.a * p.c + p.b * p.d - p.a * p.a - p.b * p.b;
        if (o.a > 3) break;
        x += p.a * p.b + p.c * p.d + p.a * p.a + p.b * p.b + p.c * p.c + p.d * p.d - p.a * p.c - p.b * p.d + p.a * p.d + p.b * p.c - p.a * p.b * p.c;
        break;
      case 2:
        x += 1000;
        break;
      case 3: {
        x = p.a * p.b + p.c * p.d - p.a * p.a - p.b * p.b;
        if (x > 5) { x -= p.a * 2 + p.b; } else x++;
        x += p.a * p.b + p.c * p.d + p.a * p.a + p.b * p.b + p.c * p.c + p.d * p.d - p.a * p.c - p.b * p.d + p.a * p.d + p.b * p.c - p.a * p.b * p.c;
      }
      case 4:
        x += 5000;
        break;
      case 9:
        try { x = p.z.z; } catch { x = 7; }
    }
    return x;
  };
  for (const a of [ 1, 2, 5 ]) for (const k of [ 1, 2, 3, 4, 5, 9 ]) print(a, k, f({ a, b: 2, c: 3, d: 4 }, { a: 3 - a, b: 3, c: 4, d: 5 }, k));
}

{
  // what every case goes on with is nothing for a copy
  const f = (s, o) => {
    let x = 0, y = 1, last = '0';
    for (let c of s) {
      switch (s.charCodeAt(y & 7)) {
        case 98: x++;
        default:
          o.pos += y;
          for (let i = 1; i < 2; i++) o.z += i;
          break;
      }
      x -= s.charCodeAt(2);
      switch (last) { case '(': y = +s[1]; break; }
    }
    return [ x, y, last, o.pos, o.z ].join(' ');
  };
  print(f('((a)b)(e\n5', { pos: 2, z: 1 }));
  print(f('abc', { pos: 2, z: 1 }));
}

{
  // true is no case for 1
  const f = (s, k) => {
    let x = 0, y = 1;
    for (let i = 0; i < s.length; i++) {
      switch (s.charCodeAt(i) > k) { case 0: x++; break; case 1: y++; break; case 5: x += 100; break; default: x += 1000; }
      switch (true) { case 1: y += 7; break; default: x += 3; }
    }
    return [ x, y ].join(' ');
  };
  print(f('abcdef', 99));
  const g = (list, k) => {
    let x = 0;
    for (let i = 0; i < list.length; i++) {
      switch (list[i] < k) { case 0: x++; break; case 1: x += 10; }
      switch (list[i]) { case 0: x++; break; case 1: x += 10; }
      switch (!list[i]) { case false: x += 100; break; case true: x += 1000; }
    }
    return x;
  };
  print(g([ 0, 1, 2 ], 2), g([ true, false, 1 ], 1));
}

{
  // what a switch looks for is used after the loop too
  const f = s => {
    let y = 1, last = 'c';
    for (let i = s.length - 1; i >= 0; i--) {
      last = s[i];
      switch (last) { case 'a': y += 2; break; case 'b': y += 3; break; case 'e': y += i; break; case 'f': y += 5; }
    }
    return y + last;
  };
  print(f('fabe'), f('xyzab'), f(''));
  const g = list => {
    let y = 1, last = -1;
    for (let i = 0; i < list.length; i++) {
      last = list[i] * 2;
      switch (last) { case 2: y += 2; break; case 4: y += 3; break; case 6: y += i; break; case 8: y += 5; break; case 10: y--; }
    }
    y += last;
    return y;
  };
  print(g([ 1, 2, 3, 4, 5 ]), g([ 9 ]), g([]));
  // a number that is never set
  const h = s => {
    let x = 0;
    for (let i = 0; i < s.length; i++) {
      let w;
      if (s.charCodeAt(i) > 300) { w = i; x += w | 1; } else x = (x + i) | 0;
    }
    return x;
  };
  print(h('abc\u2192'), h('abc'));
}

const expected = [
  'counts: [5,3,11,18]',
  'codes: 903080',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,4,1,5,1,6,1,7,1,8,1,10,1,11,1,12,1,13,1,14,1,16,1,17,1,18,1]',
  'counts: [0,0,0,0]',
  'codes: 0',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: []',
  'counts: [3,2,6,9]',
  'codes: 999525',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,4,1,5,1,6,1,8,1,9,1,10,1]',
  'counts: [1,0,7,7]',
  'codes: 87672',
  'rare: [0,[]]',
  'whiles: 2',
  'lexer: [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: 2',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: -3',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: 202',
  'lexer: [0,1,1,1,2,1]',
  'counts: [1,0,19,19]',
  'codes: 513185',
  'rare: [11,[1,-4,6,13,15,-18]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1,13,1,14,1,15,1,16,1,17,1,18,1,19,1]',
  'counts: [1,0,4,4]',
  'codes: 333357',
  'rare: [6,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,3,1,4,1]',
  'counts: [1,0,2,1]',
  'codes: 36003',
  'rare: [4,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,6,7,12]',
  'codes: 278991',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [4,2,7,3,12,3]',
  'middle: 34',
  'shared: 34',
  'doubled: 22',
  'inner: 160.5',
  'through: 42420',
  'consts: -15',
  'kinds: -15',
  'weights: 57',
  'nested: 12205.5',
  'trues: 242',
  'zero: 8000',
  'onlyDefault: 16',
  'floats: 8000',
  'middle: 0',
  'shared: 0',
  'doubled: 0',
  'inner: 0',
  'through: 0',
  'consts: 0',
  'kinds: 0',
  'weights: 0',
  'nested: 0',
  'trues: 0',
  'zero: 0',
  'onlyDefault: 0',
  'floats: 0',
  'middle: 39',
  'shared: 39',
  'doubled: 12',
  'inner: 338',
  'through: 21653',
  'consts: 0',
  'kinds: 0',
  'weights: 34',
  'nested: 14329.75',
  'trues: 521',
  'zero: 5003',
  'onlyDefault: 16',
  'floats: 8000',
  'middle: 34',
  'shared: 44',
  'doubled: 7',
  'inner: 10',
  'through: 60100',
  'consts: 0',
  'kinds: 0',
  'weights: 6',
  'nested: 313.5',
  'trues: 331',
  'zero: 7000',
  'onlyDefault: 14',
  'floats: 4021',
  'middle: 24',
  'shared: 24',
  'doubled: 11',
  'inner: 336',
  'through: 31210',
  'consts: 0',
  'kinds: 0',
  'weights: 17',
  'nested: 4100',
  'trues: 320',
  'zero: 5000',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 24',
  'shared: 24',
  'doubled: 8',
  'inner: 60',
  'through: 30210',
  'consts: -6',
  'kinds: -6',
  'weights: 15',
  'nested: 4142',
  'trues: 320',
  'zero: 5000',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 35',
  'shared: 35',
  'doubled: 0',
  'inner: 0',
  'through: 40111',
  'consts: 3',
  'kinds: 3',
  'weights: -4',
  'nested: 176.25',
  'trues: 203',
  'zero: 2111',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 51',
  'shared: 51',
  'doubled: 30',
  'inner: 131.5',
  'through: 62630',
  'consts: -243',
  'kinds: -243',
  'weights: 46',
  'nested: 27524.25',
  'trues: 354',
  'zero: 12000',
  'onlyDefault: 24',
  'floats: 12000',
  'middle: 24',
  'shared: 24',
  'doubled: 8',
  'inner: 60',
  'through: 20321',
  'consts: 3',
  'kinds: 3',
  'weights: 21',
  'nested: 4142',
  'trues: 410',
  'zero: 4001',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 30',
  'shared: 30',
  'doubled: 14',
  'inner: 2500',
  'through: 44220',
  'consts: -1',
  'kinds: -1',
  'weights: 44',
  'nested: 12085.5',
  'trues: 240',
  'zero: 6000',
  'onlyDefault: 12',
  'floats: 6000',
  'counts: [5,3,11,18]',
  'codes: 903080',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,4,1,5,1,6,1,7,1,8,1,10,1,11,1,12,1,13,1,14,1,16,1,17,1,18,1]',
  'counts: [0,0,0,0]',
  'codes: 0',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: []',
  'counts: [3,2,6,9]',
  'codes: 999525',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,4,1,5,1,6,1,8,1,9,1,10,1]',
  'counts: [1,0,7,7]',
  'codes: 87672',
  'rare: [0,[]]',
  'whiles: 2',
  'lexer: [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: 2',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: -3',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: 202',
  'lexer: [0,1,1,1,2,1]',
  'counts: [1,0,19,19]',
  'codes: 513185',
  'rare: [11,[1,-4,6,13,15,-18]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1,13,1,14,1,15,1,16,1,17,1,18,1,19,1]',
  'counts: [1,0,4,4]',
  'codes: 333357',
  'rare: [6,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,3,1,4,1]',
  'counts: [1,0,2,1]',
  'codes: 36003',
  'rare: [4,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,6,7,12]',
  'codes: 278991',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [4,2,7,3,12,3]',
  'middle: 34',
  'shared: 34',
  'doubled: 22',
  'inner: 160.5',
  'through: 42420',
  'consts: -15',
  'kinds: -15',
  'weights: 57',
  'nested: 12205.5',
  'trues: 242',
  'zero: 8000',
  'onlyDefault: 16',
  'floats: 8000',
  'middle: 0',
  'shared: 0',
  'doubled: 0',
  'inner: 0',
  'through: 0',
  'consts: 0',
  'kinds: 0',
  'weights: 0',
  'nested: 0',
  'trues: 0',
  'zero: 0',
  'onlyDefault: 0',
  'floats: 0',
  'middle: 39',
  'shared: 39',
  'doubled: 12',
  'inner: 338',
  'through: 21653',
  'consts: 0',
  'kinds: 0',
  'weights: 34',
  'nested: 14329.75',
  'trues: 521',
  'zero: 5003',
  'onlyDefault: 16',
  'floats: 8000',
  'middle: 34',
  'shared: 44',
  'doubled: 7',
  'inner: 10',
  'through: 60100',
  'consts: 0',
  'kinds: 0',
  'weights: 6',
  'nested: 313.5',
  'trues: 331',
  'zero: 7000',
  'onlyDefault: 14',
  'floats: 4021',
  'middle: 24',
  'shared: 24',
  'doubled: 11',
  'inner: 336',
  'through: 31210',
  'consts: 0',
  'kinds: 0',
  'weights: 17',
  'nested: 4100',
  'trues: 320',
  'zero: 5000',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 24',
  'shared: 24',
  'doubled: 8',
  'inner: 60',
  'through: 30210',
  'consts: -6',
  'kinds: -6',
  'weights: 15',
  'nested: 4142',
  'trues: 320',
  'zero: 5000',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 35',
  'shared: 35',
  'doubled: 0',
  'inner: 0',
  'through: 40111',
  'consts: 3',
  'kinds: 3',
  'weights: -4',
  'nested: 176.25',
  'trues: 203',
  'zero: 2111',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 51',
  'shared: 51',
  'doubled: 30',
  'inner: 131.5',
  'through: 62630',
  'consts: -243',
  'kinds: -243',
  'weights: 46',
  'nested: 27524.25',
  'trues: 354',
  'zero: 12000',
  'onlyDefault: 24',
  'floats: 12000',
  'middle: 24',
  'shared: 24',
  'doubled: 8',
  'inner: 60',
  'through: 20321',
  'consts: 3',
  'kinds: 3',
  'weights: 21',
  'nested: 4142',
  'trues: 410',
  'zero: 4001',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 30',
  'shared: 30',
  'doubled: 14',
  'inner: 2500',
  'through: 44220',
  'consts: -1',
  'kinds: -1',
  'weights: 44',
  'nested: 12085.5',
  'trues: 240',
  'zero: 6000',
  'onlyDefault: 12',
  'floats: 6000',
  'counts: [5,3,11,18]',
  'codes: 903080',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,4,1,5,1,6,1,7,1,8,1,10,1,11,1,12,1,13,1,14,1,16,1,17,1,18,1]',
  'counts: [0,0,0,0]',
  'codes: 0',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: []',
  'counts: [3,2,6,9]',
  'codes: 999525',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,4,1,5,1,6,1,8,1,9,1,10,1]',
  'counts: [1,0,7,7]',
  'codes: 87672',
  'rare: [0,[]]',
  'whiles: 2',
  'lexer: [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: 2',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: -3',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,0,3,2]',
  'codes: 39000',
  'rare: [0,[]]',
  'whiles: 202',
  'lexer: [0,1,1,1,2,1]',
  'counts: [1,0,19,19]',
  'codes: 513185',
  'rare: [11,[1,-4,6,13,15,-18]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1,13,1,14,1,15,1,16,1,17,1,18,1,19,1]',
  'counts: [1,0,4,4]',
  'codes: 333357',
  'rare: [6,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1,3,1,4,1]',
  'counts: [1,0,2,1]',
  'codes: 36003',
  'rare: [4,[]]',
  'whiles: 0',
  'lexer: [0,1,1,1,2,1]',
  'counts: [0,6,7,12]',
  'codes: 278991',
  'rare: [0,[]]',
  'whiles: 0',
  'lexer: [4,2,7,3,12,3]',
  'middle: 34',
  'shared: 34',
  'doubled: 22',
  'inner: 160.5',
  'through: 42420',
  'consts: -15',
  'kinds: -15',
  'weights: 57',
  'nested: 12205.5',
  'trues: 242',
  'zero: 8000',
  'onlyDefault: 16',
  'floats: 8000',
  'middle: 0',
  'shared: 0',
  'doubled: 0',
  'inner: 0',
  'through: 0',
  'consts: 0',
  'kinds: 0',
  'weights: 0',
  'nested: 0',
  'trues: 0',
  'zero: 0',
  'onlyDefault: 0',
  'floats: 0',
  'middle: 39',
  'shared: 39',
  'doubled: 12',
  'inner: 338',
  'through: 21653',
  'consts: 0',
  'kinds: 0',
  'weights: 34',
  'nested: 14329.75',
  'trues: 521',
  'zero: 5003',
  'onlyDefault: 16',
  'floats: 8000',
  'middle: 34',
  'shared: 44',
  'doubled: 7',
  'inner: 10',
  'through: 60100',
  'consts: 0',
  'kinds: 0',
  'weights: 6',
  'nested: 313.5',
  'trues: 331',
  'zero: 7000',
  'onlyDefault: 14',
  'floats: 4021',
  'middle: 24',
  'shared: 24',
  'doubled: 11',
  'inner: 336',
  'through: 31210',
  'consts: 0',
  'kinds: 0',
  'weights: 17',
  'nested: 4100',
  'trues: 320',
  'zero: 5000',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 24',
  'shared: 24',
  'doubled: 8',
  'inner: 60',
  'through: 30210',
  'consts: -6',
  'kinds: -6',
  'weights: 15',
  'nested: 4142',
  'trues: 320',
  'zero: 5000',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 35',
  'shared: 35',
  'doubled: 0',
  'inner: 0',
  'through: 40111',
  'consts: 3',
  'kinds: 3',
  'weights: -4',
  'nested: 176.25',
  'trues: 203',
  'zero: 2111',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 51',
  'shared: 51',
  'doubled: 30',
  'inner: 131.5',
  'through: 62630',
  'consts: -243',
  'kinds: -243',
  'weights: 46',
  'nested: 27524.25',
  'trues: 354',
  'zero: 12000',
  'onlyDefault: 24',
  'floats: 12000',
  'middle: 24',
  'shared: 24',
  'doubled: 8',
  'inner: 60',
  'through: 20321',
  'consts: 3',
  'kinds: 3',
  'weights: 21',
  'nested: 4142',
  'trues: 410',
  'zero: 4001',
  'onlyDefault: 10',
  'floats: 5000',
  'middle: 30',
  'shared: 30',
  'doubled: 14',
  'inner: 2500',
  'through: 44220',
  'consts: -1',
  'kinds: -1',
  'weights: 44',
  'nested: 12085.5',
  'trues: 240',
  'zero: 6000',
  'onlyDefault: 12',
  'floats: 6000',
  'names: [-8,312,808]',
  'names: [-5,312,1008]',
  'sha: [634601709,1307856899,1954876499,2922613037,3378310858]',
  'strings as lists: 28 0',
  'typed: 17 7 7',
  'others: 62121',
  'others: 0',
  'others: 61124.5',
  'others: 70109.75',
  'others: 41076.25',
  'others: 40076.25',
  'others: 50081.25',
  'others: 92182',
  'others: 40076.25',
  'others: 44095.5',
  'error: index is out of range: 3',
  'error: index is out of range: 4',
  'vec: {"x":2,"y":6,"z":-4}',
  'error: index is out of range: 0',
  'error: index is out of range: null',
  'error: index is out of range: undefined',
  'error: index is out of range: 1.5',
  'error: index is out of range: NaN',
  'get: 2',
  'areas: [12.566370614359172,6,25,0,0,6]',
  'state: {"count":5,"name":"a"}',
  'state: {"count":2.5,"name":"a"}',
  'state: {"count":2.5,"name":"b"}',
  'state: {"count":2.5,"name":"b"}',
  'state: {"count":"2.51","name":"b"}',
  'state: {"count":0,"name":"b"}',
  'state: {"count":3,"name":"b"}',
  'euler: 118.983142144',
  'euler: 73.527005379',
  'euler: -77.080000000',
  'euler: -77.080000000',
  'color: 79.125',
  'color: 81.9375',
  'color: 64.125',
  'color: 45.46875',
  'color: 45.75',
  'color: 42.9375',
  'color: 60.75',
  'color: 79.40625',
  'color: 79.125',
  'color: 81.9375',
  'color: 64.125',
  'color: 45.46875',
  'late: 19',
  'late: {"a":1,"b":2,"c":8}',
  'late: 32',
  'late: {"a":2,"b":2,"c":14}',
  'late: 33',
  'late: {"a":3,"b":2,"c":14}',
  'late: 82',
  'late: {"a":4,"b":2,"c":38}',
  'late: 31',
  'late: {"a":5,"b":2,"c":12}',
  'late: text14',
  'late: {"a":6,"b":2,"c":0}',
  'late: 73',
  'late: {"a":8,"b":1,"c":32}',
  'late: 82',
  'late: {"a":8,"b":2,"c":36}',
  'late: 91',
  'late: {"a":9,"b":2,"c":40}',
  'late: NaNx3x1NaNx3',
  'error: index is out of range: 3',
  'error: index is out of range: 4',
  'vec: {"x":2,"y":6,"z":-4}',
  'error: index is out of range: 0',
  'error: index is out of range: null',
  'error: index is out of range: undefined',
  'error: index is out of range: 1.5',
  'error: index is out of range: NaN',
  'get: 2',
  'areas: [12.566370614359172,6,25,0,0,6]',
  'state: {"count":5,"name":"a"}',
  'state: {"count":2.5,"name":"a"}',
  'state: {"count":2.5,"name":"b"}',
  'state: {"count":2.5,"name":"b"}',
  'state: {"count":"2.51","name":"b"}',
  'state: {"count":0,"name":"b"}',
  'state: {"count":3,"name":"b"}',
  'euler: 118.983142144',
  'euler: 73.527005379',
  'euler: -77.080000000',
  'euler: -77.080000000',
  'color: 79.125',
  'color: 81.9375',
  'color: 64.125',
  'color: 45.46875',
  'color: 45.75',
  'color: 42.9375',
  'color: 60.75',
  'color: 79.40625',
  'color: 79.125',
  'color: 81.9375',
  'color: 64.125',
  'color: 45.46875',
  'late: 19',
  'late: {"a":1,"b":2,"c":8}',
  'late: 32',
  'late: {"a":2,"b":2,"c":14}',
  'late: 33',
  'late: {"a":3,"b":2,"c":14}',
  'late: 82',
  'late: {"a":4,"b":2,"c":38}',
  'late: 31',
  'late: {"a":5,"b":2,"c":12}',
  'late: text14',
  'late: {"a":6,"b":2,"c":0}',
  'late: 73',
  'late: {"a":8,"b":1,"c":32}',
  'late: 82',
  'late: {"a":8,"b":2,"c":36}',
  'late: 91',
  'late: {"a":9,"b":2,"c":40}',
  'late: NaNx3x1NaNx3',
  'error: index is out of range: 3',
  'error: index is out of range: 4',
  'vec: {"x":2,"y":6,"z":-4}',
  'error: index is out of range: 0',
  'error: index is out of range: null',
  'error: index is out of range: undefined',
  'error: index is out of range: 1.5',
  'error: index is out of range: NaN',
  'get: 2',
  'areas: [12.566370614359172,6,25,0,0,6]',
  'state: {"count":5,"name":"a"}',
  'state: {"count":2.5,"name":"a"}',
  'state: {"count":2.5,"name":"b"}',
  'state: {"count":2.5,"name":"b"}',
  'state: {"count":"2.51","name":"b"}',
  'state: {"count":0,"name":"b"}',
  'state: {"count":3,"name":"b"}',
  'euler: 118.983142144',
  'euler: 73.527005379',
  'euler: -77.080000000',
  'euler: -77.080000000',
  'color: 79.125',
  'color: 81.9375',
  'color: 64.125',
  'color: 45.46875',
  'color: 45.75',
  'color: 42.9375',
  'color: 60.75',
  'color: 79.40625',
  'color: 79.125',
  'color: 81.9375',
  'color: 64.125',
  'color: 45.46875',
  'late: 19',
  'late: {"a":1,"b":2,"c":8}',
  'late: 32',
  'late: {"a":2,"b":2,"c":14}',
  'late: 33',
  'late: {"a":3,"b":2,"c":14}',
  'late: 82',
  'late: {"a":4,"b":2,"c":38}',
  'late: 31',
  'late: {"a":5,"b":2,"c":12}',
  'late: text14',
  'late: {"a":6,"b":2,"c":0}',
  'late: 73',
  'late: {"a":8,"b":1,"c":32}',
  'late: 82',
  'late: {"a":8,"b":2,"c":36}',
  'late: 91',
  'late: {"a":9,"b":2,"c":40}',
  'late: NaNx3x1NaNx3',
  '1 1 81',
  '1 2 1000',
  '1 3 5061',
  '1 4 5000',
  '1 5 0',
  '1 9 7',
  '2 1 83',
  '2 2 1000',
  '2 3 5068',
  '2 4 5000',
  '2 5 0',
  '2 9 7',
  '5 1 -6',
  '5 2 1000',
  '5 3 5089',
  '5 4 5000',
  '5 5 0',
  '5 9 7',
  '-970 1 0 12 11',
  '-294 1 0 5 4',
  '6018 1',
  '1211 1210',
  '14f 6x 1c',
  '22 19 0',
  '6 3'
];
const failed = expected.flatMap((x, i) => lines[i] === x ? [] : [ `${lines[i]}, expected ${x}` ]);
if (failed.length > 0 || lines.length !== expected.length) throw new Error(`${lines.length} of ${expected.length} lines\n${failed.join('\n')}`);
console.log('ok');
