// number code outside of loops: functions get a fast copy of their statements that works on plain numbers
const failed = [];
const is = (name, expected, ...values) => {
  const text = values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ');
  if (text !== expected) failed.push(`${name}: ${text}, expected ${expected}`);
};

// elements of arrays and typed arrays
{
  const mul = (out, a, b) => {
    const a00 = a[0], a01 = a[1], a10 = a[2], a11 = a[3];
    const b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
    out[0] = a00 * b0 + a10 * b1;
    out[1] = a01 * b0 + a11 * b1;
    out[2] = a00 * b2 + a10 * b3;
    out[3] = a01 * b2 + a11 * b3;
    return out;
  };
  const list = x => Array.from(x).join();
  is('typed', '23,37,31,50', list(mul(new Float32Array(4), new Float32Array([ 1, 2, 3, 4.5 ]), new Float32Array([ 5, 6, 7, 8 ]))));
  is('rounded', '18.5,37,24.700000762939453,50', list(mul(new Float32Array(4), new Float64Array([ 0.1, 2, 3, 4.5 ]), [ 5, 6, 7, 8 ])));
  is('clamped', '13,255,17,255', list(mul(new Uint8ClampedArray(4), new Int8Array([ -1, 2, 3, 100 ]), new Uint16Array([ 5, 6, 7, 8 ]))));
  is('arrays', '23,34,31,46', list(mul([ 0, 0, 0, 0 ], [ 1, 2, 3, 4 ], [ 5, 6, 7, 8 ])));
  is('empty', '23,34,31,46', list(mul([], [ 1, 2, 3, 4 ], [ 5, 6, 7, 8 ])));
  is('text', '23,34,31,46', list(mul([ 0, 0, 0, 0 ], [ 1, 2, 3, '4' ], [ 5, 6, 7, 8 ])));
  is('hole', '23,NaN,31,NaN', list(mul([ 0, 0, 0, 0 ], [ 1, , 3, 4 ], [ 5, 6, 7, 8 ])));
  is('short', '23,NaN,31,NaN', list(mul([ 0, 0, 0, 0 ], [ 1, 2, 3 ], [ 5, 6, 7, 8 ])));
  is('object', '{"0":23,"1":34,"2":31,"3":46}', mul({}, [ 1, 2, 3, 4 ], [ 5, 6, 7, 8 ]));
  const self = [ 1, 2, 3, 4 ];
  mul(self, self, self);
  is('itself', '[7,10,15,22]', self);
  let thrown = 0;
  try { mul([ 0, 0, 0, 0 ], [ 1, 2, 3, 4 ], undefined); } catch (e) { thrown = e.constructor.name; }
  is('undefined', 'TypeError', thrown);
}

// declarations, branches and returns in the middle
{
  const norm = (x, y, z) => {
    const d = x * x + y * y + z * z;
    if (d === 0) return 0;
    if (d > 1e6) return x > y;
    if (d < 1) return;
    let s = Math.sqrt(d), t;
    if (s > 3) { t = s - 3; s = t * 2; } else if (s > 2) { const u = s * s; t = u + x; }
      else t = 5;
    return s > 1 ? t / s : s * 2 - x * y;
  };
  is('norm', '0.5 0 undefined false 3.16415940842189 2 3.5355339059327373', norm(1, 2, 3), norm(0, 0, 0), norm(0.1, 0.2, 0.3), norm(1000, 2000, 5), norm(2, 1, 0.5), norm(1, 0, 0), norm(1, 1, 0));
  is('norm of others', '0.5 NaN 0 0.5 0.5 NaN 0.5', norm('1', 2, 3), norm(NaN, 1, 1), norm(-0, 0, 0), norm(null, 2, 3), norm(true, 2, 3), norm(1), norm([ 2 ], 2, 3));
  const sign = (x, a) => { const y = x * -1 + a[0] - a[1]; if (y > 0) return y; return y * 0; };
  is('sign', '-0 4 0 3 -0', sign(5, [ 0, 0 ]), sign(-5, [ 1, 2 ]), sign(0, [ 0, 0 ]), sign('-3', [ 1, 1 ]), sign(4, new Float32Array(2)));
}

