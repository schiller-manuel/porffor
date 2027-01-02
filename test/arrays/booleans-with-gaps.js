// lists with booleans and undefined: made with a length, written out of order, with gaps
const ok = (is, what) => { if (!is) throw new Error(what); };
const same = (a, b, what) => ok(a === b, `${what}: ${a} instead of ${b}`);
const some = process.argv.length > 1, none = some ? undefined : true;
const show = list => { let s = ''; for (let i = 0; i < list.length; i++) s += list[i] === undefined ? i in list ? 'u' : '_' : list[i] === true ? '1' : list[i] === false ? '0' : '?'; return s; };

const sieve = n => {
  const gone = new Array(n + 1).fill(false);
  let count = 0;
  for (let i = 2; i <= n; i++) if (!gone[i]) {
    count++;
    for (let j = i * 2; j <= n; j += i) gone[j] = true;
  }
  return count;
};
same(sieve(10000), 1229, 'primes');

const late = new Array(9);
for (let i = 8; i >= 0; i -= 2) late[i] = i % 4 === 0;
same(show(late), '1_0_1_0_1', 'backwards');
late[3] = none;
same(show(late), '1_0u1_0_1', 'undefined on purpose');
same(3 in late, true, 'in'); same(5 in late, false, 'not in');
same(late.hasOwnProperty(3), true, 'own'); same(late.hasOwnProperty(7), false, 'not own');
same(Object.keys(late).join(), '0,2,3,4,6,8', 'keys');
let keys = ''; for (const i in late) keys += i;
same(keys, '023468', 'for in');
same(JSON.stringify(late), '[true,null,false,null,true,null,false,null,true]', 'json');
same(late.join('-'), 'true--false--true--false--true', 'join');
same(String([ some, none, !some ]), 'true,,false', 'text');
let each = 0; late.forEach(x => { each += x === undefined ? 100 : x ? 1 : 10; });
same(each, 123, 'each goes over gaps');
same(late.filter(x => !x).length, 3, 'filter');
same(show(late.map(x => x === undefined ? some : !x)), '0_110_1_0', 'map');
let all = ''; for (const x of late) all += typeof x + ' ';
same(all, 'boolean undefined boolean undefined boolean undefined boolean undefined boolean ', 'types');
same(late.indexOf(undefined), 3, 'indexOf'); same(late.includes(undefined), true, 'includes');
same(late.findIndex(x => x === undefined), 1, 'findIndex');
same(show(late.slice(1, 5)), '_0u1', 'slice'); same(show([ ...late ]), '1u0u1u0u1', 'spread'); same(show(late.concat([ !some ])), '1_0u1_0_10', 'concat');
same(late.pop(), true, 'pop'); same(late.pop(), undefined, 'pop a gap'); same(late.length, 7, 'length');
same(late.shift(), true, 'shift'); same(late.shift(), undefined, 'shift a gap'); same(show(late), '0u1_0', 'after');
late.length = 8; same(show(late), '0u1_0___', 'longer'); late.length = 2; late.length = 4; same(show(late), '0u__', 'shorter and longer');
late[7] = some; same(show(late), '0u_____1', 'far'); late[8] = !some; same(show(late), '0u_____10', 'next');
same(show(late.reverse()), '01_____u0', 'reverse'); same(show([ none, some, none, !some ].sort()), '01uu', 'sort');
same(show(late.fill(some, 2, 5)), '01111__u0', 'part filled'); late.splice(3, 2, none, !some, some); same(show(late), '011u01__u0', 'splice');
delete late[0]; same(show(late), '_11u01__u0', 'deleted');

// known ones, more than are written one by one
const known = [ true, false, undefined, true, , false, true, true, false, false, undefined, true, false, true, false, true, true, , false, true, false, false, true, true, false, true, undefined, false, true, true, false, false, true, false, true, true ];
same(show(known), '10u1_01100u10101' + '1_01001101u011001011', 'known');
known[some ? 1 : 0] = true; same(show(known).slice(0, 4), '11u1', 'known changed');
const fixed = () => [ true, undefined, false ]; same(show(fixed()) + show(fixed()), '1u01u0', 'the same each time');

// asked by code that knows nothing of them
const bag = { late, known, plain: [ some, !some ], n: 1 };
const from = (o, name, i) => o[name][i], key = process.argv.length > 100 ? 'n' : 'known';
same(from(bag, key, 2), undefined, 'unknown list'); same(from(bag, key, 3), true, 'unknown list'); same(from(bag, key, 5), false, 'unknown list'); same(from(bag, 'plain', '1'), false, 'unknown list');
const loose = JSON.parse('{}'); loose[process.argv[1]] = late; const held = loose[process.argv[1]];
same(held[1], true, 'held'); same(held[0], undefined, 'held gap'); same(held[4], false, 'held'); same(held.length, 10, 'held length');
held[0] = none; held[6] = some; same(show(late), 'u11u011_u0', 'written there'); held.push(some); same(show(late), 'u11u011_u01', 'grown there');
same(held.map(x => x ? 1 : 0).join(''), '0110' + '011' + '001', 'mapped there');
held[1] = 'x'; same(late[1], 'x', 'another type');

// visited places of a graph
const visit = (next, n) => {
  const seen = [], order = [ 0 ];
  seen[0] = true;
  for (let i = 0; i < order.length; i++) for (const to of next(order[i])) if (to < n && !seen[to]) { seen[to] = true; order.push(to); }
  return [ order.length, seen.length, seen.filter(x => x).length ].join();
};
same(visit(i => [ i * 2 + 1, i * 3 + 2, i + 7 ], 1000), '857,1000,857', 'graph');
same(visit(i => [ i * 2 + 6, i * 4 ], 1000), '42,955,42', 'graph with gaps');

