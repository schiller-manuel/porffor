// where numbers are likely other things can come: values of all kinds as operands, in small functions and in loops
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
let asked = 0;
const three = { valueOf() { asked++; return 3; } }, four = { toString() { asked++; return '4'; } }, own = { valueOf() { asked++; throw new RangeError('own'); } };
const kinds = [ 1.5, 2, -0, null, true, false, '7', 'x', '', undefined, three, four, [ 5 ], [], NaN, own, 3n, Symbol('s') ];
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
  'minus 11 -1,1,0,-0.5,0.5,0,-2.5,2.5,0,-2.5,2.5,0,-1.5,1.5,0,-2.5,2.5,0,4.5,-4.5,0,NaN,NaN,NaN,-2.5,2.5,0,NaN,NaN,NaN,0.5,-0.5,0,1.5,-1.5,0,2.5,-2.5,0,-2.5,2.5,0,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,bigint:0,TypeError,TypeError,TypeError',
  'distance 19 2,2,1,1.25,1.25,1,7.25,7.25,1,7.25,7.25,1,3.25,3.25,1,7.25,7.25,1,21.25,21.25,1,NaN,NaN,NaN,7.25,7.25,1,NaN,NaN,NaN,1.25,1.25,1,3.25,3.25,1,7.25,7.25,1,7.25,7.25,1,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'bits 15 9,7,5,11,11,11,8,3,0,8,3,0,9,7,5,8,3,0,12,31,28,8,3,0,8,3,0,8,3,0,10,15,14,14,19,22,15,23,23,8,3,0,8,3,0,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'plus 11 6.5,5.5,4.5,7,6.5,6,5,2.5,-0,5,2.5,0,6,4.5,3,5,2.5,0,string:75,16.5,string:714,string:x5,NaN,string:xNaN,string:5,2.5,string:0,NaN,NaN,NaN,8,8.5,9,string:45,10.5,string:48,string:55,12.5,string:510,string:5,2.5,string:0,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'added 11 4,4,3,4.5,4.5,4,2.5,2.5,-0,2.5,2.5,0,3.5,3.5,2,2.5,2.5,0,string:72.5,string:2.57,string:77,string:x2.5,string:2.5x,string:xx,string:2.5,string:2.5,string:,NaN,NaN,NaN,5.5,5.5,6,string:42.5,string:2.54,string:44,string:52.5,string:2.55,string:55,string:2.5,string:2.5,string:,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,bigint:6,TypeError,TypeError,TypeError',
  'three 11 5,5,4,5.5,5.5,5,3.5,3.5,1,3.5,3.5,1,4.5,4.5,3,3.5,3.5,1,10.5,10.5,15,NaN,NaN,NaN,3.5,3.5,1,NaN,NaN,NaN,6.5,6.5,7,7.5,7.5,9,8.5,8.5,11,3.5,3.5,1,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'signs 11 1,-1,0,0.5,-0.5,0,2.5,-2.5,0,2.5,-2.5,0,1.5,-1.5,0,2.5,-2.5,0,-4.5,4.5,0,NaN,NaN,NaN,2.5,-2.5,0,NaN,NaN,NaN,-0.5,0.5,0,-1.5,1.5,0,-2.5,2.5,0,2.5,-2.5,0,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'turned 6 -2,-3,-2,-3,-3,-3,-1,-3,-1,-1,-3,-1,-2,-3,-2,-1,-3,-1,-8,-3,-8,-1,-3,-1,-1,-3,-1,-1,-3,-1,-4,-3,-4,-5,-3,-5,-6,-3,-6,-1,-3,-1,-1,-3,-1,RangeError,-3,RangeError,bigint:-4,-3,bigint:-4,TypeError,-3,TypeError',
  'power 11 2.75,7.75,3.75,4.5,6.25,4,0.5,6.25,0,0.5,6.25,0,1.5,7.25,2,0.5,6.25,0,49.5,7.25,50,NaN,NaN,NaN,0.5,6.25,0,NaN,NaN,NaN,9.5,7.25,10,16.5,6.25,16,25.5,7.25,26,0.5,6.25,0,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'order 17 -1,1,0,-1,1,0,-1,1,0,-1,1,0,-1,1,0,-1,1,0,1,-1,0,0,0,0,-1,1,0,0,0,0,1,-1,0,1,-1,0,1,-1,0,-1,1,0,0,0,0,RangeError,RangeError,RangeError,1,-1,0,TypeError,TypeError,TypeError',
  'between 17 boolean:false,boolean:true,boolean:true,boolean:false,boolean:true,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:false,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:false,boolean:true,boolean:false,boolean:true,boolean:true,boolean:false,boolean:true,boolean:true,boolean:false,boolean:true,boolean:false,boolean:false,boolean:true,boolean:false,boolean:false,boolean:false,RangeError,RangeError,RangeError,boolean:true,boolean:false,TypeError,TypeError,TypeError,TypeError',
  'stepped 6 2.5,-3.5,2.5,3,-3.5,3,1,-3.5,1,1,-3.5,1,2,-3.5,2,1,-3.5,1,8,-3.5,8,NaN,-3.5,NaN,1,-3.5,1,NaN,-3.5,NaN,4,-3.5,4,5,-3.5,5,6,-3.5,6,1,-3.5,1,NaN,-3.5,NaN,RangeError,-3.5,RangeError,TypeError,-3.5,TypeError,TypeError,-3.5,TypeError',
  'kept 11 0.5,3.5,1.5,1.5,3,2,-2.5,5,0,-2.5,5,0,-0.5,4,1,-2.5,5,0,11.5,-2,7,NaN,NaN,NaN,-2.5,5,0,NaN,NaN,NaN,3.5,2,3,5.5,1,4,7.5,0,5,-2.5,5,0,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'called 15 2.25,1.25,0.75,3,2.5,2,0,-2.5,0,0,-2.5,0,1.5,0,0,0,-2.5,0,10.5,15,42,NaN,NaN,NaN,0,-2.5,0,NaN,NaN,NaN,4.5,5,6,6,7.5,12,7.5,10,20,0,-2.5,0,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,bigint:6,TypeError,TypeError,TypeError',
  'given 15 2.25,1.25,0.75,3,2.5,2,0,-2.5,0,0,-2.5,0,1.5,0,0,0,-2.5,0,10.5,15,42,NaN,NaN,NaN,0,-2.5,0,NaN,NaN,NaN,4.5,5,6,6,7.5,12,7.5,10,20,0,-2.5,0,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,bigint:6,TypeError,TypeError,TypeError',
  'first 11 1.25,2.25,0.75,2.5,3,2,2.5,-0,-0,2.5,0,object:null,2.5,1.5,boolean:true,2.5,0,boolean:false,15,10.5,42,2.5,NaN,string:x,2.5,0,string:,2.5,NaN,undefined:undefined,5,4.5,6,7.5,6,12,10,7.5,20,2.5,0,object:,2.5,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'products 11 18,5,12,19,6,14,15,2,6,15,2,6,17,4,10,15,2,6,29,16,34,NaN,NaN,NaN,15,2,6,NaN,NaN,NaN,21,8,18,23,10,22,25,12,26,15,2,6,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'sum 11 9,2.5,6,9.5,3,7,7.5,1,3,7.5,1,3,8.5,2,5,7.5,1,3,string:3.574,string:071,string:377,string:3.5x4,string:0x1,string:3xx,string:3.54,string:01,string:3,NaN,NaN,NaN,10.5,4,9,string:3.544,string:041,string:344,string:3.554,string:051,string:355,string:3.54,string:01,string:3,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'most 19 4,1.5,3,4,2,3,4,1,3,4,1,3,4,boolean:true,3,4,1,3,string:7,string:7,string:7,4,1,3,4,1,3,4,1,3,4,object:[object Object],3,object:4,object:4,object:4,object:5,object:5,object:5,4,1,3,4,1,3,RangeError,RangeError,RangeError,4,bigint:3,3,TypeError,TypeError,TypeError',
  'masked 11 4,4,6,2,2,2,2,2,2,2,2,2,4,4,6,2,2,2,4,4,6,2,2,2,2,2,2,2,2,2,4,4,6,2,2,2,4,4,6,2,2,2,2,2,2,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'steps 15 9.5,0.25,2.25,6.5,1,1,24.5,1,9,24.5,1,9,13.5,0,4,24.5,1,9,31.5,36,16,NaN,NaN,NaN,24.5,1,9,NaN,NaN,NaN,3.5,4,0,4.5,9,1,9.5,16,4,24.5,1,9,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'spread 19 5.25,0.125,1.5,4.6875,0.5,0.6667,9.1875,0.5,6,9.1875,0.5,6,6.1875,0,2.6667,9.1875,0.5,6,49.5319,2002.5,43210.6667,NaN,NaN,NaN,13.1079,0.5,6,NaN,NaN,NaN,4.6875,2,0,22.012,652.5,36963.6667,29.1952,1020.5,38990.6667,13.1079,0.5,6,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError',
  'counted 11 17,6.5,12,17.5,7,13,15.5,5,9,15.5,5,9,16.5,6,11,15.5,5,9,string:7.5276,string:0273,string:52727,string:7.52x6,string:02x3,string:52x2x,string:7.526,string:023,string:522,NaN,NaN,NaN,18.5,8,15,string:7.5246,string:0243,string:52424,string:7.5256,string:0253,string:52525,string:7.526,string:023,string:522,NaN,NaN,NaN,RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,TypeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
