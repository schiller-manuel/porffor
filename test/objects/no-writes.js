// writes no property, but for-in reads the epoch of the inline caches: field writes need helpers this program doesn't have
let keys = '';
for (const key in { a: 1, b: 2 }) keys += key;
if (keys !== 'ab') throw new Error('for-in: got ' + keys);