// throws in the middle, before and after stores
{
  const log = [];
  const f = (out, i, x) => {
    const a = out[0] + x, b = out[1] * x;
    out[0] = a - b;
    if (a > 100) throw new RangeError('a');
    out[1] = b + a;
    if (b > 100) throw b;
    out[i] = a * b;
    return a + b;
  };
  for (const [ out, i, x ] of [ [ [ 1, 2, 3 ], 2, 4 ], [ [ 99, 2, 3 ], 2, 4 ], [ [ 1, 50, 3 ], 2, 4 ], [ [ 1, 2, 3 ], 5, 2 ], [ [ 1, 2, 3 ], -1, 2 ], [ [ 1, 2, 3 ], 0.5, 2 ], [ [ 1, '2', 3 ], 2, 4 ], [ [ 1, 2, 3 ], 2, '4' ], [ [ 1, 2 ], 'length', 1 ] ]) {
    let r;
    try { r = f(out, i, x); } catch (e) { r = typeof e === 'object' ? e.message : 'thrown ' + e; }
    log.push(r, out.length, out.join('/') + '/' + (out[-1] ?? '') + (out[0.5] ?? ''));
  }
  is('throws', '[13,3,"-3/13/40/","a",3,"95/2/3/","thrown 200",3,"-195/205/3/",7,6,"-1/7/3///12/",7,3,"-1/7/3/12",7,3,"-1/7/3/12",13,3,"-3/13/40/","148",3,"6/814/112/",4,4,"0/4///"]', log);
  const inside = (x, a) => {
    let y = x * 2;
    try {
      y = y * y - 1 + a[0] * a[1];
      if (y > 50) throw new Error('big');
      y = y + 0.5;
      a[1] = y;
      if (y > 40) return y - a[0];
    } catch (e) { y = -y * a[0] - a[1]; } finally { y = y * 10 + a[1] - a[0]; a[0] = y; }
    return y;
  };
  const a = [ 1, 0 ], b = new Float64Array([ 2, 1 ]);
  is('try', '37.5 [31726906993765410000,-302345.125] -86412.75 [31726906993765410000,-302345.125] -3239383.625 [31726906993765410000,-302345.125] 31726906993765410000 [31726906993765410000,-302345.125] 410.5 [410.5,37.5] 43.059999999999995 59.5 NaN', inside(1, a), a, inside(5, a), a, inside('5', a), a, inside(0, a), a, inside(3, b), Array.from(b), inside(3.3, [ 0, 0 ]), inside(1, [ '1', 2 ]), inside(1, [ 1 ]));
}

// variables without a value yet, and ones that only get one on some ways
{
  const list = [ 1, 0, 2 ];
  const f = (n, k) => {
    let a, b, c = n * 2 * list[0] + list[1];
    if (n > 3) a = n - 3;
    if (k > 3) { b = k * c; c = b - 1; }
    if (n > 10) return a;
    if (k > 10) return b;
    c += 1;
    return a === undefined ? c : b === undefined ? a + c : a + b + c;
  };
  is('late', '3 13 102 10 9 24 13 120', f(1, 1), f(5, 1), f(5, 5), f(1, 5), f(12, 1), f(1, 12), f('5', 1), f(5, '12'));
  const g = (n, m) => { var a = list[0] + list[1] * list[2], x; if (n > 1) { var x = n * 2, y = n * 3; if (m > 5) return x; } return a + n * n > 30 ? y : x; };
  is('var', 'undefined 4 21 4', g(1, 1), g(2, 1), g(7, 1), g(2, 7));
}

