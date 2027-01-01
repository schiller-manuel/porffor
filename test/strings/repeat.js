// repeat, padStart and padEnd: pieces and results of every size, next to texts that must stay as they are

const cut = String(Date.now()).slice(99), num = x => Number(cut + x);
const narrow = 'abcdefghijklmnopqrstuvwxyz0123456789'.repeat(12) + cut, wide = 'äöü☃→αβγδ0123456789abcdefghijk'.repeat(12) + cut;

const same = (what, got, want) => {
  if (got !== want) throw new Error(`${what}: ${JSON.stringify(got).slice(0, 200)}, not ${JSON.stringify(want).slice(0, 200)}`);
};
// what has been made, and from what
const made = [];
const check = ([ got, before, piece, n, after ]) => {
  const all = before.length + n + after.length, what = `${before.length} + ${n} of ${piece.length} + ${after.length}`;
  if (got.length !== all) throw new Error(`${what}: ${got.length} characters`);
  for (let i = 0; i < all; i++) {
    const k = i - before.length, want = k < 0 ? before.charCodeAt(i) : k < n ? piece.charCodeAt(k % piece.length) : after.charCodeAt(k - n);
    if (got.charCodeAt(i) !== want) throw new Error(`${what}, at ${i}: ${got.charCodeAt(i)}, not ${want}`);
  }
};
const keep = (...x) => { made.push(x); if (made.length === 400) { made.forEach(check); made.length = 0; } };

const sizes = Array.from({ length: 20 }, (_, i) => i + 1).concat(31, 32, 33, 63, 64, 65, 127, 128, 129, 250, 300).map(num);
const totals = Array.from({ length: 40 }, (_, i) => i).concat(63, 64, 65, 125, 126, 127, 128, 129, 250, 251, 252, 253, 254, 255, 256, 257, 511, 512, 513, 1000, 1023, 1024, 1025, 2049, 5000).map(num);
for (const from of [ narrow, wide ]) {
  for (const m of sizes) {
    const piece = from.slice(m % 7, m % 7 + m);
    let last = -1;
    for (const all of totals) {
      const times = Math.ceil(all / m);
      if (times !== last) keep(piece.repeat(times), '', piece, times * m, '');
      last = times;
      for (const text of [ '', narrow.slice(0, m), wide.slice(3, 3 + m % 5), wide.slice(0, 17) ]) {
        const to = text.length + all;
        keep(text.padStart(to, piece), '', piece, all, text);
        keep(text.padEnd(to, piece), text, piece, all, '');
      }
    }
  }
}
made.forEach(check);

// pieces that are known, counts that aren't
const line = n => '-'.repeat(n), indent = n => '  '.repeat(n), dots = n => '...'.repeat(n), fives = n => 'abcde'.repeat(n), arrows = n => '→'.repeat(n), words = n => 'nine char'.repeat(n);
for (const [ f, piece ] of [ [ line, '-' ], [ indent, '  ' ], [ dots, '...' ], [ fives, 'abcde' ], [ arrows, '→' ], [ words, 'nine char' ] ]) {
  for (let n = num(0); n < 70; n++) check([ f(n), '', piece, n * piece.length, '' ]);
  for (const n of [ 255, 256, 600, 5000 ].map(num)) check([ f(n), '', piece, n * piece.length, '' ]);
}

// counts that are no whole numbers, and those that aren't allowed
const tried = n => { try { return `'${('ab' + cut).repeat(n)}'`; } catch (e) { return e.name; } };
same('counts', [ 2, 2.9, 1, 1.5, .9, 0, -0, -.9, NaN ].map(num).map(tried).join(), "'abab','abab','ab','ab','','','','',''");
same('not allowed', [ -1, -1.5, Infinity, -Infinity, 2 ** 31, 2 ** 53, 1e300 ].map(num).map(tried).join(), 'RangeError,RangeError,RangeError,RangeError,RangeError,RangeError,RangeError');
const none = n => { try { return `'${cut.repeat(n)}'`; } catch (e) { return e.name; } };
same('nothing', [ 0, 1, 5, 2 ** 53, 1e300, NaN, -1, Infinity ].map(num).map(none).join(), "'','','','','','',RangeError,RangeError");
const filled = (n, by) => `${('ab' + cut).padStart(n, by)}|${('ab' + cut).padEnd(n, by)}`;
same('fillers', [ [ 5, '' ], [ 5, 'x' ], [ 5.9, 'xy' ], [ 2, 'x' ], [ 2.99, 'x' ], [ 3, 'xy' ], [ NaN, 'x' ], [ -Infinity, 'x' ], [ 1e300, '' ] ].map(([ n, by ]) => filled(num(n), by + cut)).join(), 'ab|ab,xxxab|abxxx,xyxab|abxyx,ab|ab,ab|ab,xab|abx,ab|ab,ab|ab,ab|ab');
console.log('ok');
