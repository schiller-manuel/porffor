// numbers up to 1023 have one text each, which is read back by where it is. Every other text of the same digits means the same
const is = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`); };
const none = String(process.argv.length).slice(9);

const list = [], byKey = {}, map = new Map;
for (let i = 0; i < 1100; i++) {
  list.push(i * 3);
  byKey[i] = i * 5;
  map.set(String(i), i);
}
const typed = Float64Array.from(list), chars = '0123456789'.repeat(110);

const texts = [
  n => String(n), n => `${n}`, n => n + '', n => n.toString(), n => [ n ].join(), n => JSON.stringify(n), n => Object.keys({ [n]: 0 })[0],
  n => (n + none) + none, n => `<${n}>`.slice(1, -1), n => [ ...String(n) ].join(''), n => 'x'.concat(n).substring(1)
];
const numbers = {
  '+t': t => +t, 'Number(t)': t => Number(t), 't * 1': t => t * 1, 't - 0': t => t - 0, 't | 0': t => t | 0, 'parseInt(t)': t => parseInt(t), 'parseInt(t, 10)': t => parseInt(t, 10),
  'parseFloat(t)': t => parseFloat(t), 'Math.max(t)': t => Math.max(t), 'BigInt(t)': t => Number(BigInt(t)), 'list[t] / 3': t => list[t] / 3, 'byKey[t] / 5': t => byKey[t] / 5,
  'typed[t] / 3': t => typed[t] / 3, 'map.get(t)': t => map.get(t)
};
for (let n = 0; n < 1100; n += n < 12 || n > 1015 && n < 1032 || n > 95 && n < 105 ? 1 : 7) {
  for (const [ at, make ] of texts.entries()) {
    const t = make(n), what = `${n} (${at})`;
    for (const name in numbers) is(`${name} of ${what}`, numbers[name](t), n);
    is(`parseInt(t, 16) of ${what}`, parseInt(t, 16), Number('0x' + t));
    is(`-t of ${what}`, -t, -n);
    is(`chars[t] of ${what}`, chars[t], String(n % 10));
    is(`t in list of ${what}`, t in list && t in byKey && t in typed && Object.hasOwn(list, t), true);
    is(`t == n of ${what}`, t == n && !(t < n) && t === String(n), true);
  }
}

// what starts as such a text and goes on
let digits = String(process.argv.length + 5).slice(-1), all = 0;
const first = digits, start = Number(first);
for (let i = 0; i < 6; i++) {
  digits += i;
  all = all * 10 + i;
  is('a longer text', +digits, start * 10 ** (i + 1) + all);
  is('the first text', +first, start);
  is('an element at a longer text', list[digits], list[+digits]);
}

for (const [ t, want, at ] of [ [ '', 0 ], [ ' ', 0 ], [ ' 7', 7 ], [ '7 ', 7 ], [ '07', 7 ], [ '7.0', 7 ], [ '+7', 7 ], [ '-0', -0 ], [ '0x7', 7 ], [ '7e0', 7 ], [ '7n', NaN ], [ 'seven', NaN ], [ '\u0667', NaN ], [ '7', 7, 21 ] ]) {
  const text = none + t;
  is(`+'${t}'`, +text, want);
  is(`Number('${t}')`, Number(text), want);
  is(`list['${t}']`, list[text], at);
}
