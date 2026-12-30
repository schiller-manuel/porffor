// Math.floor and its kin give whole numbers, -0 among them, and a double becomes an integer only where it is one
const show = x => Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null ? `[${Array.from(x, show).join()}]` : String(x);
const check = (name, got, want) => { const text = show(got); if (text !== want) throw new Error(`${name}: ${text} instead of ${want}`); };
const read = JSON.parse('[0.5, -0.5, 1.5, 2.5, -1.5, -2.5, 0.49999999999999994, -0.49999999999999994, 0, 2147483647.5, 2147483648, -2147483648.5, -2147483649, 4294967295.5, 4294967296, 4503599627370495.5, -4503599627370495.5, 4503599627370497, 9223372036854775807, -9223372036854775808, 1e19, 1e300, -1e300, 5e-300, -5e-300, 3, -3]');
const all = [ ...read, -read[8], Infinity * read[0], -Infinity * read[0], NaN * read[0] ];

const floor = x => Math.floor(x), ceil = x => Math.ceil(x), round = x => Math.round(x), trunc = x => Math.trunc(x);
check('floor', all.map(floor), '[0,-1,1,2,-2,-3,0,-1,0,2147483647,2147483648,-2147483649,-2147483649,4294967295,4294967296,4503599627370495,-4503599627370496,4503599627370497,9223372036854776000,-9223372036854776000,10000000000000000000,1e+300,-1e+300,0,-1,3,-3,-0,Infinity,-Infinity,NaN]');
check('ceil', all.map(ceil), '[1,-0,2,3,-1,-2,1,-0,0,2147483648,2147483648,-2147483648,-2147483649,4294967296,4294967296,4503599627370496,-4503599627370495,4503599627370497,9223372036854776000,-9223372036854776000,10000000000000000000,1e+300,-1e+300,1,-0,3,-3,-0,Infinity,-Infinity,NaN]');
check('round', all.map(round), '[1,-0,2,3,-1,-2,0,-0,0,2147483648,2147483648,-2147483648,-2147483649,4294967296,4294967296,4503599627370496,-4503599627370495,4503599627370497,9223372036854776000,-9223372036854776000,10000000000000000000,1e+300,-1e+300,0,-0,3,-3,-0,Infinity,-Infinity,NaN]');
check('trunc', all.map(trunc), '[0,-0,1,2,-1,-2,0,-0,0,2147483647,2147483648,-2147483648,-2147483649,4294967295,4294967296,4503599627370495,-4503599627370495,4503599627370497,9223372036854776000,-9223372036854776000,10000000000000000000,1e+300,-1e+300,0,-0,3,-3,-0,Infinity,-Infinity,NaN]');

// only the low bits count
const floorBits = x => Math.floor(x) | 0, ceilBits = x => Math.ceil(x) >>> 0, roundBits = x => ~Math.round(x), truncBits = x => Math.trunc(x) & 0xffffff;
check('bits of floor', all.map(floorBits), '[0,-1,1,2,-2,-3,0,-1,0,2147483647,-2147483648,2147483647,2147483647,-1,0,-1,0,1,0,0,-1981284352,0,0,0,-1,3,-3,0,0,0,0]');
check('bits of ceil', all.map(ceilBits), '[1,0,2,3,4294967295,4294967294,1,0,0,2147483648,2147483648,2147483648,2147483647,0,0,0,1,1,0,0,2313682944,0,0,1,0,3,4294967293,0,0,0,0]');
check('bits of round', all.map(roundBits), '[-2,-1,-3,-4,0,1,-1,-1,-1,2147483647,2147483647,2147483647,-2147483648,-1,-1,-1,-2,-2,-1,-1,1981284351,-1,-1,-1,-1,-4,2,-1,-1,-1,-1]');
check('bits of trunc', all.map(truncBits), '[0,0,1,2,16777215,16777214,0,0,0,16777215,0,0,16777215,16777215,0,16777215,1,1,0,0,15204352,0,0,0,0,3,16777213,0,0,0,0]');
const { floor: down } = Math;
const either = (x, up) => { const f = up ? Math.ceil : down; return f(x) << 1; };
check('bits of either', [ all.map(x => either(x, true)), all.map(x => either(x, false)) ], '[[2,0,4,6,-2,-4,2,0,0,0,0,0,-2,0,0,0,2,2,0,0,332398592,0,0,2,0,6,-6,0,0,0,0],[0,-2,2,4,-4,-6,0,-2,0,-2,0,-2,-2,-2,0,-2,0,2,0,0,332398592,0,0,0,-2,6,-6,0,0,0,0]]');
const own = { floor: x => x * 2.5, ceil: x => ({ valueOf: () => x + 7 }) };
check('bits of methods with these names', all.slice(0, 6).map(x => [ own.floor(x) | 0, own.ceil(x) | 0 ]), '[[1,7],[-1,6],[3,8],[6,9],[-3,5],[-6,4]]');
check('bits of texts and objects', [ Math.floor(String(read[4])) | 0, Math.ceil({ valueOf: () => read[9] }) | 0, Math.round([ read[2] ]) | 0, Math.trunc(undefined) | 0 ], '[-2,-2147483648,2,0]');

