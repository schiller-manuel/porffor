// parts of an object that are made after it, with collections in between, live as long as it does
const churn = () => { let n = 0; for (let i = 0; i < 60000; i++) n += new Array(150).fill(i).length; return n; };
const slow = (...a) => ({ toString() { churn(); return a.join(' '); } });
const made = [];
for (let i = 0; i < 6; i++) {
  made.push(new Error(slow('an error', i)), new TypeError(slow('a type', i)), new AggregateError([], slow('several', i)), new SuppressedError(1, 2, slow('covered', i)));
}
churn();
const others = [];
for (let i = 0; i < 20000; i++) others.push([ 'over it', i % 10 ].join(' '));
churn();
const kinds = [ 'an error', 'a type', 'several', 'covered' ], wrong = made.map((e, i) => [ e.message, kinds[i & 3] + ' ' + (i >> 2) ]).filter(([ a, b ]) => a !== b);
if (wrong.length || others.length !== 20000) throw new Error(wrong.length + ' wrong: ' + wrong.slice(0, 3).join(' | '));
