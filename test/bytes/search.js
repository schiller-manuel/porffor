// searching, filling and swapping many bytes at once gives the same as one after another
let failures = 0;
const same = (got, want, what) => {
  if (got !== want && failures++ < 20) console.log(`${what}: ${got} instead of ${want}`);
};
const later = String(Date.now()).slice(99);
let seed = 12345 + later.length;
const random = n => (seed = (seed * 48271) % 2147483647) % n;

// the first and the last place of a needle at a multiple of step
const slow = (bytes, needle, from, step) => {
  const places = [];
  for (let i = 0; i + needle.length <= bytes.length; i += step) {
    let k = 0;
    while (k < needle.length && bytes[i + k] === needle[k]) k++;
    if (k === needle.length) places.push(i);
  }
  return [ places.find(x => x >= from) ?? -1, places.findLast(x => x <= from) ?? -1 ];
};
const check = (bytes, needle, from, what) => {
  const view = Buffer.from(bytes), [ first, last ] = slow(bytes, needle, from, 1);
  const parts = needle.length === 1 ? needle[0] : Buffer.from(needle), where = () => `${what}: ${needle} in ${bytes} from ${from}`;
  if (view.indexOf(parts, from) !== first || view.lastIndexOf(parts, from) !== last || view.includes(parts, from) !== (first >= 0)) same([ view.indexOf(parts, from), view.lastIndexOf(parts, from) ].join(), [ first, last ].join(), where());
};

// one needle at every place of every length, with its bytes elsewhere too
for (let size = 1; size < 70; size++) {
  for (let n = 1; n <= Math.min(size, 4); n++) {
    const needle = [ 7, 8, 9, 10 ].slice(0, n);
    for (let at = 0; at + n <= size; at++) {
      const bytes = Array(size).fill(1);
      needle.forEach((x, k) => bytes[at + k] = x);
      check(bytes, needle, 0, 'alone');
      check(bytes, needle, at, 'from its place');
      if (at + 1 < size) check(bytes, needle, at + 1, 'from behind it');
      if (n > 1) {
        check(bytes.map((x, i) => i < at ? 7 : x), needle, 0, 'its first byte before it');
        check(bytes.map((x, i) => i < at ? needle[n - 1] : x), needle, 0, 'its last byte before it');
        check(bytes.slice(0, at + n - 1), needle, 0, 'without its last byte');
      }
    }
  }
}
// few different bytes give many beginnings, many give long distances
for (let i = 0; i < 3000; i++) {
  const kinds = 1 + random(i % 3 === 0 ? 200 : 4), bytes = Array.from({ length: 1 + random(i % 10 === 0 ? 600 : 90) }, () => random(kinds));
  const at = random(bytes.length), needle = random(2) ? bytes.slice(at, at + 1 + random(20)) : Array.from({ length: 1 + random(3) }, () => random(kinds));
  check(bytes, needle, random(bytes.length), 'random');
}
// units of two bytes
for (let i = 0; i < 1500; i++) {
  const kinds = 1 + random(3), text = String.fromCharCode(...Array.from({ length: 1 + random(60) }, () => [ 0x101, 0x100, 1, 0x2020 ][random(kinds + 1)])) + later;
  const at = random(text.length), needle = random(2) ? text.slice(at, at + 1 + random(6)) : '\u0101\u0001', from = random(text.length), view = Buffer.from(text, 'utf16le');
  same(view.indexOf(needle, from * 2, 'utf16le'), Math.max(text.indexOf(needle, from) * 2, -1), `${escape(needle)} in ${escape(text)} from ${from}`);
  same(view.lastIndexOf(needle, from * 2, 'utf16le'), Math.max(text.lastIndexOf(needle, from) * 2, -1), `last ${escape(needle)} in ${escape(text)} from ${from}`);
}
// a byte is what is left of any number
{
  const view = Buffer.from([ 1, 2, 255, 0, 2 ]);
  same([ view.indexOf(258), view.indexOf(-1), view.indexOf(2.9), view.indexOf(NaN), view.indexOf(-254), view.lastIndexOf(2 ** 32 + 2), view.lastIndexOf(255, -4), view.indexOf(2, -1), view.indexOf(1, 5), view.indexOf(1, 99) ].join(), '1,2,1,3,1,4,-1,4,-1,-1', 'numbers');
  same([ Buffer.alloc(0).indexOf(0), Buffer.alloc(0).lastIndexOf(0), Buffer.alloc(0).indexOf(0, -1), Buffer.alloc(0).includes(0) ].join(), '-1,-1,-1,false', 'nothing to look at');
}

// fill and swap leave the bytes around them alone
for (let size = 0; size < 70; size++) {
  for (const start of [ 0, 1, 3 ]) {
    const all = Array.from({ length: size + 8 }, (_, i) => i + 1), view = Buffer.from(all);
    same(view.fill(300 + size, start, start + size), view, 'fill returns its buffer');
    same(view.join(), all.map((x, i) => i >= start && i < start + size ? 44 + size : x).join(), `fill ${size} from ${start}`);
    for (const unit of [ 2, 4, 8 ]) {
      if (size % unit) continue;
      const whole = Buffer.from(all), part = whole.subarray(start, start + size);
      same(unit === 2 ? part.swap16() : unit === 4 ? part.swap32() : part.swap64(), part, 'swap returns its buffer');
      same(whole.join(), all.map((x, i) => i >= start && i < start + size ? all[start + Math.floor((i - start) / unit) * unit + unit - 1 - (i - start) % unit] : x).join(), `swap ${size} from ${start} by ${unit}`);
    }
  }
}

if (failures) throw new Error(`${failures} wrong`);
console.log('ok');
