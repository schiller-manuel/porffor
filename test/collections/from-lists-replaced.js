// what is asked for while maps and sets are made: add and set once per collection, what holes and elements inherit, each in its place
const said = [];
const say = x => { said.push(x); };
const { add } = Set.prototype, { set } = Map.prototype;
const list = [ 'a', , 'b' ], pairs = [ [ 1, 2 ], [ 3 ], [ 5, 6 ] ];
const make = JSON.parse('[1]').map(() => ({ set: x => new Set(x), map: x => new Map(x) }))[0];
const ways = [ { set: x => new Set(x), map: x => new Map(x) }, make ];
const all = x => [ ...x ].map(String).join(' ');

let early = 0;
Object.defineProperty(Set.prototype, 'add', { configurable: true, get() { say('add of ' + this.size); add.call(this, 'early' + ++early); return add; } });
Object.defineProperty(Map.prototype, 'set', { configurable: true, get() { say('set of ' + this.size); set.call(this, 5, 'early'); set.call(this, 'early' + ++early, 0); return set; } });
for (const { set, map } of ways) {
  early = 0;
  say(all(set()) + all(set(null)) + all(map()));
  say(all(set(list)));
  say(all(set(set([ 'early3', 'b' ]))));
  say(all(map(pairs)));
  say(all(map(map([ [ 7, 8 ] ]))));
}
{
  const first = new Set(list), second = new Map(pairs);
  say(all(new Set(first)));
  say(all(new Map(second)));
}
let other = 0;
Object.defineProperty(Set.prototype, 'add', { configurable: true, get() { return other++ % 2 ? add : function (x) { return add.call(this, x + '!'); }; } });
for (const { set } of ways) say(all(set([ 1, 2 ])) + ' ' + all(set([ 1, 2 ])) + ' ' + all(set(set([ 1, 2 ]))));
for (const wrong of [ undefined, 1, {} ]) for (const { set, map } of ways) {
  Object.defineProperty(Set.prototype, 'add', { configurable: true, value: wrong });
  Object.defineProperty(Map.prototype, 'set', { configurable: true, value: wrong });
  for (const f of [ () => set([]), () => set(null), () => map([ [ 1, 2 ] ]), () => map(), () => set('') ]) try { say('made ' + f().size); } catch (e) { say(e.name); }
}
Object.defineProperty(Set.prototype, 'add', { configurable: true, writable: true, value: add });
Object.defineProperty(Map.prototype, 'set', { configurable: true, writable: true, value: set });

Object.defineProperty(Array.prototype, 1, { configurable: true, get() { say('1 of ' + this.length); if (this.length === 3) this.push('pushed'); return 'below'; }, set() {} });
for (const { set, map } of ways) {
  say(all(set([ 'a', , 'b' ])));
  say(all(set(set([ 'a', , 'b', 'c' ]))));
  say(all(map([ [ 1, 2 ], [ 3 ], [ 5, 6 ] ])));
}
delete Array.prototype[1];
say(all(make.set([ 'a', , 'b' ])));

const once = 'add of 0|early1 a undefined b|add of 0|add of 0|early3 early2 b|set of 0|5,6 early4,0 1,2 3,|set of 0|set of 0|5,early early6,0 early5,0 7,8';
const holes = '1 of 3|a below b pushed|1 of 4|a below b c|1 of 1|1,2 3,below 5,6';
const wrong = 'TypeError|made 0|TypeError|made 0|TypeError';
const turns = '1! 2! 1 2 1! 2!';
const direct = 'add of 0|set of 0|add of 0|early9 early7 a undefined b|set of 0|5,6 early10,0 early8,0 1,2 3,';
const want = [ '', once, '', once, direct, turns, turns, ...Array(6).fill(wrong), holes, holes, 'a undefined b' ].join('|');
if (said.join('|') !== want) throw new Error('\ngot  ' + said.join('|') + '\nwant ' + want);
console.log('ok');
