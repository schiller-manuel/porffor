// Small BigInts are part of the value. The collector must not take them for addresses: looking up random ones in its
// tables would make all of those resident.
const list = [];
let x = 12345, expected = 0;
for (let i = 0; i < 60000; i++) {
  x = (Math.imul(x, 1103515245) + 12345) >>> 0;
  expected += x;
  list.push(BigInt(x));
}

let last = null;
for (let i = 0; i < 300000; i++) last = { value: i, before: (i & 15) === 0 ? null : last };

let sum = 0n;
for (const value of list) sum += value;
if (Number(sum) !== expected) throw new Error('the sum is ' + sum + ' instead of ' + expected);

// the tables are 256 MB
const used = process.memoryUsage().rss;
if (used > 200 * 1024 * 1024) throw new Error('60,000 BigInts used ' + Math.round(used / 1048576) + ' MB');
