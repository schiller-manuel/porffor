// numbers that can be missing or texts as operands, in small functions and in loops
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
let asked = 0;
const kinds = [ 1.5, 2, -0, null, '7', 'x', NaN, 4000000000 ];
const make = (v, w) => ({ v, w });
let held = kinds[0], other = 1;
const pick = a => a.w > 0 ? a.v : a.w;
const small = {
  minus: (a, b) => a.v - b.v,
  distance: (a, b) => (a.v - b.v) * (a.v - b.v) + (a.w - b.w) * (a.w - b.w),
  bits: (a, b) => (a.v & 255 | b.v << 2) ^ a.v >>> 1,
  plus: (a, b) => a.v + b.v * 2,
  added: (a, b) => a.v + b.v,
  three: (a, b) => a.v * 1 + b.v * 1 + 1,
  signs: (a, b) => -a.v + +b.v,
  turned: a => ~a.v,
  power: (a, b) => a.v ** 2 + b.v % 2,
  order: (a, b) => a.v < b.v ? -1 : a.v > b.v ? 1 : 0,
  between: (a, b) => a.v >= b.v && a.v <= b.v * 2,
  stepped: (a, b) => { a.v++; b.w -= a.w; const r = a.v * b.w; a.v = b.v; b.w = 1; return r; },
  kept: (a, b) => { held = a.v; other = b.v; return held * 2 - other; },
  called: (a, b) => pick(a) * pick(b) - pick(a),
  given: (a, b) => ((x, y) => x * y - x)(a.v, b.v),
  first: (a, b) => { const n = a.v - 1; if (n > 0) return n * b.v; return b.v; }
};
const loops = {
  products: l => { let s = 0; for (const x of l) s += x.v * x.w; return s; },
  sum: l => { let s = 0; for (let i = 0; i < l.length; i++) s += l[i].v; return s; },
  most: l => { let m = -Infinity; for (const x of l) if (x.v > m) m = x.v; return m; },
  masked: l => { let n = 0; for (const x of l) if ((x.v & 1) !== 0) n += x.w; return n; },
  steps: l => { let s = 0; for (let i = 1; i < l.length; i++) { const d = l[i].v - l[i - 1].v; s += d * d; } return s; },
  spread: l => { let s = 0; for (const x of l) s += x.v; const m = s / l.length; let d = 0; for (const x of l) d += (x.v - m) ** 2; return d; },
  counted: l => { let n = 0; for (const x of l) { x.w += x.v; n += x.w; x.w = 2; } return n; }
};
const tried = (f, ...x) => { try { const r = f(...x); return typeof r === 'number' ? Object.is(r, -0) ? '-0' : +r.toFixed(4) : typeof r + ':' + String(r); } catch (e) { return e.constructor.name; } };
for (const name in small) {
  const f = small[name], r = [];
  asked = 0;
  for (const x of kinds) r.push(tried(f, make(x, 1), make(2.5, 2)), tried(f, make(2.5, 2), make(x, 1)), tried(f, make(x, 1), make(x, 2)));
  say(name, asked, r.join());
}
for (const name in loops) {
  const f = loops[name], r = [];
  asked = 0;
  for (const x of kinds) r.push(tried(f, [ make(1, 2), make(2.5, 2), make(x, 2), make(4, 2) ]), tried(f, [ make(x, 2), make(1, 2) ]), tried(f, [ make(3, 2), make(x, 2), make(x, 2) ]));
  say(name, asked, r.join());
}

