// keys made while the program runs, of every length and kind: short texts are found by what they are, not by where they lie
const said = [];
const say = (name, x) => said.push(name + ': ' + x);
const later = x => process.argv.length > 99 ? null : x;
// the same text, never made before, in four ways
const ways = { cut: k => ('<' + k + '>').slice(1, -1), put: k => k.slice(0, k.length >> 1) + k.slice(k.length >> 1), read: k => JSON.parse(JSON.stringify([ k ]))[0], coded: k => String.fromCharCode(...[ ...k ].map(x => x.charCodeAt(0))) };
const whole = 'abcdefghijklmnopqrst';
const keys = [];
for (let n = 0; n < 15; n++) keys.push(whole.slice(0, n));
// nearly the same ones: another last character, a zero behind, in front and in the middle
for (const n of [ 1, 2, 3, 4, 5, 8, 11, 12, 13 ]) {
  const k = whole.slice(0, n);
  keys.push(k.slice(0, -1) + 'z', k.slice(0, -1) + '\0', k + '\0', '\0' + k, k.slice(0, n >> 1) + '\0' + k.slice(n >> 1));
}
keys.push('\0', '\0\0', '\0\0\0', '\0\0\0\0', 'é', 'éé', 'ÿÿÿÿ', 'ä\0', '€', 'a€', 'abcdefgh€', '中文');
// like numbers, and not
keys.push('0', '7', '00', '-0', '-1', '1.5', '01', '12', '123', '1234', '12345', '123456789', '2147483646', '2147483647', '2147483648', '4294967294', '4294967295', '4294967296', '99999999999', '123456789012', '1234567890123', '12a', 'a12', '1e3', ' 1', '1 ', '12345678a', '1234567/', '1234567:', 'NaN', 'Infinity', 'true', 'null', 'undefined');
keys.push('length', 'constructor', 'toString', 'valueOf', 'name');
const names = [ ...new Set(keys) ];
say('keys', keys.length + ' ' + names.length);

