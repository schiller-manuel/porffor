// no text has more than 536870888 characters. what would be longer is an error that can be caught, and nothing has changed then
const count = Number(process.argv[30] ?? 3);
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const half = 'x'.repeat(2 ** 28), wide = '\u0436' + count;
const fails = (name, f) => {
  let why = 'nothing';
  try { f(); } catch (e) { why = `${e instanceof RangeError} ${e.name}: ${e.message}`; }
  if (why !== 'true RangeError: Invalid string length') throw new Error(`${name} gives ${why}`);
};
const is = (name, got, want) => { if (got !== want) throw new Error(`${name} is ${got} instead of ${want}`); };

// made at once
{
  const two = (a, b) => a + b, three = (a, b, c) => a + b + c, mark = (a, b, n) => `<${a}> ${n} <${b}>`;
  const many = (a, n) => `${a}${a}${a}${a}${a}${a}${a}${a}${a}${a}${a}${a}${a}${a}${a}${a}${n}${a}`;
  for (let i = 0; i < count; i++) {
    fails('two', () => console.log(two(half, half).length));
    fails('two with a wide one', () => console.log(three(half, half, wide).length));
    fails('three', () => console.log(three(half, ',' + i, half).length));
    fails('template', () => console.log(mark(half, half, i).length));
    fails('more than 2 ** 32', () => console.log(many(half, i).length));
    fails('concat', () => console.log(half.concat(i, half).length));
    fails('unknown', () => console.log((any(half) + any(half)).length));
    is('short', two('a', 'b') + three('c', i, 'd') + mark('e', 'f', i), `abc${i}d<e> ${i} <f>`);
    is('many short', many('a', i), 'a'.repeat(16) + i + 'a');
  }
}
// growing in a variable
{
  const grow = (s, x) => {
    let n = 0;
    try { for (; n < 9; n++) s += x; } catch (e) { return `${n} ${s.length} ${e.message}`; }
    return s.length;
  };
  is('variable', grow(half, half), `0 ${2 ** 28} Invalid string length`);
  is('variable, short', grow('', 'ab'), 18);
  let held = 'a';
  const add = x => { held += x; };
  for (let i = 0; i < count; i++) add('b');
  held = half;
  fails('captured', () => add(half));
  is('captured', held.length, 2 ** 28);
  held = 'c';
  add('d');
  is('captured, short', held, 'cd');
}
// growing in properties
{
  class Box { s = ''; #p = ''; add(x) { this.s += x; } parts(x, y) { this.s += x + ',' + y; } hide(x) { this.#p += x; } get size() { return this.#p.length; } }
  const b = new Box(), o = any({ s: 'a', n: 1 }), d = {}, l = [ 'a', 'b' ];
  for (let i = 0; i < count; i++) { b.add('x'); b.parts('y', i); b.hide('z'); o.s += i; d['k' + i % 2] = (d['k' + i % 2] ?? '') + i; l[i % 2] += i; }
  const before = JSON.stringify([ b, o, d, l ]);
  b.s = half;
  fails('field', () => b.add(half));
  fails('field, parts', () => b.parts(half, 'a'));
  is('field', b.s.length, 2 ** 28);
  b.s = '';
  b.hide(half.slice(count + 20));
  fails('private field', () => b.hide(half));
  is('private field', b.size, 2 ** 28 - 20);
  o.s = half;
  fails('unknown object', () => { o.s += half; });
  is('unknown object', o.s.length, 2 ** 28);
  d.k0 = half;
  fails('dictionary', () => { for (let i = 0; i < 2; i++) d['k' + i % 2] += half; });
  is('dictionary', d.k0.length, 2 ** 28);
  l[1] = half;
  fails('element', () => { l[count % 2] += half; });
  is('element', l[1].length, 2 ** 28);
  b.add('x'); b.parts('y', 1); o.s = 'a'; o.s += 1; d.k0 = 'c'; d['k' + 0] += 'd'; l[1] = 'e'; l[count % 2] += 'f';
  is('before', before, JSON.stringify([ { s: 'xy,0xy,1xy,2' }, { s: 'a012', n: 1 }, { k0: '02', k1: '1' }, [ 'a02', 'b1' ] ]));
  is('after', JSON.stringify([ b, o, d, l ]), JSON.stringify([ { s: 'xy,1' }, { s: 'a1', n: 1 }, { k0: 'cd', k1: '1' }, [ 'a02', 'ef' ] ]));
}
console.log('ok');