// the bits and the number
const both = x => { const n = Math.floor(x); return [ n & 7, n ]; };
check('bits and number', all.map(both), '[[0,0],[7,-1],[1,1],[2,2],[6,-2],[5,-3],[0,0],[7,-1],[0,0],[7,2147483647],[0,2147483648],[7,-2147483649],[7,-2147483649],[7,4294967295],[0,4294967296],[7,4503599627370495],[0,-4503599627370496],[1,4503599627370497],[0,9223372036854776000],[0,-9223372036854776000],[0,10000000000000000000],[0,1e+300],[0,-1e+300],[0,0],[7,-1],[3,3],[5,-3],[0,-0],[0,Infinity],[0,-Infinity],[0,NaN]]');
const whole = x => Math.floor(x) === x;
check('whole numbers', all.map(whole), '[false,false,false,false,false,false,false,false,true,false,true,false,true,false,true,false,false,true,true,true,true,true,true,false,false,true,true,true,true,true,false]');

// as places in a list
const places = [ 'a', 'b', 'c', 'd' ], bytes = new Uint8Array([ 5, 6, 7, 8 ]);
const pick = x => [ places[Math.floor(x)], bytes[Math.ceil(x)], places[Math.round(x)], bytes[x] ];
check('places', all.map(pick), '[[a,6,b,undefined],[undefined,5,a,undefined],[b,7,c,undefined],[c,8,d,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[a,6,a,undefined],[undefined,5,a,undefined],[a,5,a,5],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[a,6,a,undefined],[undefined,5,a,undefined],[d,8,d,8],[undefined,undefined,undefined,undefined],[a,5,a,5],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined],[undefined,undefined,undefined,undefined]]');

// sums that go on after a value that is no int32
const sums = list => {
  let down = 0, up = 0, bits = 0;
  for (let k = 0; k < list.length; k++) {
    down += Math.floor(list[k]);
    up += Math.ceil(list[k]);
    bits ^= Math.round(list[k]);
  }
  return [ down, up, bits ];
};
check('sums', [ sums(all.slice(0, 9)), sums(all.slice(0, 15)), sums(all.slice(2, 17)), sums(all.slice(3, 30)), sums(all) ], '[[-4,4,1],[8589934584,8589934595,-2],[8589934584,8589934595,-2],[NaN,NaN,-1981284349],[NaN,NaN,-1981284352]]');

// zeros keep their sign wherever they are put
const box = { some: 'text' }, kept = new Float32Array(4);
const put = (x, k) => { box.some = Math.round(x); kept[k] = Math.ceil(x); return [ box.some, 1 / box.some, kept[k] ]; };
check('zeros', [ -0.2, -0.5, 0.2, -0, -0.7, 0.5 ].map((x, k) => put(x * (read[8] + 1), k & 3)), '[[-0,-Infinity,-0],[-0,-Infinity,-0],[0,Infinity,1],[-0,-Infinity,-0],[-1,-1,-0],[1,1,1]]');
const counts = new Map();
for (const x of all) counts.set(Math.round(x), (counts.get(Math.round(x)) ?? 0) + 1);
check('as keys', [ ...counts ], '[[1,1],[0,7],[2,1],[3,2],[-1,1],[-2,1],[2147483648,2],[-2147483648,1],[-2147483649,1],[4294967296,2],[4503599627370496,1],[-4503599627370495,1],[4503599627370497,1],[9223372036854776000,1],[-9223372036854776000,1],[10000000000000000000,1],[1e+300,1],[-1e+300,1],[-3,1],[Infinity,1],[-Infinity,1],[NaN,1]]');