const shapes = {
  'a few': () => ({ first: 1, second: 2 }),
  'without a prototype': () => Object.create(null),
  'deleted from': () => { const o = { first: 1, second: 2, third: 3 }; delete o[later('first')]; return o; },
  'many': () => { const o = {}; for (let i = 0; i < 90; i++) o[later('key' + i)] = i; delete o[later('key3')]; return o; }
};
for (const shape in shapes) for (const way in ways) {
  const make = ways[way], o = shapes[shape](), started = Object.keys(o).length;
  let absent = 0, sum = 0, twice = 0, there = 0, gone = 0;
  for (const k of names) if (o[make(k)] === undefined && !(make(k) in o) && !Object.hasOwn(o, make(k))) absent++;
  names.forEach((k, i) => { o[make(k)] = i; });
  names.forEach((k, i) => { if (o[make(k)] === i) sum++; if (o[make(k)] === i && o[k] === i) twice++; if (make(k) in o && Object.hasOwn(o, make(k))) there++; });
  const listed = Object.keys(o).length - started;
  names.forEach((k, i) => { o[make(k)] += 1000; if (o[k] !== i + 1000) say('added to ' + JSON.stringify(k), String(o[k])); });
  // every second one goes, its neighbours stay
  names.forEach((k, i) => { if (i % 2) delete o[make(k)]; });
  names.forEach((k, i) => { const v = o[make(k)]; if (i % 2 ? typeof v !== 'number' && !Object.hasOwn(o, make(k)) : v === i + 1000) gone++; });
  names.forEach((k, i) => { if (i % 2) o[make(k)] = -i; });
  let back = 0;
  names.forEach((k, i) => { if (o[make(k)] === (i % 2 ? -i : i + 1000)) back++; });
  say(shape + ', ' + way, [ absent, sum, twice, there, listed, gone, back ].join());
}
{
  // what isn't a text becomes one, or is a symbol
  const symbol = Symbol('s'), things = [ 0, -0, 1, 1.5, -1, 2147483646, 2147483647, 2147483648, 4294967294, 4294967295, 4294967296, 1e21, 1e-7, NaN, Infinity, 5n, 12345678901n, 123456789012345678901234567890n, -3n, true, false, null, undefined, symbol, { toString: () => 'made' }, [ 1, 2 ], [] ];
  for (const shape in shapes) {
    const o = shapes[shape](), out = [];
    things.forEach((k, i) => {
      const before = o[later(k) ?? k] === undefined && !((later(k) ?? k) in o);
      o[later(k) ?? k] = i;
      out.push((before ? '' : 'was there ') + (o[later(k) ?? k] === i && o[typeof k === 'symbol' ? k : String(k)] === i && Object.hasOwn(o, later(k) ?? k)));
    });
    say(shape + ' things', out.join() + ' ' + Object.keys(o).filter(k => !k.startsWith('key')).map(k => k.slice(0, 24)).sort().join('|') + ' ' + Object.getOwnPropertySymbols(o).length);
    const was = things.map(k => delete o[later(k) ?? k]).join();
    say(shape + ' without them', was + ' ' + things.map(k => o[later(k) ?? k]).join() + ' ' + Object.keys(o).length);
  }
}
{
  // a text goes on growing after it was a key
  const o = {}, many = shapes.many();
  let text = later('a'), sum = 0;
  for (let i = 0; i < 30; i++) {
    o[text] = i;
    many[text] = i;
    if (o[text] !== i || many[text] !== i) say('grown', text);
    text += 'b';
    if (text in o || text in many || o[text] !== undefined || many[text] !== undefined) say('grown already', text);
  }
  for (const k in o) sum += o[k] * k.length + many[k];
  say('growing', sum + ' ' + Object.keys(o).length + ' ' + Object.keys(o).every((k, i) => k === 'a' + 'b'.repeat(i)));
}
{
  // a prototype gets the key, loses it, gets a setter or a fixed value for it
  for (const shape in shapes) {
    const base = {}, o = Object.setPrototypeOf(shapes[shape](), base), k = n => ('<' + n).slice(1), out = [];
    out.push(o[k('late')], k('late') in o);
    base.late = 'from it';
    out.push(o[k('late')], k('late') in o, Object.hasOwn(o, k('late')));
    delete base.late;
    out.push(o[k('late')], k('late') in o);
    let set = 0;
    Object.defineProperty(base, 'late', { get: () => set, set(v) { set += v; }, configurable: true });
    o[k('late')] = 5;
    o[k('late')] += 5;
    out.push(o[k('late')], Object.hasOwn(o, k('late')));
    Object.defineProperty(base, 'late', { value: 'fixed', writable: false });
    o[k('late')] = 1;
    out.push(o[k('late')], Object.hasOwn(o, k('late')));
    delete base.late;
    o[k('late')] = 'own';
    out.push(o[k('late')], Object.hasOwn(o, k('late')));
    say(shape + ' inheriting', out.join());
    Object.freeze(o);
    o[k('late')] = 'no';
    o[k('later')] = 'no';
    out.length = 0;
    for (const f of [ () => { 'use strict'; o[k('late')] = 1; }, () => { 'use strict'; o[k('later')] = 1; }, () => { 'use strict'; delete o[k('late')]; } ]) try { f(); out.push('fine'); } catch (e) { out.push(e.name); }
    say(shape + ' frozen', o[k('late')] + ' ' + (k('later') in o) + ' ' + out.join());
  }
}
{
  // __proto__ and length aren't like others
  const k = n => ('<' + n).slice(1), out = [];
  for (const shape in shapes) {
    const o = shapes[shape](), own = Object.getPrototypeOf(o) === null;
    o[k('__proto__')] = JSON.parse('{"deep":"' + shape + '"}');
    out.push(o.deep, Object.hasOwn(o, k('__proto__')) === own, o[k('__proto__')].deep === shape);
  }
  const list = [ 1, 2, 3 ], text = later('text'), f = function (a, b) {};
  out.push(list[k('length')], text[k('length')], f[k('length')], list[k('1')], text[k('1')], k('length') in list, k('1') in list, k('3') in list);
  list[k('length')] = 1;
  list[k('2')] = 'third';
  out.push(list.length, list.join('.'));
  say('special', out.join());
}

