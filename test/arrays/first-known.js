// the first element of a list or the first object of a chain can be known while compiling, what the others are
// is only guessed. each function has a list of its own: those used in many ways aren't known
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got}, not ${want}`); };
const numbers = [], texts1 = [], texts2 = [], texts3 = [], texts4 = [], words1 = [], words2 = [], halves1 = [], halves2 = [], halves3 = [], gone = [], none = [], flags = [], objects = [];
for (let i = 0; i < 1000; i++) numbers.push(i * 3);
for (let i = 0; i < 1000; i++) texts1.push(i % 3 ? i : 'w' + i);
for (let i = 0; i < 1000; i++) texts2.push(i % 3 ? i : 'w' + i);
for (let i = 0; i < 1000; i++) texts3.push(i % 3 ? i : 'w' + i);
for (let i = 0; i < 1000; i++) texts4.push(i % 3 ? i : 'w' + i);
for (let i = 0; i < 1000; i++) words1.push(i % 300 ? 'text' + i : i);
for (let i = 0; i < 1000; i++) words2.push(i % 300 ? 'text' + i : i);
for (let i = 0; i < 1000; i++) halves1.push(i ? i % 5 ? i * 2 : i * 2 ** 33 : 0.5);
for (let i = 0; i < 1000; i++) halves2.push(i ? i * 2 ** 30 : 0.5);
for (let i = 0; i < 1000; i++) halves3.push(i ? i % 7 ? i : i + 0.25 : 2 ** 40);
for (let i = 0; i < 1000; i++) gone.push(i ? i % 6 ? i : 'g' + i : undefined);
for (let i = 0; i < 1000; i++) none.push(i ? i % 6 ? i : 'n' + i : null);
for (let i = 0; i < 1000; i++) flags.push(i ? i % 6 ? i : 'f' + i : true);
for (let i = 0; i < 1000; i++) objects.push({ v: i % 3 ? i : 'w' + i });
let next1 = null, next2 = null;
for (let i = 999; i > 0; i--) next1 = { v: i % 3 ? i : 'w' + i, next: next1 };
for (let i = 999; i > 0; i--) next2 = { v: i % 3 ? i : 'x' + i, next: next2 };
const first1 = { v: 'abc', next: next1 }, first2 = { v: 'abc', next: next2 };
// from here on it runs
const Z = process.argv.length - 2;

function lengths() {
  let s = Z;
  for (let i = 0; i < texts1.length; i++) { const x = texts1[i]; if (typeof x === 'number') s += x; else s += x.length; }
  return s;
}
same('number or length', `${lengths()}`, '333965');
function indexes() {
  let s = Z, n = 0;
  for (let i = 0; i < texts2.length; i++) {
    const x = texts2[i];
    if (x === 'w0') n++;
    else { const y = numbers[x]; s += y === undefined ? 1000000 : y; }
  }
  return `${s} ${n}`;
}
same('index or the first', indexes(), '333998001 1');
function without() {
  let s = Z;
  for (let i = 0; i < texts3.length; i++) { const x = texts3[i]; if (x.length === undefined) s += numbers[x]; else s += x.length * 10000; }
  return s;
}
same('index or with a length', `${without()}`, '13978001');
function stored() {
  const r = [];
  let s = Z;
  for (let i = 0; i < texts4.length; i++) { const x = texts4[i]; r[i] = x; if (x !== 'w0') s += numbers[x] === undefined ? 1 : 0; }
  return `${s} ${r.join('').length}`;
}
same('stored', stored(), '333 3224');

// a number first, and the others are used as texts
function codes() {
  let s = Z;
  for (let i = 0; i < words1.length; i++) { const x = words1[i]; if (x === 0) s += 100000; else s += x.charCodeAt ? x.charCodeAt(x.length - 1) : x; }
  return s;
}
same('code of the last character', `${codes()}`, '154108');
function starts() {
  let s = Z;
  for (let i = 0; i < words2.length; i++) { const x = words2[i]; if (x === 0) s += 100000; else if (x.startsWith?.('text1')) s += x.length; }
  return s;
}
same('start of a text', `${starts()}`, '100765');

// no int32 first, or later
function bits() {
  let s = Z;
  for (let i = 0; i < halves1.length; i++) { const x = halves1[i]; s += (x | 0) + (x === 0.5 ? 7 : 0) + (numbers[x] ?? 1); }
  return s;
}
same('bits of numbers', `${bits()}`, '1400607');
function largest() {
  let m = Z;
  for (let i = 0; i < halves2.length; i++) { const x = halves2[i]; if (x > m) m = x; if (numbers[x] === 3) m += 1; }
  return m;
}
same('largest', `${largest()}`, '1072668082176');
function rest() {
  let s = Z;
  for (let i = 0; i < halves3.length; i++) { const x = halves3[i]; s += (numbers[x] ?? 0) + (x & 1023); }
  return s;
}
same('index or not', `${rest()}`, '1784787');

// undefined, null or true first
function missing() {
  let s = Z;
  for (let i = 0; i < gone.length; i++) { const x = gone[i]; if (x === undefined) s += 5000; else if (typeof x === 'number') s += numbers[x] - x; else s += x.length * 100; }
  return s;
}
same('undefined first', `${missing()}`, '902368');
function nothing() {
  let s = Z;
  for (let i = 0; i < none.length; i++) { const x = none[i]; if (x === null) s += 5000; else if (typeof x === 'number') s += numbers[x] - x; else s += x.length * 100; }
  return s;
}
same('null first', `${nothing()}`, '902368');
function flagged() {
  let s = Z;
  for (let i = 0; i < flags.length; i++) { const x = flags[i]; if (x === true) s += 5000; else if (typeof x === 'number') s += numbers[x] - x; else s += x.length * 100; }
  return s;
}
same('true first', `${flagged()}`, '902368');

// properties
function properties() {
  let s = Z, n = 0;
  for (let i = 0; i < objects.length; i++) {
    const x = objects[i].v;
    if (x === 'w0') n++;
    else { const y = numbers[x]; s += y === undefined ? 1000000 : y; }
  }
  return `${s} ${n}`;
}
same('property of the first', properties(), '333998001 1');
function chain() {
  let s = Z, n = 0;
  for (let p = first1; p; p = p.next) {
    const x = p.v;
    if (x === 'abc') n++;
    else { const y = numbers[x]; s += y === undefined ? 1000000 : y; }
  }
  return `${s} ${n}`;
}
same('chain', chain(), '333998001 1');
function chained() {
  let s = Z;
  for (let p = first2; p; p = p.next) { const x = p.v; if (typeof x === 'number') s += x; else s += x.length * 1000; }
  return s;
}
same('chain, number or length', `${chained()}`, '1631667');

for (const x of failed) console.log(x);
if (failed.length) process.exit(1);
