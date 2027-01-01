// that the text can be anything, a proxy too, is only found after the loop over its matches was looked at
const later = process.argv[9] ?? '';
const held = JSON.parse('{}');
const any = x => { held.x = x; return held.x; };
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };

const HEAD = /(\w)(\d)/g;
const read = (text, into) => {
  for (const m of text.matchAll(HEAD)) {
    if (m[1] === 'q') continue;
    into.push(m[1] + (m.index + m[0].length));
  }
  return into;
};
const PAIR = /(\w)=(\w)/g;
const taken = text => { let out = ''; for (const [ , a, b ] of text.matchAll(PAIR)) out += a + b + ';'; return out; };
const WORD = /\w+/g;
const spread = text => [ ...text.matchAll(WORD) ].length;
const from = text => Array.from(text.matchAll(WORD), m => m[0]).join('+');

const first = t => `${read(t, [])} ${taken(t)} ${spread(t)} ${from(t)}`;
check('texts', first('z9 a=b' + later), 'z2 ab; 3 z9+a+b');

const proxied = f => new Proxy({}, { get: (t, k) => k === 'matchAll' ? f : undefined });
const own = re => [ Object.assign([ 'own', re.source.length, re.flags ], { index: 7 }) ];
const calls = [
  () => read(any('a1 q2 c3' + later), []).join(), 'a2,c8',
  () => read(any(proxied(own)), []).join(), '18',
  () => taken(any('a=b, c=d' + later)), 'ab;cd;',
  () => taken(any(proxied(own))), '9g;',
  () => spread(any('one two' + later)), 2,
  () => spread(any(proxied(own))), 1,
  () => from(any('one two' + later)), 'one+two',
  () => from(any(proxied(own))), 'own'
];
for (let i = 0; i < calls.length; i += 2) check('call ' + i, calls[i](), calls[i + 1]);
console.log('ok');
