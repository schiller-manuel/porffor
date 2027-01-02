// products of whole numbers: exact up to 2 ** 53, rounded like any other past it, also where they don't fit into 64 bits
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  console.log(`${name}: ${got}, not ${want}`);
  process.exitCode = 1;
};
const right = (a, b) => Number(BigInt(a) * BigInt(b));
const P = JSON.parse('[ 1, 2, 3, 7, 1000, 46341, 65536, 94906265, 94906266, 1103515245, 2147483646, 2147483647 ]');

const both = (a, b) => { a |= 0; b |= 0; return a * b + 1; };
for (const x of P) for (const y of P) for (const [ a, b ] of [ [ x, y ], [ -x, y ], [ x, -y ], [ -x, -y ] ]) check(`${a} * ${b}`, both(a, b), right(a, b) + 1);

// as far as they go when they're multiplied again and again
const grown = {
  3: (n, to) => { n |= 0; const out = []; while (n < to && n > -to && out.length < 90) { n = n * 3; out.push(n); } return out; },
  '-5': (n, to) => { n |= 0; const out = []; while (n < to && n > -to && out.length < 90) { n = n * -5; out.push(n); } return out; },
  1023: (n, to) => { n |= 0; const out = []; while (n < to && n > -to && out.length < 90) { n = n * 1023; out.push(n); } return out; },
  1025: (n, to) => { n |= 0; const out = []; while (n < to && n > -to && out.length < 90) { n = n * 1025; out.push(n); } return out; },
  4099: (n, to) => { n |= 0; const out = []; while (n < to && n > -to && out.length < 90) { n = 4099 * n; out.push(n); } return out; },
  '-65537': (n, to) => { n |= 0; const out = []; while (n < to && n > -to && out.length < 90) { n = n * -65537; out.push(n); } return out; },
  4294967297: (n, to) => { n |= 0; const out = []; while (n < to && n > -to && out.length < 90) { n = n * 4294967297; out.push(n); } return out; }
};
for (const [ by, f ] of Object.entries(grown)) for (const x of P) for (const n of [ x, -x ]) {
  let want = n;
  f(n, 1e40).forEach((got, k) => { want = right(want, by); check(`${n} by ${by}, ${k + 1} times`, got, want); });
}
const down = (n, to) => { n = -(n & 7) - 1; const out = []; while (n > -to && out.length < 90) { n = n * 4294967297; out.push(n); } return out; };
for (const n of P.slice(0, 5)) { let want = -(n & 7) - 1; down(n, 1e40).forEach((got, k) => { want = right(want, 4294967297); check(`${n} down, ${k + 1} times`, got, want); }); }
const powers = n => { n |= 0; let s = 1; const out = []; for (let i = 0; i < 33; i++) { s = s * n; out.push(s); } return out; };
for (const x of P) for (const n of [ x, -x ]) { let want = 1; powers(n).forEach((got, k) => { want = right(want, n); check(`${n} ** ${k + 1}`, got, want); }); }

// as an index, too large is past the end
const list = [ 5, 6, 7, 8 ], at = (l, i, k) => { i |= 0; k |= 0; return l[i * k]; };
check('at 3', at(list, P[0], P[2]), 8);
check('at -3', at(list, -P[0], P[2]), undefined);
check('at 2 ** 62', at(list, P[11], P[11]), undefined);
check('at 2 ** 32', at(list, P[6], P[6]), undefined);
const put = (o, i, k) => { i |= 0; k |= 0; o[i * k] = i; return Object.keys(o).at(-1); };
const putIn = (l, i, k) => { i |= 0; k |= 0; l[i * k] = i; return `${Object.keys(l).at(-1)} of ${l.length}`; };
for (const x of P.slice(7)) {
  check(`named ${x} * ${x}`, put({}, x, x), String(right(x, x)));
  check(`named ${x} * ${x} in a list`, putIn([ 0 ], x, x), `${right(x, x)} of 1`);
}
