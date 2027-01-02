// padStart, padEnd, repeat and numbers in other bases

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual).slice(0, 200)}, expected ${String(expected).slice(0, 200)}`);
};
const show = x => Array.isArray(x) ? x.map(show).join(' ') : typeof x === 'string' ? `'${x}'` : String(x);
// what arguments get asked for and in which order
let log = '';
const num = (name, v) => ({ valueOf() { log += ' ' + name; return v; }, toString() { log += ` ${name} as text`; return '*' + v; } });
// what f returns or the name of its error, and what it asked for
const run = f => {
  let out;
  log = '';
  try { out = show(f()); } catch (e) { out = e.name; }
  return out + log;
};

// the results of a group as one number, taken from Node
let hash = 0;
const add = text => {
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 1000000007;
  hash = (hash * 31 + 10) % 1000000007;
};
const group = (expected, what) => {
  same(hash, expected, what);
  hash = 0;
};
let seed = 5;
const random = n => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};

const text = (n, wide) => {
  let out = '';
  for (let i = 0; i < n; i++) out += String.fromCharCode(wide && random(3) === 0 ? 0x391 + random(20) : random(8) === 0 ? 0xe0 + random(20) : 97 + random(26));
  return out;
};
const fills = [ undefined, '', '0', ' ', 'ab', 'abc', 'é', 'Ω', 'ΩΨ', 'aΩ', 'x'.repeat(20), 'Ω'.repeat(9), 'abcdefghi' ];
for (let round = 0; round < 1500; round++) {
  const s = text(random(24), random(3) === 0), n = random(40), fill = fills[random(fills.length)];
  add(s.padStart(n, fill));
  add(s.padEnd(n, fill));
  add(s.padStart(n));
  add(s.padEnd(n));
  add(s.repeat(random(12)));
  add(s.slice(0, 1).repeat(n));
  add((s.slice(0, 3) + 'Ω').slice(0, random(4)).padStart(n, 'Ωa'.slice(random(2))));
}
group(504619627, 'texts');

const numbers = [ 0, -0, 1, -1, 9, 10, 15, 16, 35, 36, 99, 100, 255, 256, 999999999999, 1e12, 1000000000001, 2 ** 31, 2 ** 32, 2 ** 32 - 1, 2 ** 53 - 1, 2 ** 53, 2 ** 53 + 2, 2 ** 60, 2 ** 64, 1e21, 1.5, 0.1, -0.5, 1 / 3, 123.456, 1e-7, 1e300, NaN, Infinity, -Infinity ];
for (let i = 0; i < 800; i++) {
  const x = random(4) === 0 ? random(1 << 24) * random(1 << 24) * 4 + random(4) : random(1 << (1 + random(24)));
  numbers.push(random(5) === 0 ? -x : x, x / (1 + random(1000)));
}
for (const x of numbers) {
  add(String(x));
  add(x.toString());
  for (let radix = 2; radix <= 36; radix++) add(x.toString(radix));
}
group(838096544, 'numbers');
// known numbers and one digit
for (let i = -12; i < 1200; i++) {
  add(String(i) + i.toString() + `${i}` + (i + '') + [ i ] + i.toString(16) + String(i % 10));
  add(String(i).padStart(2, '0') + ':' + i.toString(16).padStart(2, '0') + ':' + (i >>> 0).toString(2).padStart(32, '0'));
}
group(503384359, 'whole numbers');

const any = [ x => x, x => x ][0], lengths = [ 5, 5.9, 2.99, 3, 3.01, -1, -Infinity, NaN, '6', '6.5', 'x', null, undefined, true, [ 7 ], '0x10', 12.5, 13, 12 ];

const cases = [
  () => lengths.map(n => 'abc'.padStart(n, '-')), '\'--abc\' \'--abc\' \'abc\' \'abc\' \'abc\' \'abc\' \'abc\' \'abc\' \'---abc\' \'---abc\' \'abc\' \'abc\' \'abc\' \'abc\' \'----abc\' \'-------------abc\' \'---------abc\' \'----------abc\' \'---------abc\'',
  () => lengths.map(n => 'abc'.padEnd(n, 'xy')), '\'abcxy\' \'abcxy\' \'abc\' \'abc\' \'abc\' \'abc\' \'abc\' \'abc\' \'abcxyx\' \'abcxyx\' \'abc\' \'abc\' \'abc\' \'abc\' \'abcxyxy\' \'abcxyxyxyxyxyxyx\' \'abcxyxyxyxyx\' \'abcxyxyxyxyxy\' \'abcxyxyxyxyx\'',
  () => [ 5, 5.9, 0.99, 0, -0, -0.5, NaN, '6', '2.5', 'x', null, undefined, true, [ 3 ], '0x5' ].map(n => 'ab'.repeat(n)), '\'ababababab\' \'ababababab\' \'\' \'\' \'\' \'\' \'\' \'abababababab\' \'abab\' \'\' \'\' \'\' \'ab\' \'ababab\' \'ababababab\'',
  () => [ null, 12, true, {}, [ 1, 2 ], NaN ].map(x => 'abc'.padStart(8, x)), '\'nullnabc\' \'12121abc\' \'truetabc\' \'[objeabc\' \'1,21,abc\' \'NaNNaabc\'',
  () => 'abc'.padStart(num('length', 8), num('fill', 3)), '\'*3*3*abc\' length fill as text',
  () => 'abc'.padEnd(num('length', 8), num('fill', 3)), '\'abc*3*3*\' length fill as text',
  () => 'abc'.padEnd(num('length', 2), num('fill', 3)), '\'abc\' length',
  () => 'aΩc'.padEnd(num('length', 14), num('fill', 3)), '\'a\u03a9c*3*3*3*3*3*\' length fill as text',
  () => 'abc'.padStart(num('length', 8), ''), '\'abc\' length',
  () => 'abc'.padStart(num('length', 8), undefined), '\'     abc\' length',
  () => 'abc'.padStart(num('length', Infinity), num('fill', 3)), 'RangeError length fill as text',
  () => 'abc'.padStart(8, any(Symbol())), 'TypeError',
  () => 'abc'.padStart(2, any(Symbol())), '\'abc\'',
  () => 'abc'.padStart(any(Symbol()), num('fill', 3)), 'TypeError',
  () => 'abc'.padStart(any(8n), num('fill', 3)), 'TypeError',
  () => 'abc'.padStart(1e10, 'a'), 'RangeError',
  () => 'abc'.padStart(Infinity, 'a'), 'RangeError',
  () => 'abc'.padStart(Infinity, ''), '\'abc\'',
  () => 'abc'.padStart(536870889, 'a'), 'RangeError',
  () => 'abc'.padEnd(536870889, 'a'), 'RangeError',
  () => 'abc'.repeat(-1), 'RangeError',
  () => 'abc'.repeat(Infinity), 'RangeError',
  () => 'abc'.repeat(-Infinity), 'RangeError',
  () => 'abc'.repeat(1e15), 'RangeError',
  () => 'abc'.repeat(178956971), 'RangeError',
  () => ''.repeat(1e15), '\'\'',
  () => ''.repeat(Infinity), 'RangeError',
  () => ''.repeat(-1), 'RangeError',
  () => 'abc'.repeat(num('count', 2)), '\'abcabc\' count',
  () => 'abc'.repeat(num('count', NaN)), '\'\' count',
  () => 'abc'.repeat(num('count', -1)), 'RangeError count',
  () => 'abc'.repeat(any(Symbol())), 'TypeError',
  () => 'abc'.repeat(any(2n)), 'TypeError',
  () => String.prototype.padStart.call(num('this', 7), num('length', 9), num('fill', 1)), '\'*1*1*1**7\' this as text length fill as text',
  () => String.prototype.padEnd.call(12.5, 9), '\'12.5     \'',
  () => String.prototype.repeat.call(num('this', 7), num('count', 3)), '\'*7*7*7\' this as text count',
  () => String.prototype.repeat.call(null, num('count', 3)), 'TypeError',
  () => String.prototype.padStart.call(undefined, num('length', 3)), 'TypeError',
  () => [ 'padStart', 'padEnd', 'repeat' ].map(name => String.prototype[name].length), '1 1 1',
  () => [ 1, 37, 0, NaN, 1.9, 36.9, -2, Infinity ].map(x => { try { return (255).toString(x); } catch (e) { return e.name; } }), '\'RangeError\' \'RangeError\' \'RangeError\' \'RangeError\' \'RangeError\' \'73\' \'RangeError\' \'RangeError\'',
  () => [ 2.5, '16', '16.5', undefined, [ 8 ] ].map(x => (255).toString(x)), '\'11111111\' \'ff\' \'ff\' \'255\' \'377\'',
  () => [ 2.5, '16', '16.5', undefined, [ 8 ] ].map(x => (-7.25).toString(x)), '\'-111.01\' \'-7.4\' \'-7.4\' \'-7.25\' \'-7.2\'',
  () => [ 2.5, '16', '16.5', undefined, [ 8 ] ].map(x => new Number(35).toString(x)), '\'100011\' \'23\' \'23\' \'35\' \'43\'',
  () => (255).toString(num('radix', 2)), '\'11111111\' radix',
  () => (255).toString(num('radix', 1)), 'RangeError radix',
  () => (255).toString(any(null)), 'RangeError',
  () => (255).toString(any(true)), 'RangeError',
  () => (255).toString(any('x')), 'RangeError',
  () => (255).toString(any(Symbol())), 'TypeError',
  () => (255).toString(any(2n)), 'TypeError',
  () => Number.prototype.toString.call('5', num('radix', 2)), 'TypeError',
  () => Number.prototype.toString.call({}, 2), 'TypeError',
  () => Number.prototype.toString.length, '1',
  () => (4e-324 + 1).toString(3), '\'1\''
];
for (let i = 0; i < cases.length; i += 2) same(run(cases[i]), cases[i + 1], `case ${i / 2}`);

// texts with and without a table of single chars, parts of a longer one, one that still grows
{
  const long = 'x'.repeat(1000) + '7';
  same(long.slice(-1).padStart(2, '0') + long.slice(998, 1000).repeat(3), '07xxxxxx', 'parts');
  let grown = '';
  for (let i = 0; i < 300; i++) {
    grown += i % 7;
    if (grown.padEnd(i + 3, '.') !== grown + '..' || grown.padStart(2) !== (i === 0 ? ' 0' : grown) || grown.repeat(2).length !== 2 * i + 2) throw new Error('grown ' + i);
  }
  const kept = grown.padStart(300), start = grown.repeat(1);
  grown += 'more';
  same([ kept.length, start.length, grown.length ].join(), '300,300,304', 'what was made before');
}

if (failed !== 0) throw new Error(`${failed} failed`);
console.log('ok');
