// numbers that only go from list to list keep the form they have there
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': ' + String(a) + ' instead of ' + String(b)); };
const same = (a, b, what) => { eq(a.length, b.length, what + ' length'); for (let i = 0; i < a.length; i++) eq(a[i], b[i], what + ' ' + i); };
const more = process.argv.length - 2;

// swapped and turned
const reversed = list => { for (let i = 0, j = list.length - 1; i < j; i++, j--) { const t = list[i]; list[i] = list[j]; list[j] = t; } return list; };
const turned = (list, n) => { while (n-- > 0) { const first = list[0]; for (let i = 1; i < list.length; i++) list[i - 1] = list[i]; list[list.length - 1] = first; } return list; };
const counted = n => { const l = []; for (let i = 0; i < n; i++) l[i] = i * 3 - 4; return l; };
same(reversed(counted(7 + more)), [ 14, 11, 8, 5, 2, -1, -4 ], 'reversed');
same(turned(counted(6 + more), 2), [ 2, 5, 8, 11, -4, -1 ], 'turned');

// whole numbers, others, both zeros, NaN and nothing
const mixed = n => { const l = [ 1, -0, 2.5, NaN, 2 ** 31, -(2 ** 31), 2 ** 53, 0 ]; for (let i = 0; i < n; i++) l.push(i / 2); return l; };
same(reversed(mixed(3 + more)), [ 1, .5, 0, 0, 2 ** 53, -(2 ** 31), 2 ** 31, NaN, 2.5, -0, 1 ], 'mixed');
const gaps = () => { const l = [ 1, 2, 3 ]; l[6 + more] = 7; return l; };
same(reversed(gaps()), [ 7, undefined, undefined, undefined, 3, 2, 1 ], 'with gaps');

// a list of whole numbers gets one that isn't, and is still added up as it should
const sum = list => { let s = 0; for (let i = 0; i < list.length; i++) s += list[i]; return s; };
const into = (to, from, at) => { for (let i = 0; i < from.length; i++) to[at + i] = from[i]; return to; };
const whole = counted(10 + more), parts = []; for (let i = 0; i < 4 + more; i++) parts[i] = i * 1.25;
eq(sum(whole), 95, 'sum before');
eq(sum(into(whole, parts, 3)), -4 - 1 + 2 + 0 + 1.25 + 2.5 + 3.75 + 17 + 20 + 23, 'sum after');
const bits = list => { let h = 0; for (let i = 0; i < list.length; i++) h = h * 31 + list[i] | 0; return h; };
eq(bits(into(counted(4 + more), [ 2 ** 31 + more, 7 ], 1)), ((((-4 * 31 + 2 ** 31) | 0) * 31 + 7 | 0) * 31 + 5) | 0, 'bits after');

// past the end, read and written
const shifted = (list, by) => { for (let i = 0; i < list.length + by; i++) list[i] = list[i + by]; return list; };
const short = counted(4 + more), past = (list, n) => { const out = []; for (let i = 0; i < n; i++) out[i] = list[i]; return out; };
same(past(short, 6), [ -4, -1, 2, 5, undefined, undefined ], 'past the end');
eq(sum(past(short, 4)), 2, 'copied');
eq(3 in past(short, 4), true, 'there');
const moved = []; moved[2 + more] = 1; for (let i = 0; i < 2; i++) moved[i] = short[i];
same(moved, [ -4, -1, 1 ], 'filled');

// the same value into two lists, and into one of another kind
const both = (from, a, b) => { for (let i = 0; i < from.length; i++) { const x = from[i]; a[i] = x; b[from.length - 1 - i] = x; } };
const a = [ 9, 9, 9 ], b = [ .5, .5, .5 ];
both(counted(3 + more), a, b); same(a, [ -4, -1, 2 ], 'first'); same(b, [ 2, -1, -4 ], 'second');
const any = [ 'text', null, 1 ]; for (let i = 0; i < 3; i++) any[i] = b[i];
eq(any.join(), '2,-1,-4', 'among others');

// in a list that other code sees in between
const seen = counted(5 + more), log = [];
for (let i = 0; i + 1 < seen.length; i++) { const t = seen[i]; log.push(seen.join()); seen[i] = seen[i + 1]; seen[i + 1] = t; }
eq(log.join(';'), '-4,-1,2,5,8;-1,-4,2,5,8;-1,2,-4,5,8;-1,2,5,-4,8', 'seen');
eq(seen.join(), '-1,2,5,8,-4', 'at the end');

// sorted by exchanging, with a comparison of its own
const quick = (l, from, to) => {
  while (from < to) {
    const p = l[(from + to) >> 1]; let i = from, j = to;
    while (i <= j) { while (l[i] < p) i++; while (l[j] > p) j--; if (i <= j) { const t = l[i]; l[i++] = l[j]; l[j--] = t; } }
    if (j - from < to - i) { quick(l, from, j); from = i; } else { quick(l, i, to); to = j; }
  }
  return l;
};
const many = []; let r = 7; for (let i = 0; i < 300 + more; i++) { r = r * 1103515245 + 12345 & 0x7fffffff; many[i] = r % 1000; }
const want = [ ...many ].sort((x, y) => x - y); same(quick(many, 0, many.length - 1), want, 'sorted');
const halves = want.map(x => x / 2).reverse(); same(quick(halves, 0, halves.length - 1), want.map(x => x / 2), 'sorted halves');
console.log('ok');