const made = n => { const a = new Array(n); a[n - 1] = true; a[3] = some ? undefined : false; return a; };
// each list is used in one way only, so that it stays what it is
function inn(n) { const a = made(n); let s = ''; for (let i = 0; i < n; i++) s += i in a ? a[i] === undefined ? 'u' : +a[i] : '_'; return s; }
function own(n) { const a = new Array(n); a[n - 1] = true; a[3] = some ? undefined : false; let s = ''; for (let i = 0; i < n; i++) s += a.hasOwnProperty(i) ? a[i] === undefined ? 'u' : +a[i] : '_'; return s; }
function listed(n) { const a = new Array(n); a[n - 1] = true; a[3] = some ? undefined : false; let s = ''; for (const i in a) s += i + a[i]; return s; }
function gone(n) { const a = new Array(n); a[n - 1] = true; a[3] = some ? undefined : false; let s = ''; a.forEach((x, i) => { s += i + String(x); }); return s; }
function pushed(n) { const a = []; for (let i = 0; i < n; i++) a.push(i % 3 === 0 ? undefined : i % 3 === 1); a[n + 2] = true; let s = ''; for (let i = 0; i < a.length; i++) s += i in a ? a[i] === undefined ? 'u' : +a[i] : '_'; return s; }
function nogap(n) { const a = []; for (let i = 0; i < n; i++) a.push(i % 3 === 0 ? undefined : i % 3 === 1); let s = ''; for (let i = 0; i <= n; i++) s += i in a ? a[i] === undefined ? 'u' : +a[i] : '_'; return s; }
function onlygaps(n) { const a = new Array(n); for (let i = 1; i < n; i += 2) a[i] = i % 4 === 1; let s = ''; for (let i = 0; i <= n; i++) s += i in a ? a[i] === undefined ? 'u' : +a[i] : '_'; return s; }
function longer(n) { const a = []; for (let i = 0; i < n; i++) a.push(i % 3 === 0 ? undefined : i % 3 === 1); a.length = n + 4; a[n + 1] = undefined; let s = ''; for (let i = 0; i < a.length; i++) s += i in a ? a[i] === undefined ? 'u' : +a[i] : '_'; return s; }
function sliced(n) { const a = new Array(n); a[n - 1] = true; a[3] = some ? undefined : false; const b = a.slice(2); let s = ''; for (let i = 0; i < b.length; i++) s += i in b ? b[i] === undefined ? 'u' : +b[i] : '_'; return s; }
function found(n) { const a = new Array(n); a[n - 1] = true; a[3] = some ? undefined : false; return [ a.indexOf(undefined), a.lastIndexOf(undefined), a.includes(undefined), a.findIndex(x => x === undefined), a.indexOf(true) ].join(); }
function mapped(n) { const a = new Array(n); a[n - 1] = true; a[3] = some ? undefined : false; let c = 0; const b = a.map(x => { c++; return !x; }); let s = c + ' '; for (let i = 0; i < b.length; i++) s += i in b ? b[i] === undefined ? 'u' : +b[i] : '_'; return s; }
function shifted(n) { const a = []; for (let i = 0; i < n; i++) a.push(i % 3 === 0 ? undefined : i % 3 === 1); a[n + 3] = false; let s = ''; while (a.length > 2) { s += 0 in a ? 'o' : 'n'; s += String(a.shift())[0]; } return s + (1 in a) + (0 in a); }
const has = (o, k) => k in o;
function asked(n) { const a = new Array(n); a[n - 1] = true; a[3] = some ? undefined : false; const o = some ? a : { x: 1 }; let s = ''; for (const k of [ 0, 3, '3', 5, '5', n - 1, String(n - 1), n, 'length', 'x', '03' ]) s += has(o, k) ? 1 : 0; return s; }
same(inn(9), '___u____1', 'inn');
same(own(9), '___u____1', 'own');
same(listed(9), '3undefined8true', 'listed');
same(gone(9), '3undefined8true', 'gone over');
same(pushed(9), 'u10u10u10__1', 'pushed');
same(nogap(9), 'u10u10u10_', 'nogap');
same(onlygaps(9), '_1_0_1_0__', 'onlygaps');
same(longer(9), 'u10u10u10_u__', 'longer');
same(sliced(9), '_u____1', 'sliced');
same(found(9), '3,3,true,0,8', 'found');
same(mapped(9), '2 ___1____0', 'mapped');
same(shifted(9), 'ouotofouotofouotofnunutruefalse', 'shifted');
same(asked(9), '01100110100', 'asked');

// many, so that memory is collected
let sum = 0;
for (let r = 0; r < 300; r++) { const l = new Array(r + 200); for (let i = r % 3; i < l.length; i += 3) l[i] = i % 2 === 0; const m = l.map(x => x === undefined ? some : !x); for (let i = 0; i < l.length; i++) sum += (l[i] ? 1 : 0) + (m[i] ? 10 : 0) + (i in l ? 100 : 0) + (i in m ? 1000 : 0); }
const two = []; for (let i = 0; i < 40; i++) { two[i] = []; for (let j = i; j < 40; j++) two[i][j] = (i ^ j) % 3 === 0; }
let pairs = 0, gaps = 0; for (const row of two) for (let j = 0; j < 40; j++) { if (row[j]) pairs++; if (row[j] === undefined) gaps++; }
console.log('ok', sum, pairs, gaps);