// fields, methods, constructors and getters
{
  class Vec {
    constructor(x, y) { this.x = x; this.y = y; this.d = x * x + y * y; this.half = this.d / 2 - x; }
    scale(k) { this.x = this.x * k - this.y * 0.5; this.y = this.y * k + this.x * 0.25; return this; }
    dot(o) { const s = this.x * o.x + this.y * o.y; if (s > 1e9) return { s }; return s * 2 - this.x * o.y; }
    get length() { const { x, y } = this; const d = this.x * this.x + this.y * this.y; if (d < 1) return 0; return Math.sqrt(d) + x * y * 0; }
    set length(v) { const k = v / Math.sqrt(this.x * this.x + this.y * this.y); this.x *= k; this.y *= k; }
    static cross(a, b) { return a.x * b.y - a.y * b.x; }
  }
  const v = new Vec(3, 4);
  is('fields', '{"x":4,"y":9,"d":25,"half":9.5} {"x":4,"y":9,"d":25,"half":9.5} 36 {"s":40000000018} 9.848857801796104', v, v.scale(2), v.dot(new Vec(1, 2)), v.dot(new Vec(1e10, 2)), v.length);
  v.length = 10;
  is('setter', '10 true', Math.round(v.length), Vec.cross(v, new Vec(0, 1)) === v.x);
  is('odd fields', '{"x":4,"y":9,"d":25,"half":9.5} {"x":null,"y":4,"d":16,"half":8} {"x":null,"y":null,"d":null,"half":null} 2.23606797749979', new Vec('3', 4).scale(2), new Vec(null, 4), new Vec(undefined, 4).scale(1), new Vec(true, 2).length);
  is('other objects', 'true 17 NaN NaN', v.dot({ x: 1, get y() { return 5; } }) === (v.x + v.y * 5) * 2 - v.x * 5, Vec.prototype.dot.call({ x: 1, y: 2 }, { y: 3, x: 4 }), Vec.cross({ x: 1, y: 2 }, { x: 3, z: 1 }), Vec.cross([], 'abc'));
  const frozen = Object.freeze(new Vec(1, 2));
  let thrown;
  try { frozen.scale(3); } catch (e) { thrown = e.constructor.name; }
  is('frozen', 'TypeError {"x":1,"y":2,"d":5,"half":1.5}', thrown, frozen);
  let bad;
  try { Vec.cross(null, v); } catch (e) { bad = e.constructor.name; }
  is('null', 'TypeError', bad);
  const seen = [];
  const watched = { get x() { seen.push('get x'); return 2; }, set x(v) { seen.push('set x ' + v); }, y: 5 };
  Vec.prototype.scale.call(watched, 3);
  is('accessors', '["get x","set x 3.5","get x"] 15.5', seen, watched.y);
}

// what the statements before left behind is still right when the copy gives up
{
  const f = (a, o, i) => {
    a[0] = a[0] + 1;
    o.x = o.x * 2;
    o.y = a[0] - o.x;
    a[1] = o.y * a[i];
    o.x = a[1] + 1;
    return a[1] + o.x * a[0];
  };
  const run = (a, o, i) => { const r = f(a, o, i); return [ r, a, o ]; };
  is('undo', '[2,[2,0,3],{"x":1,"y":0}] [null,[2,null,"x"],{"x":null,"y":0}] [2,[2,0,"3"],{"x":1,"y":0}] [null,[2,null],{"x":null,"y":0}] [null,[2,null],{"y":null,"x":null}] [-46,[2,-16],{"x":-15,"y":-8}]', run([ 1, 2, 3 ], { x: 1, y: 2 }, 2), run([ 1, 2, 'x' ], { x: 1, y: 2 }, 2), run([ 1, 2, '3' ], { x: 1, y: 2 }, 2), run([ 1, 2 ], { x: 1, y: 2 }, 7), run([ 1, 2 ], { y: 2 }, 0), run([ 1 ], { x: 5, y: 2 }, 0));
  const t = new Uint8Array([ 254, 1, 3 ]), o = { x: 3, y: 1 };
  is('undo typed', '60415 0 [0,0,3] {"x":1,"y":-472}', f(t, o, 2), f(t, o, 9), Array.from(t), o);
}

if (failed.length > 0) throw new Error(failed.join('\n'));
console.log('ok');
