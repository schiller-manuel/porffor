// loops that run more than 65535 times, interpreted (made at run time) and compiled (literals)
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + got + ', want ' + want);
};

const input = 'ab'.repeat(70000);
const n = input.length;
const found = re => {
  const match = re.exec(input);
  return match === null ? -1 : match[0].length;
};

const cases = [
  ['^(?:ab)+$', /^(?:ab)+$/, n],
  ['^(?:ab){3,}$', /^(?:ab){3,}$/, n],
  ['^(?:a|b)+?$', /^(?:a|b)+?$/, n],
  ['^(a|b)*$', /^(a|b)*$/, n],
  ['[ab]{70000}', /[ab]{70000}/, 70000],
  ['(?:ab){66000}', /(?:ab){66000}/, 132000],
  ['(?:ab){2,66000}', /(?:ab){2,66000}/, 132000],
  ['^(?:ab){2,70000}?$', /^(?:ab){2,70000}?$/, n],
  ['^(?:ab){70001}', /^(?:ab){70001}/, -1],
  ['(?:ab){65535}', /(?:ab){65535}/, 131070],
  ['(?:ab){65536}', /(?:ab){65536}/, 131072],
  ['(?:ab){1,65535}', /(?:ab){1,65535}/, 131070],
  ['(?:a|b){0,65534}', /(?:a|b){0,65534}/, 65534],
  ['(?:){70000}ab', /(?:){70000}ab/, 2]
];

for (const [source, literal, want] of cases) {
  check(found(new RegExp(source)), want, source);
  check(found(literal), want, 'literal ' + source);
}
