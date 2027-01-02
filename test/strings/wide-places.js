// All places of one or two units in texts of two bytes per unit.
const cut = String(Date.now()).slice(99); // empty, but not known while compiling
const fail = [];
const same = (what, got, want) => { if (got !== want && fail.length < 20) fail.push(`${what}: ${got}, not ${want}`); };

const places = (s, by) => {
  const at = [];
  for (let i = 0; i + by.length <= s.length;) {
    let k = 0;
    while (k < by.length && s.charCodeAt(i + k) === by.charCodeAt(k)) k++;
    if (k === by.length) { at.push(i); i += k; } else i++;
  }
  return at;
};
const check = (s, by) => {
  const at = places(s, by), what = `${s.length} units by ${by}`;
  let from = 0, text = '';
  const parts = s.split(by), want = [];
  for (const i of at) { want.push(s.slice(from, i)); text += s.slice(from, i) + '<>'; from = i + by.length; }
  want.push(s.slice(from)); text += s.slice(from);
  same(`${what}: how many`, parts.length, want.length);
  want.forEach((x, k) => same(`${what}: part ${k}`, parts[k], x));
  same(`${what}: replaced`, s.replaceAll(by, '<>'), text);
  same(`${what}: gone`, s.replaceAll(by, ''), want.join(''));
  let seen = '';
  s.replaceAll(by, (x, i) => { seen += i + ' '; return x; });
  same(`${what}: seen`, seen, at.map(i => i + ' ').join(''));
};

let seed = 11;
const next = n => (seed = (seed * 48271) % 2147483647) % n;
// the same low byte: ',' 0x2c and 'Ĭ' 0x12c, the same high one: '☃' 0x2603 and '★' 0x2605
const units = [ 'a', ',', ' ', '☃', '★', 'Ĭ', '\ud83d', '\ude00', ',', '\uffff', '\0' ];
const bys = [ ',', '☃', 'Ĭ', '\ud83d', '\uffff', '\0', ', ', ',☃', 'Ĭ,', '☃★', '😀', '☃☃', ',,' ];
for (const length of [ 1, 2, 7, 8, 9, 15, 16, 17, 33, 63, 64, 65, 66, 127, 128, 129, 200 ]) {
  for (const by of bys) {
    let s = '☃' + cut;
    while (s.length < length) s += units[next(units.length)];
    check(s, by + cut);
    check(s + by, by + cut);
    // one that goes over each border
    for (const i of [ 62, 63, 64, 126, 127 ]) if (i < length) check('★'.repeat(i) + by + '★'.repeat(length - i) + cut, by + cut);
  }
}
// bytes in a text of two bytes per unit, and the other way round
check('a,b,☃'.slice(0, -1) + cut, ',' + cut);
check('a,b, c' + cut, '☃' + cut);
check('a,b, c' + cut, ',☃' + cut);
check('a,b, c' + cut, 'Ĭ' + cut);

if (fail.length) throw new Error(fail.join('\n'));
console.log('ok');
