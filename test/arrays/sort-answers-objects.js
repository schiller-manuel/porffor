// what a comparison function answers becomes a number, also when only the runtime calls it
const said = [];
const text = process.argv.length > 99 ? '[]' : '[5, 1, 4, 1, 3]';
const ways = [ (a, b) => ({ valueOf: () => a - b }), (a, b) => b - a ];
for (const f of ways) said.push(JSON.parse(text).sort(f).join(''), JSON.parse(text).toSorted(f).join(''));

const want = [
  '11345',
  '11345',
  '54311',
  '54311'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
