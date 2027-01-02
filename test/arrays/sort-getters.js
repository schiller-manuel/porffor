// elements of lists can be getters, and others can come from a prototype
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
const text = process.argv.length > 99 ? '[]' : '[5, 1, 4, 1, 3]';
const show = l => { let s = l.length + ':'; for (let i = 0; i < l.length; i++) s += i in l ? ' ' + String(l[i]) : ' _'; return s; };
const up = (a, b) => a - b;
{
  const l = JSON.parse(text), log = [];
  let kept = 7;
  Object.defineProperty(l, 1, { get() { log.push('get'); return kept; }, set(x) { log.push('set ' + x); kept = x; }, configurable: true, enumerable: true });
  say('both', show(l.sort(up)), log.join());
  log.length = 0;
  say('copy', show(l.toSorted((a, b) => b - a)), log.join());
}
{
  const l = JSON.parse(text);
  Object.defineProperty(l, 1, { get: () => 2, configurable: true, enumerable: true });
  let r;
  try { r = show(l.sort(up)); } catch (e) { r = e.constructor.name; }
  say('only get', r, show(l));
}

const want = [
  'both 5: 1 3 4 5 7 get,set 3,get',
  'copy 5: 7 5 4 3 1 get',
  'only get TypeError 5: 1 2 4 1 3'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