const want = [
  'keys: 111 103',
  'a few, cut: 100,103,103,103,103,103,103',
  'a few, put: 100,103,103,103,103,103,103',
  'a few, read: 100,103,103,103,103,103,103',
  'a few, coded: 100,103,103,103,103,103,103',
  'without a prototype, cut: 103,103,103,103,103,103,103',
  'without a prototype, put: 103,103,103,103,103,103,103',
  'without a prototype, read: 103,103,103,103,103,103,103',
  'without a prototype, coded: 103,103,103,103,103,103,103',
  'deleted from, cut: 100,103,103,103,103,103,103',
  'deleted from, put: 100,103,103,103,103,103,103',
  'deleted from, read: 100,103,103,103,103,103,103',
  'deleted from, coded: 100,103,103,103,103,103,103',
  'many, cut: 100,103,103,103,103,103,103',
  'many, put: 100,103,103,103,103,103,103',
  'many, read: 100,103,103,103,103,103,103',
  'many, coded: 100,103,103,103,103,103,103',
  'a few things: true,was there true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true |-1|-3|0|1|1,2|1.5|12345678901|123456789012345678901234|1e+21|1e-7|2147483646|2147483647|2147483648|4294967294|4294967295|4294967296|5|Infinity|NaN|false|first|made|null|second|true|undefined 1',
  'a few without them: true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true ,,,,,,,,,,,,,,,,,,,,,,,,,, 2',
  'without a prototype things: true,was there true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true |-1|-3|0|1|1,2|1.5|12345678901|123456789012345678901234|1e+21|1e-7|2147483646|2147483647|2147483648|4294967294|4294967295|4294967296|5|Infinity|NaN|false|made|null|true|undefined 1',
  'without a prototype without them: true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true ,,,,,,,,,,,,,,,,,,,,,,,,,, 0',
  'deleted from things: true,was there true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true |-1|-3|0|1|1,2|1.5|12345678901|123456789012345678901234|1e+21|1e-7|2147483646|2147483647|2147483648|4294967294|4294967295|4294967296|5|Infinity|NaN|false|made|null|second|third|true|undefined 1',
  'deleted from without them: true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true ,,,,,,,,,,,,,,,,,,,,,,,,,, 2',
  'many things: true,was there true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true |-1|-3|0|1|1,2|1.5|12345678901|123456789012345678901234|1e+21|1e-7|2147483646|2147483647|2147483648|4294967294|4294967295|4294967296|5|Infinity|NaN|false|made|null|true|undefined 1',
  'many without them: true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true ,,,,,,,,,,,,,,,,,,,,,,,,,, 89',
  'growing: 9425 30 true',
  'a few inheriting: ,false,from it,true,false,,false,15,false,fixed,false,own,true',
  'a few frozen: own false TypeError,TypeError,TypeError',
  'without a prototype inheriting: ,false,from it,true,false,,false,15,false,fixed,false,own,true',
  'without a prototype frozen: own false TypeError,TypeError,TypeError',
  'deleted from inheriting: ,false,from it,true,false,,false,15,false,fixed,false,own,true',
  'deleted from frozen: own false TypeError,TypeError,TypeError',
  'many inheriting: ,false,from it,true,false,,false,15,false,fixed,false,own,true',
  'many frozen: own false TypeError,TypeError,TypeError',
  'special: a few,true,true,,true,true,deleted from,true,true,many,true,true,3,4,2,2,e,true,true,false,3,1..third'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
