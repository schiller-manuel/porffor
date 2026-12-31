// UUIDs and random integers from the stock of random bytes: their form, that they differ, wrong arguments
import * as c from 'node:crypto';

const same = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got}, expected ${want}`); };
const thrown = f => {
  try { return `none, ${f()}`; } catch (e) { return `${e.name} ${e.code}`; }
};

const form = version => new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-${version}[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`);
const options = [ undefined, {}, { disableEntropyCache: true }, { disableEntropyCache: false }, { disableEntropyCache: undefined } ];
const seen = new Set(), digits = {};
for (let i = 0; i < 600; i++) {
  const before = Date.now();
  const a = c.randomUUID(options[i % 5]), b = c.randomUUIDv7(options[i % 5]), d = crypto.randomUUID();
  const time = parseInt(b.slice(0, 8) + b.slice(9, 13), 16);
  if (!form(4).test(a) || !form(7).test(b) || !form(4).test(d)) throw new Error(`form of ${a}, ${b}, ${d}`);
  if (time < before || time > Date.now()) throw new Error(`time in ${b}`);
  seen.add(a).add(b).add(d);
  for (const x of a + d) digits[x] = (digits[x] ?? 0) + 1;
}
same(seen.size, 1800, 'different UUIDs');
// 72 of 1200 at each of 30 places on average, the 4 and the - have places of their own
for (const x of '0123567') if (digits[x] < 1900 || digits[x] > 2600) throw new Error(`${x} occurs ${digits[x]} times`);
for (const x of 'cdef') if (digits[x] < 1900 || digits[x] > 2600) throw new Error(`${x} occurs ${digits[x]} times`);

for (const f of [ c.randomUUID, c.randomUUIDv7 ]) {
  for (const x of [ null, 5, 'text', false ]) same(thrown(() => f(x)), 'TypeError ERR_INVALID_ARG_TYPE', `options ${x}`);
  for (const x of [ null, 1, 'true', {} ]) same(thrown(() => f({ disableEntropyCache: x })), 'TypeError ERR_INVALID_ARG_TYPE', `disableEntropyCache ${x}`);
}
same(crypto.randomUUID(5).length, 36, 'the one of the web takes no options');
let asked = 0;
c.randomUUID({ get disableEntropyCache() { asked++; return false; } });
same(asked, 1, 'the option is read once');

const counts = new Array(7).fill(0);
for (let i = 0; i < 7000; i++) counts[c.randomInt(7)]++;
for (const x of counts) if (x < 750 || x > 1250) throw new Error(`randomInt gives ${counts}`);
let most = 0, least = 0;
for (let i = 0; i < 200; i++) {
  const x = c.randomInt(-5, 2 ** 48 - 6), y = c.randomInt(-(2 ** 47), 2 ** 47 - 1);
  if (!Number.isInteger(x) || x < -5 || x >= 2 ** 48 - 6) throw new Error(`randomInt gives ${x}`);
  most = Math.max(most, x);
  least = Math.min(least, y);
}
if (most < 2 ** 45 || least > -(2 ** 45)) throw new Error(`large ones from ${least} to ${most}`);
same([ c.randomInt(1), c.randomInt(-5, -4), c.randomInt(7, 8), c.randomInt(2 ** 53 - 2, 2 ** 53 - 1) ].join(), `0,-5,7,${2 ** 53 - 2}`, 'only one possible');
same(thrown(() => c.randomInt(0)), 'RangeError ERR_OUT_OF_RANGE', 'randomInt(0)');
same(thrown(() => c.randomInt(5, 5)), 'RangeError ERR_OUT_OF_RANGE', 'randomInt(5, 5)');
same(thrown(() => c.randomInt(1.5)), 'TypeError ERR_INVALID_ARG_TYPE', 'randomInt(1.5)');
same(thrown(() => c.randomInt(1, 2, 3)), 'TypeError ERR_INVALID_ARG_TYPE', 'a callback that is none');
for (const [ args, name ] of [ [ [ 2 ** 48 ], 'max' ], [ [ 1, 2 ** 48 + 1 ], 'max - min' ] ]) {
  let text = '';
  try { c.randomInt(...args); } catch (e) { text = e.message; }
  same(text.startsWith(`The value of "${name}" is out of range.`), true, text);
}

const order = [];
c.randomInt(3, (e, n) => {
  order.push(e === undefined && n >= 0 && n < 3);
  c.randomInt(4, 5, (e, n) => {
    order.push(n);
    same(order.join(), 'now,true,4', 'callbacks');
    console.log('ok');
  });
});
order.push('now');
