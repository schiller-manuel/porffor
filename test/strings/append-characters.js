// texts that grow by single characters: s[i], charAt and String.fromCharCode, of both widths
const check = (what, got, want) => { if (got !== want) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
// nothing here is known when the program is compiled
const none = String(Date.now()).slice(99), text = s => s + none;
const same = (what, f, list) => { for (const [ s, want ] of list) check(`${what} of ${JSON.stringify(s)}`, f(text(s)), want); };
const long = 'The quick brown fox jumps over the lazy dog. '.repeat(20), wide = 'za\u017c\u00f3\u0142\u0107 g\u0119\u015bl\u0105 ja\u017a\u0144 '.repeat(20);

same('copy', s => { let out = ''; for (let i = 0; i < s.length; i++) out += s[i]; return out; },
  [ [ '', '' ], [ 'a', 'a' ], [ long, long ], [ wide, wide ], [ '\0\u00ff\u0100\uffff', '\0\u00ff\u0100\uffff' ], [ long + '\u20ac' + long, long + '\u20ac' + long ] ]);
same('copy by charAt', s => { let out = ''; for (let i = 0; i < s.length; i++) out += s.charAt(i); return out; }, [ [ '', '' ], [ long, long ], [ wide, wide ] ]);
same('backwards', s => { let out = ''; for (let i = s.length - 1; i >= 0; i--) out += s[i]; return out; }, [ [ 'abc', 'cba' ], [ 'a\u0100b\u00ff', '\u00ffb\u0100a' ] ]);
same('in front', s => { let out = ''; for (let i = 0; i < s.length; i++) out = s[i] + out; return out; }, [ [ 'abc', 'cba' ], [ 'a\u0100b\u00ff', '\u00ffb\u0100a' ] ]);

// past the end there is undefined, or nothing at all
same('one too many', s => { let out = '<'; for (let i = 0; i <= s.length; i++) out += s[i]; return out; }, [ [ '', '<undefined' ], [ 'ab', '<abundefined' ], [ '\u0100', '<\u0100undefined' ] ]);
same('one too many by charAt', s => { let out = '<'; for (let i = -1; i <= s.length; i++) out += s.charAt(i); return out; }, [ [ '', '<' ], [ 'ab', '<ab' ], [ '\u0100', '<\u0100' ] ]);

// chosen, replaced and looked at before
same('escape', s => {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '<') out += '&lt;'; else if (c === '"') out += '\\' + c; else if (c !== ' ') out += c;
  }
  return out;
}, [ [ 'a <b> "c"', 'a&lt;b>\\"c\\"' ], [ '\u4e00 <"', '\u4e00&lt;\\"' ] ]);
same('chosen', s => { let out = ''; for (let i = 0; i < s.length; i++) { const c = s[i], d = c < 'n' ? c : s.charAt(i + 1); out += d; } return out; }, [ [ 'anbz', 'abb' ], [ 'z\u0100', '\u0100' ] ]);
same('twice', s => { let out = ''; for (let i = 0; i + 1 < s.length; i += 2) out += s[i + 1] + s[i]; return out; }, [ [ 'abcd', 'badc' ], [ 'a\u0100b\u00ff', '\u0100a\u00ffb' ] ]);
same('between texts', s => { let out = ''; for (let i = 0; i < s.length; i++) out += `[${s[i]}:${i}]`; return out; }, [ [ 'ab', '[a:0][b:1]' ], [ '\u0100a', '[\u0100:0][a:1]' ] ]);

// what was there before doesn't change
{
  const s = text('abcdef'), kept = [];
  let out = '';
  for (let i = 0; i < s.length; i++) { kept.push(out); out += s[i]; }
  check('kept', kept.join(), ',a,ab,abc,abcd,abcde');
  const list = [];
  let word = '';
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === 'c') word = ''; word += c; list.push(c, word); }
  check('characters as texts', list.join(), 'a,a,b,ab,c,c,d,cd,e,cde,f,cdef');
}

// numbers of characters are taken modulo 65536
same('codes', s => { let out = ''; for (let i = 0; i < s.length; i++) out += String.fromCharCode(s.charCodeAt(i) + 1); return out; }, [ [ 'HAL', 'IBM' ], [ '\u00ff\uffff', '\u0100\0' ] ]);
{
  let out = '';
  for (const n of JSON.parse('[65, 65601, -65471, 66.9, 1e10, 255, 256, 67]')) out += String.fromCharCode(n);
  check('odd numbers', out, 'AAAB\ue400\u00ff\u0100C');
  out = '';
  for (const n of [ NaN, Infinity, -0, 68 + none.length ]) out += String.fromCharCode(n);
  check('no numbers', out, '\0\0\0D');
  out = '';
  for (let n = 0xd83d; n < 0xd83f; n++) out += String.fromCharCode(n) + String.fromCharCode(0xde00 + none.length);
  check('pairs', out, '\ud83d\ude00\ud83e\ude00');
}

// a place in a constant text that is surely there, or perhaps not
{
  const hex = list => { let out = ''; for (let i = 0; i < list.length; i++) out += '0123456789abcdef'[list[i] >> 4 & 15] + '0123456789abcdef'[list[i] & 15]; return out; };
  check('hex', hex([ 0, 255, 16 + none.length, 171 ]), '00ff10ab');
  const digits = list => { let out = ''; for (let i = 0; i < list.length; i++) out += '01234567'[list[i] & 15]; return out; };
  check('some outside', digits([ 0, 7, 8 + none.length ]), '07undefined');
  const chars = (n, from) => { let out = ''; for (let i = 0; i < n; i++) out += '\u0105bc'[(i + from) % 3]; return out; };
  check('constant text of two bytes', chars(4 + none.length, 0), '\u0105bc\u0105');
  check('in front of it', chars(4 + none.length, -1), 'undefined\u0105bc');
}

console.log('ok');
