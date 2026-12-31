// functions called through names nobody knows, with what only looks like a list
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const nm = x => x + ''.slice(process.argv.length);
function f(a, b) { return [ this?.t, a, b, arguments.length ].join(); }
const g = (...a) => a.length + ':' + a.join('+');
for (const k of [ 'apply', 'call' ]) {
  for (const [ name, h ] of [ [ 'f', f ], [ 'g', g ], [ 'max', Math.max ], [ 'bound', f.bind({ t: 5 }, 'first') ] ])
    for (const l of [ { length: 2, 0: 5, 1: 7 }, { length: 0 }, { 0: 1 }, [ 1, 2, 3 ], null, new Uint8Array(2) ]) {
      let r;
      try { r = h[nm(k)]({ t: 1 }, l); } catch (e) { r = e.name; }
      say(k, name, l === null ? 'null' : l.length, r);
    }
}

const want = [
  'apply f 2 1,5,7,2',
  'apply f 0 1,,,0',
  'apply f undefined 1,,,0',
  'apply f 3 1,1,2,3',
  'apply f null 1,,,0',
  'apply f 2 1,0,0,2',
  'apply g 2 2:5+7',
  'apply g 0 0:',
  'apply g undefined 0:',
  'apply g 3 3:1+2+3',
  'apply g null 0:',
  'apply g 2 2:0+0',
  'apply max 2 7',
  'apply max 0 -Infinity',
  'apply max undefined -Infinity',
  'apply max 3 3',
  'apply max null -Infinity',
  'apply max 2 0',
  'apply bound 2 5,first,5,3',
  'apply bound 0 5,first,,1',
  'apply bound undefined 5,first,,1',
  'apply bound 3 5,first,1,4',
  'apply bound null 5,first,,1',
  'apply bound 2 5,first,0,3',
  'call f 2 1,[object Object],,1',
  'call f 0 1,[object Object],,1',
  'call f undefined 1,[object Object],,1',
  'call f 3 1,1,2,3,,1',
  'call f null 1,,,1',
  'call f 2 1,0,0,,1',
  'call g 2 1:[object Object]',
  'call g 0 1:[object Object]',
  'call g undefined 1:[object Object]',
  'call g 3 1:1,2,3',
  'call g null 1:',
  'call g 2 1:0,0',
  'call max 2 NaN',
  'call max 0 NaN',
  'call max undefined NaN',
  'call max 3 NaN',
  'call max null 0',
  'call max 2 NaN',
  'call bound 2 5,first,[object Object],2',
  'call bound 0 5,first,[object Object],2',
  'call bound undefined 5,first,[object Object],2',
  'call bound 3 5,first,1,2,3,2',
  'call bound null 5,first,,2',
  'call bound 2 5,first,0,0,2'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
