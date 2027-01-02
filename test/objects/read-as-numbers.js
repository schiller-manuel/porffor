// properties and elements of things nothing is known about, where the code around them takes numbers: other values must not be taken for some
const said = [], say = (...a) => { said.push(a.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
const values = [ 5, 0, -0, 2.5, -7, 4294967295, 1e300, NaN, '7', 'text', 'a longer text ' + process.argv.length, true, false, null, undefined, [ 3 ], { valueOf() { return 11; } }, new Date(9), () => 1 ].map(later);

const flags = (list, mask) => { let n = 0; for (let i = 0; i < list.length; i++) n = n * 3 + (list[i].v & mask) | 0; return n; };
const steps = list => { let n = 0; for (let i = 0; i < list.length; i++) { list[i].n = list[i].v - 1; n += list[i].n; } return n; };
const products = (list, by) => { let s = 0; for (let i = 0; i < list.length; i++) s += list[i].v * by[i]; return s; };
const places = (list, from) => { let s = ''; for (let i = 0; i < list.length; i++) s += typeof from[list[i].v] + ' '; return s; };
const eight = () => JSON.parse('[{"v":1},{"v":2},{"v":3},{"v":4},{"v":5},{"v":6},{"v":7},{"v":8}]'), plain = eight();
values.forEach((v, i) => {
  const list = eight(), by = JSON.parse('[1,2,3,4,5,6,7,8]');
  list[5].v = v;
  say(i, flags(list, 6), steps(list), products(list, by));
  by[3] = v;
  say(i, products(plain, by), flags(list, 255));
  say(i, places(list, [ 1, 'a', null ]));
});

// a whole number where a pointer would look like one
const one = x => { const o = JSON.parse('{"x":1}'); o.x = x; return o; };
const whole = o => { let n = 0; for (let i = 0; i < 4; i++) n = (n << 1) ^ o.x; return n; };
for (const v of values) say(whole(one(1)), whole(one(v)));
const least = o => { let m = 100; for (let i = 0; i < 3; i++) if (o.x < m) m = o.x - i; return m; };
for (const v of values) say(least(one(v)), typeof least(one(v)));
// indexes of a list the compiler knows
const table = [ 10, 20, 30, 40, 50, 60, 70, 80, 90 ], names = [ 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i' ];
const at = list => { let n = 0; for (let i = 0; i < list.length; i++) n += table[list[i].v]; return n; };
const named = list => { let s = ''; for (let i = 0; i < list.length; i++) s += names[list[i].v]; return s; };
for (const v of values) { const list = eight(); list[5].v = v; say(at(list), named(list)); }
// the same in a variable that never has true or false
let held = 5;
const hold = x => { if (x !== true && x !== false) held = x; };
const twice = n => { let r = 0; for (let i = 0; i < n; i++) r = (r << 1) ^ held; return r; };
const nth = n => { let r = 0; for (let i = 0; i < n; i++) r += table[held]; return r; };
for (const v of values) { hold(one(v).x); say(twice(4), nth(3)); }
const texts = o => { let n = 0; for (let i = 0; i < 3; i++) n += o.x.charCodeAt(i); return n; };
for (const v of values) { let r; try { r = texts(one(v)); } catch (e) { r = e.name; } say(r); }

const want = [
  '0 2430 27 198',
  '0 208 4907',
  '0 string object undefined undefined undefined undefined undefined undefined ',
  '1 2394 22 168',
  '1 188 4862',
  '1 string object undefined undefined undefined number undefined undefined ',
  '2 2394 22 168',
  '2 188 4862',
  '2 string object undefined undefined undefined number undefined undefined ',
  '3 2412 24.5 183',
  '3 198 4880',
  '3 string object undefined undefined undefined undefined undefined undefined ',
  '4 2394 15 126',
  '4 160 7103',
  '4 string object undefined undefined undefined undefined undefined undefined ',
  '5 2448 4294967317 25769803938',
  '5 17179869368 7157',
  '5 string object undefined undefined undefined undefined undefined undefined ',
  '6 2394 1e+300 6e+300',
  '6 4e+300 4862',
  '6 string object undefined undefined undefined undefined undefined undefined ',
  '7 2394 NaN NaN',
  '7 NaN 4862',
  '7 string object undefined undefined undefined undefined undefined undefined ',
  '8 2448 29 210',
  '8 216 4925',
  '8 string object undefined undefined undefined undefined undefined undefined ',
  '9 2394 NaN NaN',
  '9 NaN 4862',
  '9 string object undefined undefined undefined undefined undefined undefined ',
  '10 2394 NaN NaN',
  '10 NaN 4862',
  '10 string object undefined undefined undefined undefined undefined undefined ',
  '11 2394 23 174',
  '11 192 4871',
  '11 string object undefined undefined undefined undefined undefined undefined ',
  '12 2394 22 168',
  '12 188 4862',
  '12 string object undefined undefined undefined undefined undefined undefined ',
  '13 2394 22 168',
  '13 188 4862',
  '13 string object undefined undefined undefined undefined undefined undefined ',
  '14 2394 NaN NaN',
  '14 NaN 4862',
  '14 string object undefined undefined undefined undefined undefined undefined ',
  '15 2412 25 186',
  '15 200 4889',
  '15 string object undefined undefined undefined undefined undefined undefined ',
  '16 2412 33 234',
  '16 232 4961',
  '16 string object undefined undefined undefined undefined undefined undefined ',
  '17 2394 31 222',
  '17 224 4943',
  '17 string object undefined undefined undefined undefined undefined undefined ',
  '18 2394 NaN NaN',
  '18 NaN 4862',
  '18 string object undefined undefined undefined undefined undefined undefined ',
  '15 51',
  '15 0',
  '15 0',
  '15 30',
  '15 39',
  '15 5',
  '15 0',
  '15 0',
  '15 45',
  '15 0',
  '15 0',
  '15 15',
  '15 0',
  '15 0',
  '15 0',
  '15 17',
  '15 105',
  '15 119',
  '15 0',
  '5 number',
  '0 number',
  '0 number',
  '2.5 number',
  '-7 number',
  '100 number',
  '100 number',
  '100 number',
  '7 number',
  '100 number',
  '100 number',
  '1 number',
  '0 number',
  '0 number',
  '100 number',
  '3 number',
  '11 number',
  '9 number',
  '100 number',
  '430 bcdeffhi',
  '380 bcdefahi',
  '380 bcdefahi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  '450 bcdefhhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  '410 bcdefdhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  'NaN bcdefundefinedhi',
  '51 180',
  '0 30',
  '0 30',
  '30 NaN',
  '39 NaN',
  '5 NaN',
  '0 NaN',
  '0 NaN',
  '45 240',
  '0 NaN',
  '0 NaN',
  '0 NaN',
  '0 NaN',
  '0 NaN',
  '0 NaN',
  '17 120',
  '105 NaN',
  '119 NaN',
  '0 NaN',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'NaN',
  '337',
  '237',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
