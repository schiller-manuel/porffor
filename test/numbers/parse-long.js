// texts with more digits than a number holds, for a power of two as the radix they're rounded once, as a whole
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + got + ', want ' + want); };
const later = process.argv[9] ?? '';

// the same number in another radix, size bits at a time
const inRadix = (hex, size) => {
  let bits = '', text = '';
  for (const c of hex) bits += parseInt(c, 16).toString(2).padStart(4, '0');
  while (bits.length % size) bits = '0' + bits;
  for (let i = 0; i < bits.length; i += size) text += parseInt(bits.slice(i, i + size), 2).toString(1 << size);
  return text;
};
const zeros = n => '0'.repeat(n);
for (const [ hex, want ] of [ [ '20000000000000', 9007199254740992 ], [ '20000000000001', 9007199254740992 ], [ '20000000000002', 9007199254740994 ], [ '20000000000003', 9007199254740996 ],
  [ '200000000000010', 144115188075855870 ], [ '200000000000011', 144115188075855900 ], [ '200000000000030', 144115188075855940 ], [ '3ffffffffffffff', 288230376151711740 ], [ '400000000000001', 288230376151711740 ],
  [ '3ffffffffffffffe', 4611686018427388000 ], [ '7fffffffffffffff', 9223372036854776000 ], [ 'fffffffffffffbff', 18446744073709550000 ], [ 'fffffffffffffc00', 18446744073709552000 ], [ '10000000000000000', 18446744073709552000 ],
  [ '20000000000001' + zeros(20), 1.0889035741470031e+40 ], [ '20000000000001' + zeros(20) + '1', 1.7422457186352053e+41 ], [ '3fffffffffffff' + zeros(43) + '1', 1.725436586697641e+69 ],
  [ '123456789abcdef0123456789abcdef', 1.512366075204171e+36 ], [ zeros(30) + '1fffffffffffff8', 144115188075855870 ], [ '8' + zeros(240), 7.79625120912e+289 ], [ '1' + zeros(255), 1.1235582092889474e+307 ], [ 'f'.repeat(256), Infinity ], [ zeros(300), 0 ] ]) {
  const text = hex + later;
  same('parseInt 16 ' + hex, parseInt(text, 16), want);
  same('parseInt 0x ' + hex, parseInt('-0x' + text), -want);
  same('Number 0x ' + hex, Number('0x' + text), want);
  same('upper case ' + hex, parseInt(text.toUpperCase(), 16), want);
  same('something behind ' + hex, parseInt(text + 'g', 16), want);
  same('Number 0b ' + hex, Number('0b' + inRadix(text, 1)), want);
  same('Number 0o ' + hex, +('0o' + inRadix(text, 3)), want);
  for (const size of [ 1, 2, 3, 5 ]) same('parseInt ' + (1 << size) + ' ' + hex, parseInt(inRadix(text, size), 1 << size), want);
}

// other radixes are rounded after every few digits
for (const [ text, radix, want ] of [ [ '123456789a123456789a', 11, 74002499416644170000 ], [ 'zzzzzzzzzz', 36, 3656158440062975 ], [ 'zzzzzzzzzzz', 36, 131621703842267140 ], [ '0000k3j4h5g6f7x', 36, 73481800550966930 ],
  [ '4fzyo82mvyr', 36, 16249489069550932 ], [ '000010h2d213gic11jj00bj', 20, 2.7337212392376463e+23 ], [ '18289e32b3c3604a7h2i6465', 20, 1.1794891817346798e+30 ], [ '2'.repeat(40), 3, 12157665459056929000 ],
  [ '1' + zeros(700), 3, Infinity ], [ zeros(700), 3, 0 ], [ zeros(40) + '12', 3, 5 ] ]) same('parseInt ' + radix + ' ' + text, parseInt(text + later, radix), want);
console.log('ok');
