// slice, concat, spread, rest patterns and Array.from copy the slots of plain arrays, fill writes them directly
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const fails = (name, fn, want) => {
  let got = 'nothing';
  try { fn(); } catch (e) { got = e.name; }
  check(name, got, want);
};
// holes show as a missing index
const show = a => {
  let out = a.length + ':';
  for (const k of Object.keys(a)) out += ` ${k}=${Object.is(a[k], -0) ? '-0' : String(a[k])}`;
  return out;
};

const slice = (a, from, to) => show(a.slice(from, to));
const holes = [ 1, , -0, undefined, 'five' ];
const longer = [ 1, 2 ];
longer.length = 12;
const extra = [ 1, 2, 3 ];
extra.x = 5;
check('slice', show(holes.slice()), '5: 0=1 2=-0 3=undefined 4=five');
check('slice range', slice(holes, 1, 3), '2: 1=-0');
check('slice from the end', slice(holes, -2), '2: 0=undefined 1=five');
check('slice to the end', slice(holes, -100, -3), '2: 0=1');
check('slice of nothing', slice(holes, 3, 2), '0:');
check('slice past the end', slice(holes, 4, 100), '1: 0=five');
check('slice with fractions', slice([ 1, 2, 3 ], 0.9, 2.9), '2: 0=1 1=2');
check('slice with nan', slice([ 1, 2, 3 ], NaN, '2'), '2: 0=1 1=2');
check('slice past the storage', slice(longer, 1), '11: 0=2');
check('slice only past the storage', slice(longer, 9, 11), '2:');
check('slice of an empty array', slice([], 0), '0:');
check('slice of properties', slice(extra, 1), '2: 0=2 1=3');
check('slice of an array-like', show(Array.prototype.slice.call({ length: 3, 0: 'a', 2: 'c' })), '3: 0=a 2=c');
let changing = [ 1, 2, 3, 4 ];
check('slice of a shrunk array', slice(changing, { valueOf() { changing.length = 2; return 1; } }), '3: 0=2');
changing = [ 1, 2 ];
check('slice of a grown array', slice(changing, { valueOf() { changing.push(3, 4); return 0; } }), '2: 0=1 1=2');
const huge = [ 1 ];
huge.length = 4294967295;
huge[4294967290] = 'far';
check('slice of a huge array', slice(huge, 4294967289), '6: 1=far');

const concat = (a, ...items) => show(a.concat(...items));
check('concat', concat([ 1 ], [ 2, , 3 ], 4, 'ab', [ [ 5 ] ], null, undefined), '9: 0=1 1=2 3=3 4=4 5=ab 6=5 7=null 8=undefined');
check('concat of nothing', concat([]), '0:');
check('concat of empty arrays', concat([], [], []), '0:');
check('concat of holes at the end', concat([ 1, , ], longer), '14: 0=1 2=1 3=2');
check('concat after holes', concat(longer, [ 7 ], 8), '14: 0=1 1=2 12=7 13=8');
check('concat of properties', concat(extra, extra), '6: 0=1 1=2 2=3 3=1 4=2 5=3');
const self = [ 1, 2 ];
check('concat with itself', concat(self, self, self), '6: 0=1 1=2 2=1 3=2 4=1 5=2');
check('concat leaves the array', show(self), '2: 0=1 1=2');
check('concat of a spreadable object', concat([ 0 ], { length: 2, 1: 'b', [Symbol.isConcatSpreadable]: true }), '3: 0=0 2=b');
const whole = [ 1, 2 ];
whole[Symbol.isConcatSpreadable] = false;
check('concat of an array that is not spreadable', [ 0 ].concat(whole).length, 2);
whole[Symbol.isConcatSpreadable] = undefined;
check('concat of one that is again', [ 0 ].concat(whole).length, 3);
const far = [];
far.length = 4294967290;
check('concat after a huge array', concat(far, 5), '4294967291: 4294967290=5');
fails('concat longer than arrays can be', () => far.concat([ 1, 2, 3, 4, 5, 6 ]), 'RangeError');

