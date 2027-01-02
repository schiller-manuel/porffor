// everything against everything, known and unknown
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const s1 = Symbol('a'), s2 = Symbol('a'), o1 = { a: 1 }, o2 = { a: 1 }, f1 = () => 1, f2 = () => 1, a1 = [ 1 ], a2 = [ 1 ], late = JSON.parse('[0,-0,1,"ab","abc","",null,true,false,1.5]');
let rope = 'x'; for (let i = 0; i < 40; i++) rope += String.fromCharCode(97 + i % 26) + i;
let rope2 = 'x'; for (let i = 0; i < 40; i++) rope2 += String.fromCharCode(97 + i % 26) + i;
const wide = 'ab\u1234', wide2 = JSON.parse('"ab\\u1234"'), narrow = (wide + 'c').slice(0, 2);
const all = [ 0, -0, NaN, 1, 2 ** 31, 2 ** 32, -1, 1.009765625, Infinity, -Infinity, '', 'ab', 'abc', wide, wide2, narrow, rope, rope2, rope.slice(0, 20), true, false, null, undefined, s1, s2, Symbol.iterator, Symbol.for('x'), Symbol.for('x'),
  o1, o2, f1, f2, Math.max, Math.min, a1, a2, new Date(0), new Date(0), /a/, /a/, new String('ab'), new Number(0), class {}, new Map(), new Uint8Array(2), new Proxy(o1, {}), globalThis, 0n, 1n, -1n, 10n ** 20n, 10n ** 20n, BigInt('100000000000000000000'), 2n ** 61n, 2n ** 62n, -(2n ** 62n), BigInt(0), ...late ];
const eq = (a, b) => a === b, ne = (a, b) => a !== b, inner = { v: null };
const find = (list, x) => { for (let i = 0; i < list.length; i++) if (list[i] === x) return i; return -1; };
const has = (list, x) => { let i = list.length; while (i--) if (list[i] === x || list[i] !== list[i] && x !== x) return i; return -1; };
class Pair { constructor(a, b) { this.a = a; this.b = b; } same() { return this.a === this.b; } sw() { switch (this.a) { case this.b: return 1; } return 0; } }
let hash = 0, n = 0;
for (let i = 0; i < all.length; i++) {
  let row = '';
  for (let j = 0; j < all.length; j++) {
    const a = all[i], b = all[j]; inner.v = a;
    const r = [ eq(a, b), !ne(a, b), inner.v === b, new Pair(a, b).same(), !!new Pair(a, b).sw(), a === o1 === (b === o1), a === f1, b === a1, a === s1, null === b, a === undefined, a === true, eq(b, a) ];
    row += r[0] ? '1' : '0';
    for (const x of r) hash = (hash * 31 + (x ? 1 : 2)) % 1000003;
    if (r[0] !== r[1] || r[0] !== r[2] || r[0] !== r[3] || r[0] !== r[4] || r[0] !== r[12]) n++;
  }
  say(i + ' ' + parseInt(row.split('').reverse().join('').slice(0, 50), 2).toString(36) + ' ' + find(all, all[i]) + ' ' + has(all, all[i]) + ' ' + all.indexOf(all[i]));
}
say(hash + ' ' + n);

const want = [
  '0 163bqi51c 0 58 0',
  '1 163bqi51c 0 58 0',
  '2 0 -1 2 -1',
  '3 1k4fnc6ps 3 59 3',
  '4 0 4 4 4',
  '5 0 5 5 5',
  '6 0 6 6 6',
  '7 0 7 7 7',
  '8 0 8 8 8',
  '9 0 9 9 9',
  '10 cgzh6phq8 10 62 10',
  '11 348vaodfk 11 60 11',
  '12 68hqlcqv4 12 61 12',
  '13 0 13 14 13',
  '14 0 13 14 13',
  '15 348vaodfk 11 60 11',
  '16 1 16 17 16',
  '17 1 16 17 16',
  '18 2 18 18 18',
  '19 1dvxwqtyx0 19 64 19',
  '20 2rrvthnxu0 20 65 20',
  '21 oxyydezgw 21 63 21',
  '22 w 22 22 22',
  '23 1s 23 23 23',
  '24 3k 24 24 24',
  '25 74 25 25 25',
  '26 16o 26 27 26',
  '27 16o 26 27 26',
  '28 1kw 28 28 28',
  '29 35s 29 29 29',
  '30 6bk 30 30 30',
  '31 cn4 31 31 31',
  '32 pa8 32 32 32',
  '33 1ekg 33 33 33',
  '34 2t4w 34 34 34',
  '35 5m9s 35 35 35',
  '36 b8jk 36 36 36',
  '37 mh34 37 37 37',
  '38 18y68 38 38 38',
  '39 2hwcg 39 39 39',
  '40 4zsow 40 40 40',
  '41 9zlds 41 41 41',
  '42 jz6rk 42 42 42',
  '43 13ydj4 43 43 43',
  '44 27wr28 44 44 44',
  '45 4fti4g 45 45 45',
  '46 8vn08w 46 46 46',
  '47 711pp1c0 47 56 47',
  '48 zik0zk 48 48 48',
  '49 1z141z4 49 49 49',
  '50 rmfkrnk 50 52 50',
  '51 rmfkrnk 50 52 50',
  '52 rmfkrnk 50 52 50',
  '53 vkhsvls 53 53 53',
  '54 1r4zlr7k 54 54 54',
  '55 3i9z7if4 55 55 55',
  '56 711pp1c0 47 56 47',
  '57 163bqi51c 0 58 0',
  '58 163bqi51c 0 58 0',
  '59 1k4fnc6ps 3 59 3',
  '60 348vaodfk 11 60 11',
  '61 68hqlcqv4 12 61 12',
  '62 cgzh6phq8 10 62 10',
  '63 oxyydezgw 21 63 21',
  '64 1dvxwqtyx0 19 64 19',
  '65 2rrvthnxu0 20 65 20',
  '66 5jjrmzbvnk 66 66 66',
  '945948 0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
