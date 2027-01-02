// how many bytes texts take in utf-8, with surrogates in pairs and alone at every place
const later = String(Date.now()).slice(99);
let seed = 7;
const next = n => (seed = seed * 48271 % 0x7fffffff) % n;

const check = (text, expected) => {
  const got = [ Buffer.byteLength(text), Buffer.from(text).length, new TextEncoder().encode(text).length ];
  if (got.some(n => n !== expected)) throw new Error(`${got} instead of ${expected} for ${JSON.stringify(text.slice(0, 80))} of ${text.length}`);
};

const some = [ [ 'a', 1 ], [ '\x7f', 1 ], [ '\x80', 2 ], [ '\u07ff', 2 ], [ '\u0800', 3 ], [ '\ud7ff', 3 ], [ '\ue000', 3 ], [ '\uffff', 3 ] ];
const pairs = [ ...some, [ '\ud83d\ude00', 4 ], [ '\udbff\udfff', 4 ] ];
for (let i = 0; i < 3000; i++) {
  const from = i % 3 === 0 ? pairs : some;
  let text = later, bytes = 0;
  for (let n = next(40); n > 0; n--) {
    const [ part, size ] = from[next(from.length)];
    text += part;
    bytes += size;
  }
  check(text, bytes);
  // one alone counts like any other three bytes
  if (i % 3 === 1) check(text + '\ud83d' + 'a', bytes + 4);
  if (i % 3 === 2) check('\ude00' + text, bytes + 3);
}

// longer than eight counters of 16 bits
for (const [ part, size ] of pairs) {
  const text = (later + part).repeat(600001);
  check(text, size * 600001);
  check(text + '\ud83d\ude00', size * 600001 + 4);
}
console.log('ok');