const both = (a, b) => show([ 0, ...a, ...b, 9 ]);
const first = (a, v) => show([ ...a, v ]);
check('spread first', first(holes, 6), '6: 0=1 1=undefined 2=-0 3=undefined 4=five 5=6');
check('spread', both(holes, [ , 1 ]), '9: 0=0 1=1 2=undefined 3=-0 4=undefined 5=five 6=undefined 7=1 8=9');
check('spread of nothing', first([], 1), '1: 0=1');
check('spread of two empty arrays', both([], []), '2: 0=0 1=9');
check('spread past the storage', first(longer, 3).slice(0, 26), '13: 0=1 1=2 2=undefined 3=');
check('spread of strings', both('ab', 'h\u00e9\u20ac\u{1F600}'), '8: 0=0 1=a 2=b 3=h 4=\u00e9 5=\u20ac 6=\u{1F600} 7=9');
check('spread of a string first', first('\u{1F600}x', 1), '3: 0=\u{1F600} 1=x 2=1');
check('spread of a set and a map', both(new Set([ 1, 2 ]), new Map([ [ 3, 4 ] ])), '5: 0=0 1=1 2=2 3=3,4 4=9');
check('spread of typed arrays', both(new Uint8Array(2), new Float64Array([ -0 ])), '5: 0=0 1=0 2=0 3=-0 4=9');
check('spread of iterators', both((function* () { yield 1; yield; })(), [ 5 ].values()), '5: 0=0 1=1 2=undefined 3=5 4=9');
check('spread of arguments', (function () { return first(arguments, 3); })(1, 2), '3: 0=1 1=2 2=3');
check('spread of properties', first(extra, 4), '4: 0=1 1=2 2=3 3=4');
check('holes after a spread', show([ ...[ 1 ], , 2, , ]), '4: 0=1 2=2');
for (const v of [ null, undefined, 5, {} ]) {
  fails('spread of ' + v, () => first(v, 1), 'TypeError');
  fails('spread after others of ' + v, () => both([ 1 ], v), 'TypeError');
}
changing = [ 1, 2 ];
check('spread sees earlier changes', show([ ...changing, changing.push(3), ...changing, changing.length = 1, ...changing ]), '8: 0=1 1=2 2=3 3=1 4=2 5=3 6=1 7=1');
const copy = [ ...changing ];
copy[0] = 'new';
check('a spread array is a new one', changing[0], 1);
check('spread into arguments', ((...r) => show(r))(...[ 1, , 2 ], 3, ...'ab'), '6: 0=1 1=undefined 2=2 3=3 4=a 5=b');

const rest = src => { const [ a, ...b ] = src; return `${String(a)} ${show(b)}`; };
check('rest', rest(holes), '1 4: 0=undefined 1=-0 2=undefined 3=five');
check('rest of one', rest([ 1 ]), '1 0:');
check('rest of nothing', rest([]), 'undefined 0:');
check('rest past the storage', rest(longer).slice(0, 24), '1 11: 0=2 1=undefined 2=');
check('rest of a string', rest('a\u20ac\u{1F600}'), 'a 2: 0=\u20ac 1=\u{1F600}');
check('rest of a short string', rest('abc'), 'a 2: 0=b 1=c');
check('rest of a set', rest(new Set([ 1, 2, 3 ])), '1 2: 0=2 1=3');
let assigned;
[ , ...assigned ] = holes;
check('rest in an assignment', show(assigned), '4: 0=undefined 1=-0 2=undefined 3=five');

check('from', show(Array.from(holes)), '5: 0=1 1=undefined 2=-0 3=undefined 4=five');
check('from past the storage', Array.from(longer).indexOf(undefined), 2);
check('from with a mapper', show(Array.from([ 1, , 3 ], (x, i) => `${String(x)}/${i}`)), '3: 0=1/0 1=undefined/1 2=3/2');
check('from of properties', show(Array.from(extra)), '3: 0=1 1=2 2=3');
check('from of a string', show(Array.from('a\u{1F600}')), '2: 0=a 1=\u{1F600}');
const source = [ 1 ];
Array.from(source)[0] = 2;
check('from makes a new array', source[0], 1);

const fill = (a, ...args) => show(a.fill(...args));
check('fill', fill([ 1, , 3 ], 0), '3: 0=0 1=0 2=0');
check('fill a part', fill([ 1, 2, 3, 4 ], -0, 1, -1), '4: 0=1 1=-0 2=-0 3=4');
check('fill nothing', fill([ 1, 2 ], 0, 1, 1), '2: 0=1 1=2');
check('fill past the storage', fill([ 1 ].concat(longer), 'x', 11), '13: 0=1 1=1 2=2 11=x 12=x');
check('fill with a string', fill(new Array(2), 'ab'), '2: 0=ab 1=ab');
check('fill of properties', fill([ ...extra ], undefined, 2), '3: 0=1 1=2 2=undefined');
changing = [ 1, 2, 3 ];
check('fill of a shrunk array', fill(changing, 0, { valueOf() { changing.length = 0; return 1; } }), '3: 1=0 2=0');

// copies have to keep their objects through collections
let kept = [];
for (let i = 0; i < 2000; i++) {
  const o = [ { i }, 'v' + i ];
  kept = i % 500 === 0 ? [ ...kept, o ] : i % 500 === 1 ? kept.concat([ o ]) : i % 500 === 2 ? Array.from(kept.slice(), x => x).concat([ o ]) : (kept.push(o), kept);
}
const old = new Array(100).fill(null);
for (let i = 0; i < 100; i++) {
  old.fill({ i }, i, i + 1);
  for (let j = 0; j < 200; j++) kept[j] = kept[j].slice();
}
let sum = 0;
for (let i = 0; i < kept.length; i++) sum += kept[i][0].i + kept[i][1].length;
for (let i = 0; i < 100; i++) sum += old[i].i;
check('objects', sum, 1999000 + 8890 + 4950);
