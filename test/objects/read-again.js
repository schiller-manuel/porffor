// what a condition says about an element, a property or a variable of another function also holds when it is read again,
// unless something in between can have changed it. each function has lists and objects of its own: those used in many ways aren't known.
// Z is 0, but not known before the program runs
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got}, not ${want}`); };
const Z = process.argv.length - 2, N = 12;

// nothing in between
const words1 = []; for (let i = 0; i < N; i++) words1.push(i % 3 ? i : 'w' + i);
function lengths() { let s = Z; for (let i = Z; i < words1.length; i++) if (typeof words1[i] === 'number') s += words1[i]; else s += words1[i].length * 100; return s; }
same('typeof an element', lengths(), 848);
const recs1 = []; for (let i = 0; i < N; i++) recs1.push({ id: i, v: i % 3 ? i : 'w' + i });
function fields() { let s = Z; for (const r of recs1) s += typeof r.v === 'string' ? r.v.length * 100 : r.v; return s; }
same('typeof a property', fields(), 848);
function nested() { let s = Z; for (let i = Z; i < recs1.length; i++) { if (typeof recs1[i].v !== 'number') continue; s += recs1[i].v * 2; } return s; }
same('of an element', nested(), 96);
const lists1 = []; for (let i = 0; i < N; i++) lists1.push(i % 3 ? i : [ i, 7 ]);
function first() { let s = Z; for (let i = Z; i < lists1.length; i++) s += Array.isArray(lists1[i]) ? lists1[i][1] * 100 : lists1[i]; return s; }
same('isArray', first(), 2848);
class Circle { constructor(r) { this.r = r; } }
class Box { constructor(w, h) { this.w = w; this.h = h; } }
const shapes1 = []; for (let i = 0; i < N; i++) shapes1.push(i % 3 ? new Circle(i) : new Box(i, 2));
function area() { let s = Z; for (let i = Z; i < shapes1.length; i++) if (shapes1[i] instanceof Circle) s += shapes1[i].r; else s += shapes1[i].w * shapes1[i].h * 100; return s; }
same('instanceof', area(), 3648);
const kinds1 = []; for (let i = 0; i < N; i++) kinds1.push(i % 3 ? { kind: 'one', v: i } : { kind: 'two', text: 'abc' });
function union() { let s = Z; for (let i = Z; i < kinds1.length; i++) switch (kinds1[i].kind) { case 'one': s += kinds1[i].v; break; case 'two': s += kinds1[i].text.length * 100; } return s; }
same('told by another property', union(), 1248);
const gaps1 = []; for (let i = 0; i < N; i++) gaps1.push(i % 4 ? { v: i } : i % 8 ? null : undefined);
function before() { let s = Z; for (let i = 1 + Z; i < gaps1.length; i++) if (gaps1[i - 1] && gaps1[i]) s += gaps1[i - 1].v * gaps1[i].v; else if (gaps1[i] === null) s += 1000; return s; }
same('the one before', before(), 1000 + 2 + 6 + 30 + 42 + 90 + 110);
const signs1 = [ 0, -0, 1, -0, 'a' ];
function zeros() { let r = ''; for (let i = Z; i < signs1.length; i++) if (signs1[i] === 0) r += 1 / signs1[i] + ' '; return r; }
same('zero', zeros(), 'Infinity -Infinity -Infinity ');
const signs2 = []; for (let i = 0; i < N; i++) signs2.push(i % 3 ? i % 2 : -0);
function negated() { const r = []; for (let i = Z; i < 6; i++) { signs2.length = 5; r.push(1 / (signs2[i] ? signs2[i] : -signs2[i])); } return r.join(); }
same('minus zero', negated(), 'Infinity,1,-Infinity,Infinity,-Infinity,NaN');
const signs3 = []; for (let i = 0; i < N; i++) signs3.push({ v: i % 3 ? i % 2 ? i : undefined : -0 });
function negated2() { const r = []; for (const o of signs3) if (o.v !== undefined && r.length < 6) r.push(1 / (o.v ? o.v : -o.v)); return r.join(); }
same('minus zero of an object', negated2(), 'Infinity,1,Infinity,0.2,Infinity,0.14285714285714285');

// things in between that leave it alone
const words2 = []; for (let i = 0; i < N; i++) words2.push(i % 3 ? i : 'w' + i);
function kept() {
  let s = Z, n = 0;
  const r = [], bytes = new Uint8Array(N);
  for (let i = Z; i < words2.length; i++) if (typeof words2[i] === 'number') { n++; bytes[i] = n; r.push(i); s = Math.max(s, n) + words2[i]; } else { r.push({ i }); s += words2[i].charCodeAt(0) + words2[i].length; }
  return `${s} ${r.length} ${bytes.join('')}`;
}
same('other lists', kept(), `${(() => { let s = 0, n = 0; for (let i = 0; i < N; i++) if (i % 3) { n++; s = Math.max(s, n) + i; } else s += 119 + `w${i}`.length; return s; })()} 12 012034056078`);

// others under which the same list or object is known
const words3 = []; for (let i = 0; i < N; i++) words3.push(i % 3 ? i : 'w' + i);
const other3 = Z ? [] : words3;
function aliased() { const r = []; for (let i = Z; i < words3.length; i++) if (typeof words3[i] === 'number') { if (i === 7) other3[i] = 'seven'; r.push(words3[i] + 1); } return r.join(); }
same('stored under another name', aliased(), '2,3,5,6,seven1,9,11,12');
const words4 = []; for (let i = 0; i < N; i++) words4.push(i % 3 ? i : 'w' + i);
function near(at) { const r = []; for (let i = Z; i < words4.length; i++) if (typeof words4[i] === 'number') { words4[i > 3 ? at : 0] = 'x'; r.push(words4[i] + 1); } return r.join(); }
same('stored at another index', near(4), '2,3,x1,6,8,9,11,12');
const recs5 = []; for (let i = 0; i < N; i++) recs5.push({ v: i % 3 ? i : 'w' + i });
const last5 = recs5[5];
function field() { const r = []; for (let i = Z; i < recs5.length; i++) if (typeof recs5[i].v === 'number') { if (i === 5) last5.v = null; r.push(recs5[i].v + 1); } return r.join(); }
same('a property under another name', field(), '2,3,5,1,8,9,11,12');
const recs6 = []; for (let i = 0; i < N; i++) recs6.push({ v: i % 3 ? i : 'w' + i });
function replaced() { const r = []; for (let i = Z; i < recs6.length; i++) if (typeof recs6[i].v === 'number') { if (i === 4) recs6[i] = { v: 'new' }; r.push(recs6[i].v + 1); } return r.join(); }
same('another object in its place', replaced(), '2,3,new1,6,8,9,11,12');
const words7 = []; for (let i = 0; i < N; i++) words7.push(i % 3 ? i : 'w' + i);
function moved() { const r = []; for (let i = Z; i < 9; i++) if (typeof words7[i] === 'number') { const k = i; i += i === 5 ? 1 : 0; r.push(words7[i] + 1, words7[k] + 1); } return r.join(); }
same('another index', moved(), '2,2,3,3,5,5,w61,6,8,8,9,9');

// calls, conversions and getters that change it
const words8 = []; for (let i = 0; i < N; i++) words8.push(i % 3 ? i : 'w' + i);
function change8(i) { if (i === 8) words8[i] = [ 1, 2 ]; }
function called() { const r = []; for (let i = Z; i < words8.length; i++) if (typeof words8[i] === 'number') { change8(i); r.push(words8[i] + 1); } return r.join(' '); }
same('a function', called(), '2 3 5 6 8 1,21 11 12');
const words9 = []; for (let i = 0; i < N; i++) words9.push(i % 3 ? i : 'w' + i);
let n9 = 0;
const one9 = { valueOf() { if (++n9 === 2) words9[2] = 'two'; return 1; } };
function converted() { const r = []; for (let i = Z; i < words9.length; i++) if (typeof words9[i] === 'number') { const n = i * one9; r.push(words9[i] + n); } return r.join(); }
same('valueOf', converted(), '2,two2,8,10,14,16,20,22');
const words10 = []; for (let i = 0; i < N; i++) words10.push(i % 3 ? i : 'w' + i);
const key10 = { toString() { words10[2] = 'two'; return '2'; } };
function keyed() { const r = []; for (let i = Z; i < 4; i++) if (typeof words10[key10] === 'string' && typeof words10[i] !== 'string') { r.push(words10[i] + 1); words10[2] = 5; if (typeof words10[2] === 'number') r.push(words10[key10] + 1); } return r.join(); }
same('a key that is converted', keyed(), '2,two1');
const o11 = { v: 1, get w() { this.v = this.v === 3 ? 'three' : this.v; return 1; } };
function got() { const r = []; for (let i = Z; i < 6; i++) { if (typeof o11.v === 'number') { const n = o11.w; r.push(o11.v + n); } if (typeof o11.v === 'number') o11.v++; } return r.join(); }
same('a getter', got(), '2,3,three1');
let n12 = 0;
const o12 = { get v() { return n12++ % 2 ? 'text' : n12; } };
function gives() { const r = []; for (let i = Z; i < 4; i++) if (typeof o12.v === 'number') r.push(o12.v + 1); return r.join(); }
same('a getter that gives something else', gives(), 'text1,text1,text1,text1');
const p13 = new Proxy({ v: 1 }, { get: (o, k) => k === 'v' ? n12++ % 2 ? 'text' : 5 : o[k] });
function trapped() { n12 = 0; const r = []; for (let i = Z; i < 4; i++) if (typeof p13.v === 'number') r.push(p13.v + 1); return r.join(); }
same('a proxy', trapped(), 'text1,text1,text1,text1');

// what makes lists shorter or moves their elements
const words14 = []; for (let i = 0; i < N; i++) words14.push(i % 3 ? i : 'w' + i);
function cut() { const r = []; for (let i = Z; i < 12; i++) if (typeof words14[i] === 'number') { if (i === 7) words14.length = 7; r.push(words14[i] === undefined ? 'gone' : words14[i] + 1); } return r.join(); }
same('made shorter', cut(), '2,3,5,6,gone');
const words15 = []; for (let i = 0; i < N; i++) words15.push(i % 3 ? i : 'w' + i);
function shifted() { const r = []; for (let i = Z; i < words15.length; i++) if (typeof words15[i] === 'number') { if (i === 2) words15.shift(); r.push(words15[i] + 1); } return r.join(); }
same('shifted', shifted(), '2,w31,5,6,8,9,11,12');
const words16 = []; for (let i = 0; i < N; i++) words16.push(i % 3 ? i : 'w' + i);
function turned() { const r = []; for (let i = Z; i < words16.length; i++) if (typeof words16[i] === 'number') { if (i === 2) words16.reverse(); r.push(words16[i] + 1); } return r.join(); }
same('turned around', turned(), '2,w91,9,8,6,5,3,2');

// what is deleted is inherited
class Base { } Base.prototype.v17 = 'inherited';
class Own extends Base { constructor(v) { super(); this.v17 = v; } }
const o17 = new Own(3);
function bare() { const r = []; for (let i = Z; i < 3; i++) if (typeof o17.v17 === 'number' || i) { if (i === 1) delete o17.v17; r.push(o17.v17 + 1); } return r.join(); }
same('deleted', bare(), '4,inherited1,inherited1');

// variables of other functions
let count18 = 0;
const set18 = v => { count18 = v; };
function outer() { const r = []; for (let i = Z; i < 5; i++) { if (typeof count18 === 'number') { if (i === 3) set18('three'); r.push(count18 + 1); } if (typeof count18 === 'number') set18(i); } return r.join(); }
same('a variable', outer(), '1,1,2,three1');
function holder(list) {
  let now = null, sum = Z;
  const next = k => { now = list[k] ?? null; };
  for (let i = Z; i < 6; i++) { if (now !== null) { sum += now.v; next(i); sum += now === null ? 1000 : now.v; } else next(i); }
  return sum;
}
same('a variable a function sets', holder([ { v: 1 }, { v: 2 }, null, { v: 3 }, { v: 4 } ]), 1 + 2 + 2 + 1000 + 3 + 4 + 4 + 1000);

// what runs while a function waits
const words19 = []; for (let i = 0; i < N; i++) words19.push(i % 3 ? i : 'w' + i);
function* steps() { for (let i = Z; i < 6; i++) if (typeof words19[i] === 'number') { yield i; yield words19[i] + 1; } }
const r19 = []; for (const x of steps()) { r19.push(x); if (x === 4) words19[4] = 'four'; }
same('a generator', r19.join(), '1,2,2,3,4,four1,5,6');
const words20 = []; for (let i = 0; i < N; i++) words20.push(i % 3 ? i : 'w' + i);
async function waits() { const r = []; for (let i = Z; i < 6; i++) if (typeof words20[i] === 'number') { await null; r.push(words20[i] + 1); } return r.join(); }
const p20 = waits().then(r => { same('an async function', r, '2,3,four1,6'); });
Promise.resolve().then(() => {}).then(() => { words20[4] = 'four'; });

// handlers can be reached from in between
const words21 = []; for (let i = 0; i < N; i++) words21.push(i % 3 ? i : 'w' + i);
function thrown() {
  const r = [];
  for (let i = Z; i < 6; i++) if (typeof words21[i] === 'number') {
    try { if (i === 2) { words21[i] = 'two'; throw 1; } } catch { s21++; }
    r.push(words21[i] + 1);
  }
  return r.join();
}
let s21 = 0;
same('a handler', thrown(), '2,two1,5,6');
const fail = x => { throw x; };
function caught() {
  const r = [];
  for (let i = Z; i < 6; i++) if (typeof words21[i] === 'number') {
    try { if (i === 4) { words21[i] = 'four'; fail(i); return 'never'; } } catch { s21++; }
    r.push(words21[i] + 1);
  }
  return r.join();
}
same('a handler of what a function throws', caught(), '2,four1,6');

// callbacks
const words22 = []; for (let i = 0; i < N; i++) words22.push(i % 3 ? i : 'w' + i);
function each() { const r = []; words22.forEach((x, i) => { if (typeof words22[i] === 'number') { if (i === 5) words22[i] = null; r.push(words22[i] + 1); } }); return r.join(); }
same('in a callback', each(), '2,3,5,1,8,9,11,12');

// only some of the ways
const words23 = []; for (let i = 0; i < N; i++) words23.push(i % 4 ? i % 4 === 1 ? 'w' + i : i : null);
function some() {
  const r = [];
  for (let i = Z; i < words23.length; i++) {
    if (typeof words23[i] === 'number' || words23[i] === null) r.push(words23[i] * 2); else r.push(words23[i].length);
    if (typeof words23[i] === 'number' && i > 4 || i < 2) r.push(words23[i] + 1);
  }
  return r.join();
}
same('either', some(), '0,1,2,w11,4,6,0,2,12,7,14,8,0,2,20,11,22,12');
const words24 = []; for (let i = 0; i < N; i++) words24.push(i % 3 ? i : 'w' + i);
function around() { const r = []; let i = 1 + Z; while (typeof words24[i] === 'number' && i < 11) { r.push(words24[i]); i++; if (i === 3) i++; if (i === 6) i = 7; r.push(words24[i] + 1); } return r.join(); }
same('another time around', around(), '1,3,2,5,4,6,5,8,7,9,8,w91');
const words26 = []; for (let i = 0; i < N; i++) words26.push(i % 3 ? i : 'w' + i);
function early() { const r = []; for (let i = Z; i < 6; i++) { const t = typeof words26[i]; if (i < 2 || t === 'number') r.push(words26[i] + 1); } return r.join(); }
same('a way without a condition', early(), 'w01,2,3,5,6');
let n27 = 0;
const next27 = { valueOf() { return n27++ % 5; } };
function counted() { const r = []; for (let i = Z; i < 6; i++) { const a = next27 * 1, b = next27 * 1; if (typeof words26[a] === 'number') r.push(words26[b] + 1); } return r.join(); }
same('an index that is another number each time', counted(), 'w31,w01,3');

// functions that decide what is an instance
class Odd { static [Symbol.hasInstance](x) { if (x === 3) list25[3] = 'changed'; return typeof x === 'number'; } }
const list25 = [ 1, 'a', 2, 3, null ];
function decides() { const r = []; for (let i = Z; i < 5; i++) if (list25[i] instanceof Odd) r.push(list25[i] + 1); return r.join(); }
same('hasInstance', decides(), '2,3,changed1');

p20.then(() => { if (failed.length) throw new Error(failed.join('\n')); });
