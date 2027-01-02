// the hex and base64 texts of bytes, btoa and atob: every length, padding, white space, and what is wrong
const later = String(Date.now()).slice(99);
const is = (name, got, expected) => {
  if (got !== expected) throw new Error(`${name}: ${JSON.stringify(got)} instead of ${JSON.stringify(expected)}`);
};
const wide = s => ('\u0100' + s + later).slice(1);

const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', hexDigits = '0123456789abcdef';
const base64 = bytes => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const left = bytes.length - i, bits = bytes[i] << 16 | (bytes[i + 1] ?? 0) << 8 | (bytes[i + 2] ?? 0);
    out += digits[bits >> 18] + digits[bits >> 12 & 63] + (left > 1 ? digits[bits >> 6 & 63] : '=') + (left > 2 ? digits[bits & 63] : '=');
  }
  return out;
};

for (let n = 0; n < 220; n++) {
  const bytes = Array.from({ length: n }, (_, i) => i * 167 + n * 41 & 255);
  const text = String.fromCharCode(...bytes) + later, expected = base64(bytes);
  // between others, which must not show
  const b = Buffer.from([ 255, ...bytes, 255 ]).subarray(1, n + 1);
  is(`${n} hex`, b.toString('hex'), bytes.map(x => hexDigits[x >> 4] + hexDigits[x & 15]).join(''));
  is(`${n} base64`, b.toString('base64'), expected);
  is(`${n} base64url`, b.toString('base64url'), expected.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''));
  is(`${n} btoa`, btoa(text), expected);
  is(`${n} btoa of a two-byte text`, btoa(wide(text)), expected);
  for (const s of [ expected, expected.replaceAll('=', '') ]) {
    is(`${n} atob`, atob(s + later), text);
    is(`${n} atob of a two-byte text`, atob(wide(s)), text);
    is(`${n} atob of lines`, atob(` ${s.replace(/.{19}/g, '$&\r\n')}\t\f` + later), text);
  }
}
const all = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
is('part of hex', all.hexSlice(9, 12), '090a0b');
is('part of base64', all.base64Slice(250, 256), '+vv8/f7/');
is('part of base64url', all.base64urlSlice(251, 255), '-_z9_g');
is('nothing', all.toString('hex', 7, 7) + all.toString('base64', 9, 3), '');

const fails = (name, f, message) => {
  let error;
  try {
    f();
  } catch (e) {
    error = e;
  }
  is(name, `${error?.name} ${error?.code} ${error?.message}`, `InvalidCharacterError 5 ${message}`);
};
const bad = 'Invalid character', cut = 'The string to be decoded is not correctly encoded.';
fails('btoa above 0xff', () => btoa('aaaaaaaaaaaaaaaaaaaa\u0100' + later), bad);
for (const [ s, result ] of [
  [ '', '' ], [ ' \n', '' ], [ 'YQ', 'a' ], [ 'YQ==', 'a' ], [ 'YR==', 'a' ], [ 'YWI=', 'ab' ], [ 'YWI', 'ab' ], [ ' Y\tW\nI\f=\r', 'ab' ], [ 'YQ = = ', 'a' ],
  [ 'Y', cut ], [ 'YWJjY', cut ], [ 'Y===', bad ], [ 'Y==', cut ], [ 'YQ=', bad ], [ 'YWI==', bad ], [ 'YWJj=', bad ], [ 'YWJj==', bad ],
  [ '=', bad ], [ '==', bad ], [ '===', bad ], [ 'YQ==YQ==', bad ], [ 'Y=Q=', bad ], [ 'YQ-_', bad ], [ 'YQ\v==', bad ], [ 'YQ\0', bad ],
  [ 'YWJ\xe9', bad ], [ 'YWJ\u0141', bad ], [ 'Y*', bad ]
]) {
  // at the start and behind some blocks
  for (const before of [ 0, 1, 5, 63, 64, 200 ]) {
    for (const text of [ 'QUJD'.repeat(before) + s + later, wide('QUJD'.repeat(before) + s) ]) {
      const name = `atob ${before} ${JSON.stringify(s)}`;
      if (result === bad || result === cut) fails(name, () => atob(text), result);
      else is(name, atob(text), 'ABC'.repeat(before) + result);
    }
  }
}
is('converted', btoa(12 + later) + btoa(null) + atob({ toString: () => 'YQ==' + later }), 'MTI=bnVsbA==a');

// these are the language's, which a program can replace
delete Uint8Array.prototype.toHex;
Uint8Array.prototype.toBase64 = Uint8Array.fromBase64 = () => {
  throw new Error('called');
};
is('without the language\'s', all.toString('hex', 9, 12) + all.toString('base64', 250) + btoa('a' + later) + atob('YQ==' + later), '090a0b+vv8/f7/YQ==a');
console.log('ok');
