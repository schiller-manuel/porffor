// a collection takes the pattern strings of regular expressions in use neither away nor for another's
'use strict';

const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};

// garbage for at least one collection
const churn = () => {
  let keep = null;
  for (let i = 0; i < 20000; i++) keep = [ i, 'x' + i, i % 64 === 0 ? null : keep ];
  return keep;
};

// the cache of compiled patterns keeps the first of two equal strings, only the regex refers to the second
let wrong = 0;
const flags = [ '', 'g', 'gi', 'y', 'gimsy' ];
const text = i => `a${i}` + '(b)'.repeat(i % 7);
const twice = i => {
  new RegExp(text(i), flags[i % 5]);
  const re = new RegExp(text(i), flags[i % 5]);
  churn();
  if (re.source !== text(i)) wrong++;
};
for (let i = 0; i < 100; i++) twice(i);
check(wrong, 0, 'regexes with another source');

// a new pattern at the address of the last one, which is gone. nothing else has strings this long
const letters = [ 'a', 'b', 'c', 'd', 'e' ];
const tail = 'x?'.repeat(150);
const matches = letter => new RegExp(letter + tail + '$').test('-' + letter);
for (const x of letters) matches(x);
for (let i = 0; i < 100; i++) {
  if (!matches(letters[i % 5])) wrong++;
  churn();
}
check(wrong, 0, 'patterns taken for the last one');
