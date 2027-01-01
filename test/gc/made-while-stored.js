// values made at the moment they are stored are found by the collections after that
let failed = 0;
const check = (name, got, want) => { if (got !== want) { failed++; console.log(`${name}: ${String(got)}, not ${String(want)}`); } };
const [ zero, start, end ] = JSON.parse('[0,"left","right"]');

// minor collections start above 8 MB
const ballast = 'x'.repeat(12000000);
const churn = [];
const collect = () => { for (let i = 0; i < 1500000; i++) churn[i % 50] = 'garbage ' + i; };

// texts the compiler knows all values of, put together at runtime
const list = () => { const out = []; for (let i = 0; i < 500 + zero; i++) out.push(''); return out; };
const notes = list(), equal = list(), last = [ { note: '' } ];
const note = (i, side) => { notes[i] = 'to the ' + side; last[zero].note = 'at last ' + side; };
const same = (i, text, known) => { if (text === known) equal[i] = text; };
collect();
for (let i = 0; i < 500; i++) {
  note(i, i % 2 ? 'right' : 'left');
  same(i, start + end + i % 2, i % 2 ? 'leftright1' : 'leftright0');
}
collect();
check('built texts', notes.filter((x, i) => x !== 'to the ' + (i % 2 ? 'right' : 'left')).length, 0);
check('built text in an object', last[zero].note, 'at last right');
check('texts equal to known ones', equal.filter((x, i) => x !== 'leftright' + i % 2).length, 0);

// bigints that don't fit into a value, in arrays that are just being made
const holder = JSON.parse('{"row":null}');
const general = row => { holder.row = row; return holder.row; };
const COUNT = 160000, rows = Array(COUNT).fill(null);
let wrong = 0;
for (let i = 1; i < COUNT * 7; i++) {
  const row = rows[i % COUNT], n = -i;
  if (row) for (let k = 0; k < row.length; k++) if (row[k] !== undefined && row[k] !== BigInt(n + COUNT - k)) wrong++;
  rows[i % COUNT] = i % 2
    ? general([ BigInt(n), BigInt(n - 1), BigInt(n - 2), BigInt(n - 3), BigInt(n - 4), BigInt(n - 5), BigInt(n - 6), BigInt(n - 7) ])
    : general([ BigInt(n), BigInt(n - 1), , BigInt(n - 3), BigInt(n - 4), BigInt(n - 5), BigInt(n - 6), BigInt(n - 7) ]);
}
check('bigints', wrong, 0);

if (failed) throw new Error(failed + ' failed');
