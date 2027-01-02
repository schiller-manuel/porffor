// adding up in a list under keys that come from data, in loops that go over unknown values
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got}, not ${want}`); };
const rounds = process.argv.length > 99 ? 1 : 3, parsed = x => JSON.parse(JSON.stringify(x));
const show = l => Object.keys(l).map(k => k + ':' + (Object.is(l[k], -0) ? '-0' : typeof l[k] === 'string' ? `'${l[k]}'` : String(l[k]))).join(' ') + ' #' + l.length;

// keys that are an index, and among them one that isn't. after that one the loop goes on where it was
const add = (rows, size) => {
  const sums = Array(size).fill(0);
  for (let r = 0; r < rounds; r++) for (const x of rows) sums[x.k] += x.v;
  return show(sums);
};
const plain = Array.from({ length: 40 }, (_, i) => ({ k: i % 5, v: i / 4 })), with_ = (...more) => parsed([ ...plain.slice(0, 20), ...more, ...plain.slice(20) ]);
const told = [
  add(parsed(plain), 5),
  add(with_({ k: '1', v: 100 }), 5),
  add(with_({ k: 1.5, v: 100 }, { k: -1, v: 7 }), 5),
  add(with_({ k: 7, v: 100 }), 5),
  add(with_({ k: 'length', v: 2 }), 5),
  add(with_({ k: null, v: 1 }, { v: 2 }), 5),
  add(with_({ k: 2, v: 'text' }, { k: 2, v: null }), 5),
  add(with_({ k: [ 3 ], v: 50 }, { k: [], v: 1 }, { k: {}, v: 1 }), 5),
  add(with_({ k: true, v: 1 }), 5),
  add(with_({ k: '__proto__', v: 1 }), 5),
];

// keys only the program itself can make
const odd = parsed(plain);
odd.splice(13, 0, { k: -0, v: 1000 }, { k: NaN, v: 3 }, { k: Infinity, v: 4 }, { k: { toString: () => '4' }, v: 2000 }, { k: { valueOf: () => 1, toString: () => 'named' }, v: 5 });
told.push(add(odd, 5));
let calls = 0;
const counted = parsed(plain);
counted[30] = { get k() { calls++; return 2; }, v: 1 };
counted[31] = { k: { toString() { calls += 100; return '3'; } }, v: 1 };

// what a key's toString does happens between the reads around it
const order = (rows, sums) => { let n = 0; for (const x of rows) { sums[x.k] += x.v; n += sums[0]; } return n + ' ' + show(sums); };
const shared = parsed(plain), totals = [ 1, 2, 3, 4, 5 ];
shared[17] = { k: { toString() { totals[0] = 1e6; shared[18].v = 5e5; return '0'; } }, v: 1 };
told.push(order(shared, totals));

// lists with holes, with texts, with something of their own, and one that gets longer by it
const into = (rows, sums) => { for (const x of rows) { sums[x.k] = sums[x.k] + x.v; } return show(sums); };
told.push(into(parsed(plain), [ 0, , 0, 'a', 0 ]), into(parsed(plain), Object.assign([ 0, 0, 0, 0, 0 ], { name: 'x' })), into(parsed(plain), []), into(parsed(plain), [ 1n, 2, 3 ].slice(1)));
const strictly = (rows, sums) => { 'use strict'; for (const x of rows) sums[x.k] += x.v; return show(sums); };
let refused = '';
try { strictly(parsed(plain), Object.freeze([ 0, 0, 0, 0, 0 ])); } catch (e) { refused = e.constructor.name; }
told.push(refused);

// counting, moving, reading alone, two lists at once
const counts = rows => { const n = [ 0, 0, 0, 0, 0 ]; for (let i = 0; i < rows.length; i++) n[rows[i].k]++; return show(n); };
const moved = (rows, by) => { const l = [ 10, 20, 30, 40, 50 ]; let s = 0; for (const i of by) { const x = rows[i], t = l[x.k]; l[x.k] = l[x.to]; l[x.to] = t; s += l[i % 5]; } return s + ' ' + show(l); };
const looked = rows => { const l = [ 1, 2, 4, 8, 16 ], names = [ 'a', 'b', 'c', 'd', 'e' ]; let s = 0, t = ''; for (const x of rows) { s += l[x.k] * x.v; t += names[x.k]; } return s + ' ' + t; };
told.push(looked(counted) + ' ' + calls);
const pairs = parsed(Array.from({ length: 9 }, (_, i) => ({ k: i % 5, to: i * 2 % 5 }))), by = parsed([ 0, 1, 2, 3, 4, 5, 6, 7, 8, 1, 1, 3 ]);
told.push(counts(with_()), counts(with_({ k: '2' }, { k: 9 }, {})), moved(pairs, by), moved([ ...pairs.slice(0, 4), { k: '4', to: 6 }, ...pairs.slice(5) ], by), looked(parsed(plain)), looked(with_({ k: 'x', v: 1 }, { k: '3', v: 1 })));

// rows that are lists, keys from a list
const table = rows => { const s = [ 0, 0, 0 ]; for (const [ k, v ] of rows) s[k] += v; return show(s); };
const keyed = (keys, v) => { const s = [ 0, 0, 0, 0 ]; for (let i = 0; i < keys.length; i++) s[keys[i]] -= v[i]; return show(s); };
told.push(table(parsed(plain.map(x => [ x.k % 3, x.v ]))), table(parsed([ [ 0, 1 ], [ 1, 2 ], [ '2', 3 ], [ 2, '4' ], [ 5 ], [ 1, 1 ] ])), keyed(parsed([ 0, 1, 2, 3, 3, 2, 1, 0 ]), parsed([ 1, 2, 3, 4, 5, 6, 7, 8 ])), keyed(parsed([ 0, 1, '2', 3, 4 ]), parsed([ 1, null, 3, 'x', 5 ])));

// tables that are there from the start, in loops of the program itself and of functions
const sums = [ 0, 0, 0, 0, 0 ], weights = [ 1, 2, 4, 8, 16 ], state = { n: 0, sum: 0, last: null, most: -1 }, names = [ 'a', 'b', , 'd' ], unseen = JSON.parse('{}');
unseen[process.argv[1]] = [ state, names, weights ];
const data = parsed(plain), strange = with_({ k: '1', v: 100 }, { k: 9, v: 1 }, { k: 'name', v: 3 });
for (let r = 0; r < rounds; r++) for (const x of data) { sums[x.k] += x.v; state.n++; state.sum += weights[x.k] * x.v; if (x.v > state.most) { state.most = x.v; state.last = x; } }
told.push(show(sums) + ` ${state.n} ${state.sum} ${state.most} ${data.indexOf(state.last)}`);
for (const x of strange) { sums[x.k] += x.v; state.n++; state.sum += weights[x.k] * x.v; }
told.push(show(sums) + ` ${state.n} ${state.sum}`);
const named = rows => { let s = ''; for (const x of rows) s += names[x.k] + state.n; return s; };
told.push(named(data.slice(0, 5)), named(strange.slice(18, 24)));
const weigh = rows => { let s = 0; for (const x of rows) { s += weights[x.k] * state.n; state.n = x.v; } return s; };
told.push(String(weigh(data)), String(weigh(strange)));

// they change in the middle: a shorter list, a property that is a getter now, one that is a text
const turning = parsed(plain);
turning[9] = { k: { toString() { weights.length = 3; return '1'; } }, v: 1 };
turning[21] = { k: { toString() { weights.push(5, 6); Object.defineProperty(state, 'n', { get: () => 2, set(v) { calls += v; }, configurable: true }); return '2'; } }, v: 1 };
turning[33] = { k: { toString() { Object.defineProperty(state, 'n', { value: '7', writable: true }); return '0'; } }, v: 1 };
calls = 0;
told.push(weigh(turning) + ' ' + calls + ' ' + state.n + ' ' + show(weights));
Object.freeze(weights); Object.freeze(state);
const last = rows => { for (const x of rows) { weights[x.k] = x.v; state.n = x.v; } return show(weights) + ' ' + state.n; };
told.push(last(data));

const want = [
  '0:105 1:111 2:117 3:123 4:129 #5',
  '0:105 1:411 2:117 3:123 4:129 #5',
  '0:105 1:111 2:117 3:123 4:129 1.5:NaN -1:NaN #5',
  '0:105 1:111 2:117 3:123 4:129 7:NaN #8',
  '0:105 1:111 2:117 3:123 4:129 #11',
  '0:105 1:111 2:117 3:123 4:129 null:NaN undefined:NaN #5',
  "0:105 1:111 2:'9.5textnull5.56.7589.250.51.7534.25textnull5.56.7589.250.51.7534.25textnull5.56.7589.25' 3:123 4:129 #5",
  '0:105 1:111 2:117 3:273 4:129 :NaN [object Object]:NaN #5',
  '0:105 1:111 2:117 3:123 4:129 true:NaN #5',
  '0:105 1:111 2:117 3:123 4:129 #5',
  '0:3105 1:111 2:117 3:123 4:6129 NaN:NaN Infinity:NaN named:NaN #5',
  '23000392.5 0:1000028.5 1:39 2:37.75 3:500040.5 4:48 #5',
  "0:35 1:NaN 2:39 3:'a0.7523.254.55.7578.259.5' 4:43 #5",
  "0:35 1:37 2:39 3:41 4:43 name:'x' #5",
  '0:NaN 1:NaN 2:NaN 3:NaN 4:NaN #5',
  '0:37 1:40 2:NaN 3:NaN 4:NaN #5',
  'TypeError',
  '1270 abcdeabcdeabcdeabcdeabcdeabcdecdcdeabcde 202',
  '0:8 1:8 2:8 3:8 4:8 #5',
  '0:8 1:8 2:9 3:8 4:8 9:NaN undefined:NaN #10',
  '360 0:10 1:50 2:30 3:20 4:40 #5',
  'NaN 0:10 1:50 2:undefined 3:30 4:40 6:20 #7',
  '1281 abcdeabcdeabcdeabcdeabcdeabcdeabcdeabcde',
  'NaN abcdeabcdeabcdeabcdeundefineddabcdeabcdeabcdeabcde',
  '0:76 1:80 2:39 #3',
  "0:1 1:3 2:'34' 5:NaN #6",
  '0:-9 1:-9 2:-9 3:-9 #4',
  '0:-1 1:0 2:-3 3:NaN 4:NaN #5',
  '0:105 1:111 2:117 3:123 4:129 #5 120 3843 9.75 39',
  '0:140 1:248 2:156 3:164 4:172 9:NaN name:NaN #10 163 NaN',
  'a163b163NaNd163NaN',
  'd163NaNb163NaNNaNa163',
  '1382.25',
  'NaN',
  'NaN 75.25 9.75 0:1 1:2 2:4 3:5 4:6 #5',
  '0:1 1:2 2:4 3:5 4:6 #5 9.75',
];
check('results', told.length, want.length);
told.forEach((x, i) => check('result ' + i, x, want[i]));
