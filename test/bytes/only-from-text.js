// the only typed arrays of this program come from texts, all of their properties can be read
const show = x => `${x.constructor.name} ${x.length} ${x.byteLength} ${x.byteOffset} ${x.buffer.constructor.name} ${x.buffer.byteLength} ${[ ...x ].join()}`;
for (const [ name, got, want ] of [
  [ 'base64', show(Uint8Array.fromBase64('Zm9vYg==')), 'Uint8Array 4 4 0 ArrayBuffer 4 102,111,111,98' ],
  [ 'whitespace', show(Uint8Array.fromBase64(' Z\tg=\n=')), 'Uint8Array 1 1 0 ArrayBuffer 1 102' ],
  [ 'hex', show(Uint8Array.fromHex('0aff')), 'Uint8Array 2 2 0 ArrayBuffer 2 10,255' ],
  [ 'nothing', show(Uint8Array.fromHex('')), 'Uint8Array 0 0 0 ArrayBuffer 0 ' ]
]) if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
console.log('ok');
