// console.log shows the named groups of a match, and the text it looked at.
// the program runs itself to read what it printed. line breaks are not compared
const { execFileSync } = require('node:child_process');
const zero = process.argv.length > 90 ? 1 : 0, text = s => (s + '0'.repeat(zero)).slice(zero);

function print() {
  console.log(/(?<y>b)(x)?/.exec(text('abab'))); console.log('|');
  console.log({ found: text('ab').match(/(?<z>a)b/) }); console.log('|');
  const kept = [];
  for (const re of [ /(?<y>b)|(?<x>c)/, /(a)/ ]) kept.push(re.exec(text('ac')));
  console.log(kept, kept[0].index); console.log('|');
  // names that come later
  let re = /(b)/;
  for (let k = 0; k < 2; k++) { console.log(re.exec(text('ab'))); console.log('|'); re = /(?<n>a)/; }
  console.log(/(b)/.exec(text('abab'))); console.log('|');
  const part = text('aab').slice(1), rest = text('\u20ac\u20acb').slice(1);
  console.log(part.length, /(b)/.exec(part)); console.log('|');
  console.log(rest.length, rest.match(/(b)|(c)/)); console.log('|');
}

if (process.argv.includes('print')) print();
else {
  const said = execFileSync(process.execPath, [ process.argv[1], 'print' ], { encoding: 'utf8' }).split('|\n').map(x => x.replace(/\s+/g, ' ').trim());
  said.pop();
  const want = [
    "[ 'b', 'b', undefined, index: 1, input: 'abab', groups: [Object: null prototype] { y: 'b' } ]",
    "{ found: [ 'ab', 'a', index: 0, input: 'ab', groups: [Object: null prototype] { z: 'a' } ] }",
    "[ [ 'c', undefined, 'c', index: 1, input: 'ac', groups: [Object: null prototype] { y: undefined, x: 'c' } ], [ 'a', 'a', index: 0, input: 'ac', groups: undefined ] ] 1",
    "[ 'b', 'b', index: 1, input: 'ab', groups: undefined ]",
    "[ 'a', 'a', index: 0, input: 'ab', groups: [Object: null prototype] { n: 'a' } ]",
    "[ 'b', 'b', index: 1, input: 'abab', groups: undefined ]",
    "2 [ 'b', 'b', index: 1, input: 'ab', groups: undefined ]",
    "2 [ 'b', 'b', undefined, index: 1, input: '\u20acb', groups: undefined ]"
  ];
  want.forEach((x, n) => { if (said[n] !== x) throw new Error(`${n}: got ${said[n]}, wanted ${x}`); });
  if (said.length !== want.length) throw new Error(said.length);
  console.log('ok');
}
