// hex and base64: Uint8Array's own methods, atob and btoa

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual).slice(0, 200)}, expected ${String(expected).slice(0, 200)}`);
};
const show = x => x instanceof Uint8Array ? `<${x.join()}>` : Array.isArray(x) ? x.map(show).join(' ') : typeof x === 'string' ? `'${x}'` : typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x);
// what f returns, or the name and code of its error
const run = f => {
  try { return show(f()); } catch (e) { return `${e.name} ${e.code}`; }
};

// the results of a group as one number, taken from Node
let hash = 0;
const add = text => {
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 1000000007;
  hash = (hash * 31 + 10) % 1000000007;
};
const group = (expected, what) => {
  same(hash, expected, what);
  hash = 0;
};
let seed = 11;
const random = n => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};
const bytes = n => {
  const x = new Uint8Array(n);
  for (let i = 0; i < n; i++) x[i] = random(256);
  return x;
};

const url = { alphabet: 'base64url' }, bare = { omitPadding: true }, both = { alphabet: 'base64url', omitPadding: 1 };
for (let n = 0; n < 90; n++) for (let round = 0; round < 3; round++) {
  const x = bytes(n + round).subarray(round);
  const hex = x.toHex(), text = x.toBase64(), url_text = x.toBase64(url), bare_text = x.toBase64(bare), both_text = x.toBase64(both);
  for (const s of [ hex, text, url_text, bare_text, both_text ]) add(s);
  same(Uint8Array.fromHex(hex).join(), x.join(), 'fromHex');
  same(Uint8Array.fromHex(hex.toUpperCase()).join(), x.join(), 'fromHex of capitals');
  same(Uint8Array.fromBase64(text).join(), x.join(), 'fromBase64');
  same(Uint8Array.fromBase64(bare_text).join(), x.join(), 'fromBase64 without padding');
  same(Uint8Array.fromBase64(url_text, url).join(), x.join(), 'fromBase64 url');
  same(Uint8Array.fromBase64(both_text, url).join(), x.join(), 'fromBase64 url without padding');
  let spaced = '';
  for (const c of text) spaced += c + ' \n\t\r\f'.slice(random(6), random(6));
  same(Uint8Array.fromBase64(spaced).join(), x.join(), 'fromBase64 with spaces');

  // text behind and in front of the part of another buffer stays
  const target = new Uint8Array(100).fill(170), part = target.subarray(3, 3 + n);
  add(JSON.stringify(part.setFromBase64(text)) + target.join());
  target.fill(171);
  add(JSON.stringify(part.setFromHex(hex)) + target.join());
  target.fill(172);
  add(JSON.stringify(target.subarray(5, 5 + random(n + 1)).setFromHex(hex)) + target.join());

  let chars = '';
  for (const b of x) chars += String.fromCharCode(b);
  same(btoa(chars), text, 'btoa');
  same(atob(text), chars, 'atob');
  same(atob(bare_text), chars, 'atob without padding');
  same(atob(spaced), chars, 'atob with spaces');
}
group(639281483, 'to text and back');

const set = (text, options, n = 8, how = 'setFromBase64') => {
  const x = new Uint8Array(n).fill(9);
  let out;
  try { out = JSON.stringify(x[how](text, options)); } catch (e) { out = e.name; }
  return out + ' ' + x.join();
};
const any = [ x => x, x => x ][0], strict = { lastChunkHandling: 'strict' }, stop = { lastChunkHandling: 'stop-before-partial' };

const cases = [
  () => Uint8Array.fromBase64(''), '<>',
  () => Uint8Array.fromBase64(' '), '<>',
  () => Uint8Array.fromBase64('QUJD REVG'), '<65,66,67,68,69,70>',
  () => Uint8Array.fromBase64('QUJ'), '<65,66>',
  () => Uint8Array.fromBase64('QU'), '<65>',
  () => Uint8Array.fromBase64('Q'), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUJDR'), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QU='), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QU=='), '<65>',
  () => Uint8Array.fromBase64('QU = = '), '<65>',
  () => Uint8Array.fromBase64('QUJD='), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUJD===='), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUI=QUI='), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QU*D'), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUJDREVGR0hJ*'), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUJD\u0141EVG'), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUJD\u4e00REVG'), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUJDREVG\u00a0'), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('-_-_'), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('-_-_', url), '<251,255,191>',
  () => Uint8Array.fromBase64('+/+/', url), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('+/+/'), '<251,255,191>',
  () => Uint8Array.fromBase64('QUI', strict), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUI=', strict), '<65,66>',
  () => Uint8Array.fromBase64('QUJ=', strict), 'SyntaxError undefined',
  () => Uint8Array.fromBase64('QUJ='), '<65,66>',
  () => Uint8Array.fromBase64('QUJDQU', stop), '<65,66,67>',
  () => Uint8Array.fromBase64('QUJDQU==', stop), '<65,66,67,65>',
  () => Uint8Array.fromBase64('QUJDQU=', stop), '<65,66,67>',
  () => Uint8Array.fromBase64('QUJD', { alphabet: 'nope' }), 'TypeError undefined',
  () => Uint8Array.fromBase64('QUJD', { lastChunkHandling: 'nope' }), 'TypeError undefined',
  () => Uint8Array.fromBase64('QUJD', null), 'TypeError undefined',
  () => Uint8Array.fromBase64('QUJD', 5), 'TypeError undefined',
  () => Uint8Array.fromBase64(any(5)), 'TypeError undefined',
  () => Uint8Array.fromBase64(any(new String('QUJD'))), 'TypeError undefined',
  () => Uint8Array.fromHex(''), '<>',
  () => Uint8Array.fromHex('0a0B'), '<10,11>',
  () => Uint8Array.fromHex('0a0'), 'SyntaxError undefined',
  () => Uint8Array.fromHex('0a0g'), 'SyntaxError undefined',
  () => Uint8Array.fromHex('0a0b0c0d0e0f1g'), 'SyntaxError undefined',
  () => Uint8Array.fromHex('0a \u0141'), 'SyntaxError undefined',
  () => Uint8Array.fromHex('\u0130\u0131'), 'SyntaxError undefined',
  () => Uint8Array.fromHex(any(10)), 'TypeError undefined',
  () => set('QUJDREVG'), '\'{"read":8,"written":6} 65,66,67,68,69,70,9,9\'',
  () => set('QUJDREVG', undefined, 4), '\'{"read":4,"written":3} 65,66,67,9\'',
  () => set('QUJDREVG', undefined, 3), '\'{"read":4,"written":3} 65,66,67\'',
  () => set('QUJDREVG', undefined, 0), '\'{"read":0,"written":0} \'',
  () => set('QUJDREV', undefined, 5), '\'{"read":7,"written":5} 65,66,67,68,69\'',
  () => set('QUJDRE', undefined, 5), '\'{"read":6,"written":4} 65,66,67,68,9\'',
  () => set('QUJDREVG', url, 6), '\'{"read":8,"written":6} 65,66,67,68,69,70\'',
  () => set('QUJD*EVG'), '\'SyntaxError 65,66,67,9,9,9,9,9\'',
  () => set('QUJDRE*G'), '\'SyntaxError 65,66,67,9,9,9,9,9\'',
  () => set('QUJDREVGR0hJQUJD*'), '\'{"read":8,"written":6} 65,66,67,68,69,70,9,9\'',
  () => set('QUJDR'), '\'SyntaxError 65,66,67,9,9,9,9,9\'',
  () => set('QUJDR', stop), '\'{"read":4,"written":3} 65,66,67,9,9,9,9,9\'',
  () => set('4142434445', undefined, 8, 'setFromHex'), '\'{"read":10,"written":5} 65,66,67,68,69,9,9,9\'',
  () => set('4142434445', undefined, 3, 'setFromHex'), '\'{"read":6,"written":3} 65,66,67\'',
  () => set('41424x4445', undefined, 8, 'setFromHex'), '\'SyntaxError 65,66,9,9,9,9,9,9\'',
  () => set('414243444', undefined, 8, 'setFromHex'), '\'SyntaxError 9,9,9,9,9,9,9,9\'',
  () => set('41424344454647484950515253545556575x', undefined, 20, 'setFromHex'), '\'SyntaxError 65,66,67,68,69,70,71,72,73,80,81,82,83,84,85,86,87,9,9,9\'',
  () => set('4142', undefined, 0, 'setFromHex'), '\'{"read":0,"written":0} \'',
  () => Uint8Array.prototype.toHex.call([ 1 ]), 'TypeError undefined',
  () => Uint8Array.prototype.toBase64.call(new Uint8ClampedArray(2)), 'TypeError undefined',
  () => new Uint8Array(2).toBase64({ alphabet: 'nope' }), 'TypeError undefined',
  () => new Uint8Array(2).toBase64({ get alphabet() { return 'base64url'; }, get omitPadding() { return 'yes'; } }), '\'AAA\'',
  () => Uint8Array.fromHex('0102').constructor === Uint8Array, 'true',
  () => [ 'YQ==', 'YWI=', 'YWJj', 'YQ', 'Y Q = =', '', ' ', 'YR==' ].map(atob), '\'a\' \'ab\' \'abc\' \'a\' \'a\' \'\' \'\' \'a\'',
  () => [ 'a', 'a===', 'YQ=', 'YQ===', 'Y=Q=', '=', '==', '====', 'YWJj=', 'YWJj====', 'Y-_=', 'aaaaa', 'aaaaa=', 'a!', '\u0141', 'YQ==YQ==', 'YWJ\vj', 'YWJ\u00a0j' ].map(x => { try { return atob(x); } catch (e) { return e.name + e.code; } }), '\'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\' \'InvalidCharacterError5\'',
  () => atob(), 'TypeError ERR_MISSING_ARGS',
  () => atob(any(null)), '\'\u009e\u00e9e\'',
  () => atob(any(12)), '\'\u00d7\'',
  () => atob({ toString() { return 'YWI='; } }), '\'ab\'',
  () => atob(any(Symbol())), 'TypeError undefined',
  () => btoa(), 'TypeError ERR_MISSING_ARGS',
  () => btoa(any(null)), '\'bnVsbA==\'',
  () => btoa(any(undefined)), '\'dW5kZWZpbmVk\'',
  () => btoa(any(12.5)), '\'MTIuNQ==\'',
  () => btoa('\u0141'), 'InvalidCharacterError 5',
  () => btoa('\u0141ab'.slice(1)), '\'YWI=\'',
  () => btoa('ÿþ'), '\'//4=\'',
  () => btoa({ toString() { return 'obj'; } }), '\'b2Jq\'',
  () => [ atob.length, btoa.length, atob.name, btoa.name ], '1 1 \'atob\' \'btoa\''
];
for (let i = 0; i < cases.length; i += 2) same(run(cases[i]), cases[i + 1], `case ${i / 2}`);

// what is read again and in which order
{
  const log = [];
  const options = { get alphabet() { log.push('alphabet'); return 'base64'; }, get lastChunkHandling() { log.push('last'); return 'loose'; }, get omitPadding() { log.push('omit'); return false; } };
  Uint8Array.fromBase64('QUJD', options);
  new Uint8Array(4).setFromBase64('QUJD', options);
  new Uint8Array(4).toBase64(options);
  same(log.join(), 'alphabet,last,alphabet,last,alphabet,omit', 'order of options');
  // the buffer goes away while the options are read
  const gone = new Uint8Array(8);
  let error = '';
  try { gone.setFromBase64('QUJD', { get alphabet() { gone.buffer.transfer(); return 'base64'; } }); } catch (e) { error = e.name; }
  same(error, 'TypeError', 'detached by an option');
}
// buffers of changing length
{
  const grows = new Uint8Array(new ArrayBuffer(4, { maxByteLength: 16 }));
  grows.setFromHex('01020304');
  grows.buffer.resize(6);
  same(grows.toHex(), '010203040000', 'grown');
  same(JSON.stringify(grows.setFromBase64('QUJDREVGR0hJ')), '{"read":8,"written":6}', 'into grown');
  grows.buffer.resize(2);
  same(grows.toBase64(), 'QUI=', 'shrunk');
}
{
  const long = bytes(100000), text = long.toBase64();
  same(Uint8Array.fromBase64(text).join(), long.join(), 'long base64');
  same(Uint8Array.fromHex(long.toHex()).join(), long.join(), 'long hex');
  same(btoa(atob(text)), text, 'long atob');
}

if (failed !== 0) throw new Error(`${failed} failed`);
console.log('ok');
