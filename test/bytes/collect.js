// views keep their buffer alive, and buffers go when nothing sees them
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };

const kept = [];
let garbage = 0;
for (let i = 0; i < 400; i++) {
  const x = new Uint8Array(20 + i % 50);
  for (let j = 0; j < x.length; j++) x[j] = i + j;
  // only the last of these views stays, on a buffer that has no other user
  kept.push(x.subarray(2).subarray(3, 12).subarray(1));
  kept.push(new Uint16Array(new ArrayBuffer(64), 8, 4).fill(i));
  kept.push(new Float64Array([ i, i + 0.5 ]).slice(1));
  kept.push(new Uint8Array(x));
  garbage += new Uint8Array(3000).fill(1).slice(10, 2000).length + new Float32Array(new Float32Array(100)).length;
}
eq(garbage, 400 * 2090, 'garbage');

for (let round = 0; round < 2; round++) {
  for (let i = 0; i < 400; i++) {
    const [ part, words, doubles, copy ] = kept.slice(i * 4, i * 4 + 4);
    eq(part.length, 8, 'part');
    for (let j = 0; j < 8; j++) eq(part[j], i + j + 6 & 255, 'byte ' + j + ' of ' + i);
    eq(part.buffer.byteLength, 20 + i % 50, 'whole buffer');
    eq(new Uint8Array(part.buffer)[1], i + 1 & 255, 'whole buffer, byte');
    eq(words.join(), [ i, i, i, i ].join(), 'words');
    eq(doubles[0], i + 0.5, 'double');
    eq(copy[7], i + 7 & 255, 'copy');
  }
  for (let i = 0; i < 300; i++) garbage += new Uint8Array(1000).subarray(5, 900).slice(1).length;
}

// into old views
const old = new Uint8Array(4096), pieces = [];
for (let i = 0; i < 300; i++) {
  const piece = new Uint8Array([ i, i + 1, i + 2 ]);
  old.set(piece, i * 3);
  pieces.push(old.subarray(i * 3, i * 3 + 3));
}
for (let i = 0; i < 300; i++) eq(pieces[i].join(), [ i & 255, i + 1 & 255, i + 2 & 255 ].join(), 'piece ' + i);

console.log('ok');
