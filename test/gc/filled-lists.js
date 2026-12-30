// lists whose values are made while they are being filled: memory can be collected before the last one
const small = process.argv.length > 9;
let wrong = 0, made = 0;

// large numbers are put on the heap when they're written into an array
const start = small ? 3n : 2n ** 33n, kept = [];
for (let i = 0; i < 300; i++) {
  const x = start + BigInt(i), l = [ x, x + 1n, x + 2n, x + 3n, x + 4n ];
  l.name = 'n' + i;
  kept[i % 7] = [ l, Array.of(x, x + 1n, x + 2n) ];
  for (let k = 0; k < 20; k++) kept[7] = [ x + BigInt(k) + 100n ];
  if (kept[i % 7].join() !== `${x},${x + 1n},${x + 2n},${x + 3n},${x + 4n},${x},${x + 1n},${x + 2n}`) wrong++;
}

// for-in lists the keys of an array as texts
const n = small ? 9 : 300000, list = new Array(n).fill(0);
for (let r = 0; r < 8; r++) {
  let at = 0;
  for (const k in list) {
    if (at === 0) {
      for (let i = 0; i < 5000 + r * 700; i++) made += new Array(1000).fill(i).length;
      for (let i = 0; i < n; i++) made += `other${i}`.length;
    }
    if (k !== String(at)) wrong++;
    at++;
  }
  if (at !== n) wrong++;
}

if (wrong !== 0 || made === 0) throw new Error(`${wrong} wrong`);
console.log('ok');