const want = [
  'minus 0 -1,1,0,-0.5,0.5,0,-2.5,2.5,0,-2.5,2.5,0,4.5,-4.5,0,NaN,NaN,NaN,NaN,NaN,NaN,3999999997.5,-3999999997.5,0',
  'distance 0 2,2,1,1.25,1.25,1,7.25,7.25,1,7.25,7.25,1,21.25,21.25,1,NaN,NaN,NaN,NaN,NaN,NaN,15999999980000000000,15999999980000000000,1',
  'bits 0 9,7,5,11,11,11,8,3,0,8,3,0,12,31,28,8,3,0,8,3,0,2000000008,-1179869181,-828820480',
  'plus 0 6.5,5.5,4.5,7,6.5,6,5,2.5,-0,5,2.5,0,string:75,16.5,string:714,string:x5,NaN,string:xNaN,NaN,NaN,NaN,4000000005,8000000002.5,12000000000',
  'added 0 4,4,3,4.5,4.5,4,2.5,2.5,-0,2.5,2.5,0,string:72.5,string:2.57,string:77,string:x2.5,string:2.5x,string:xx,NaN,NaN,NaN,4000000002.5,4000000002.5,8000000000',
  'three 0 5,5,4,5.5,5.5,5,3.5,3.5,1,3.5,3.5,1,10.5,10.5,15,NaN,NaN,NaN,NaN,NaN,NaN,4000000003.5,4000000003.5,8000000001',
  'signs 0 1,-1,0,0.5,-0.5,0,2.5,-2.5,0,2.5,-2.5,0,-4.5,4.5,0,NaN,NaN,NaN,NaN,NaN,NaN,-3999999997.5,3999999997.5,0',
  'turned 0 -2,-3,-2,-3,-3,-3,-1,-3,-1,-1,-3,-1,-8,-3,-8,-1,-3,-1,-1,-3,-1,294967295,-3,294967295',
  'power 0 2.75,7.75,3.75,4.5,6.25,4,0.5,6.25,0,0.5,6.25,0,49.5,7.25,50,NaN,NaN,NaN,NaN,NaN,NaN,16000000000000000000,6.25,16000000000000000000',
  'order 0 -1,1,0,-1,1,0,-1,1,0,-1,1,0,1,-1,0,0,0,0,0,0,0,1,-1,0',
  'between 0 boolean:false,boolean:true,boolean:true,boolean:false,boolean:true,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:false,boolean:false,boolean:false,boolean:false,boolean:false,boolean:false,boolean:true',
  'stepped 0 2.5,-3.5,2.5,3,-3.5,3,1,-3.5,1,1,-3.5,1,8,-3.5,8,NaN,-3.5,NaN,NaN,-3.5,NaN,4000000001,-3.5,4000000001',
  'kept 0 0.5,3.5,1.5,1.5,3,2,-2.5,5,0,-2.5,5,0,11.5,-2,7,NaN,NaN,NaN,NaN,NaN,NaN,7999999997.5,-3999999995,4000000000',
  'called 0 2.25,1.25,0.75,3,2.5,2,0,-2.5,0,0,-2.5,0,10.5,15,42,NaN,NaN,NaN,NaN,NaN,NaN,6000000000,9999999997.5,15999999996000000000',
  'given 0 2.25,1.25,0.75,3,2.5,2,0,-2.5,0,0,-2.5,0,10.5,15,42,NaN,NaN,NaN,NaN,NaN,NaN,6000000000,9999999997.5,15999999996000000000',
  'first 0 1.25,2.25,0.75,2.5,3,2,2.5,-0,-0,2.5,0,object:null,15,10.5,42,2.5,NaN,string:x,2.5,NaN,NaN,9999999997.5,6000000000,15999999996000000000',
  'products 0 18,5,12,19,6,14,15,2,6,15,2,6,29,16,34,NaN,NaN,NaN,NaN,NaN,NaN,8000000015,8000000002,16000000006',
  'sum 0 9,2.5,6,9.5,3,7,7.5,1,3,7.5,1,3,string:3.574,string:071,string:377,string:3.5x4,string:0x1,string:3xx,NaN,NaN,NaN,4000000007.5,4000000001,8000000003',
  'most 0 4,1.5,3,4,2,3,4,1,3,4,1,3,string:7,string:7,string:7,4,1,3,4,1,3,4000000000,4000000000,4000000000',
  'masked 0 4,4,6,2,2,2,2,2,2,2,2,2,4,4,6,2,2,2,2,2,2,2,2,2',
  'steps 0 9.5,0.25,2.25,6.5,1,1,24.5,1,9,24.5,1,9,31.5,36,16,NaN,NaN,NaN,NaN,NaN,NaN,31999999948000000000,15999999992000000000,15999999976000000000',
  'spread 0 5.25,0.125,1.5,4.6875,0.5,0.6667,9.1875,0.5,6,9.1875,0.5,6,49.5319,2002.5,43210.6667,NaN,NaN,NaN,NaN,NaN,NaN,11999999985000002000,7999999996000000000,10666666650666666000',
  'counted 0 17,6.5,12,17.5,7,13,15.5,5,9,15.5,5,9,string:7.5276,string:0273,string:52727,string:7.52x6,string:02x3,string:52x2x,NaN,NaN,NaN,4000000015.5,4000000005,8000000009'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
