// The number of parts a text has, without making them.
const cut = String(Date.now()).slice(99); // empty, but not known while compiling
const fail = [];
const same = (what, got, want) => { if (got !== want) fail.push(`${what}: ${got}, not ${want}`); };

const slow = (s, by) => {
  if (by === '') return s.length;
  let n = 1;
  for (let i = 0; i + by.length <= s.length;) {
    let k = 0;
    while (k < by.length && s.charCodeAt(i + k) === by.charCodeAt(k)) k++;
    if (k === by.length) { n++; i += k; } else i++;
  }
  return n;
};

const comma = s => s.split(',').length, snow = s => s.split('☃').length, half = s => s.split('\ud83d').length;
const two = s => s.split(', ').length, twice = s => s.split(',,').length, each = s => s.split('').length;
const literal = s => s.split(/,/).length, any = (s, by) => s.split(by).length;
const inner = (s, by) => s.slice(1, -1).split(by).length, innerComma = s => s.slice(1, -1).split(',').length;
const nested = s => { let n = 0; for (const line of s.split('\n')) n += line.split(',').length; return n; };

const check = s => {
  const name = `${s.length} units`;
  same(`${name} ,`, comma(s), slow(s, ','));
  same(`${name} snow`, snow(s), slow(s, '☃'));
  same(`${name} half`, half(s), slow(s, '\ud83d'));
  same(`${name} two`, two(s), slow(s, ', '));
  same(`${name} twice`, twice(s), slow(s, ',,'));
  same(`${name} each`, each(s), slow(s, ''));
  same(`${name} literal`, literal(s), slow(s, ','));
  for (const by of [ ',' + cut, '☃' + cut, ', ' + cut, ',,' + cut, '☃☃' + cut, 'Ĭ' + cut, '' + cut, 'xyz' + cut ]) {
    same(`${name} any ${by}`, any(s, by), slow(s, by));
    same(`${name} inner ${by}`, inner(s, by), slow(s.slice(1, -1), by));
  }
  same(`${name} inner`, innerComma(s), slow(s.slice(1, -1), ','));
  let lines = 0;
  for (const line of s.split('\n')) lines += slow(line, ',');
  same(`${name} nested`, nested(s), lines);
};

let seed = 7;
const next = n => (seed = (seed * 48271) % 2147483647) % n;
// 'Ĭ' is 0x12c and ',' 0x2c: the same low byte
const bytes = [ 'a', 'b', ',', ' ', ',', '\n', 'é' ], wides = [ 'a', ',', ' ', '☃', 'Ĭ', '😀', '\n', '\ud83d', ',' ];
for (const length of [ 0, 1, 2, 3, 15, 16, 17, 31, 32, 33, 62, 63, 64, 65, 66, 127, 128, 129, 130, 191, 192, 193, 300 ]) {
  check(','.repeat(length) + cut);
  check('☃'.repeat(length) + cut);
  check('a'.repeat(length) + cut);
  for (const from of [ bytes, wides ]) {
    for (let i = 0; i < 6; i++) {
      let s = '' + cut;
      while (s.length < length) s += from[next(from.length)];
      check(s);
      check(s + ',');
      check(',' + s);
    }
  }
}

// what the separator is asked for stays
let asked = 0;
const own = { [Symbol.split](s, limit) { asked++; return [ s, limit ]; } };
same('own', any('a,b' + cut, own), 2);
same('asked', asked, 1);
same('undefined', any('a,b' + cut, undefined), 1);
same('number', any('a1b1c' + cut, 1), 3);
same('limit', ('a,b,c' + cut).split(',', 2).length, 2);
same('limit 0', ('a,b,c' + cut).split(',', 0).length, 0);

if (fail.length) throw new Error(`${fail.length} wrong\n${fail.slice(0, 20).join('\n')}`);
console.log('ok');
