// objects made, read, written and extended in different modules
import { Point, plain, origin, readX, writeX, extend, Pair, Named, pair, isPair, setLate } from './modules/points.js';
import * as points from './modules/points.js';

const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const localX = o => o.x;

for (let i = 1; i < 50; i++) {
  const p = new Point(3 * i, 4 * i), q = plain(i, 'y'), own = { x: i, y: i, get length() { return this.x; } };
  for (const read of [ readX, localX, points.readX ]) check('read', `${read(p)} ${read(q)} ${read(own)} ${read(origin)}`, `${3 * i} ${i} ${i} 0`);
  check('getter', p.length, 5 * i);
  p.length = 5;
  check('setter', `${Math.round(p.x)} ${Math.round(p.y)}`, '3 4');
  writeX(q, { i }); check('written', localX(q).i, i);
  try { writeX(origin, 1); check('frozen', 'no error', ''); } catch (e) { check('frozen', e instanceof TypeError, true); }

  extend(p, i); extend(q, [ i ]); extend(own, 'text');
  check('extended', `${p.x} ${p.z} ${p.w} ${q.x} ${q.w} ${own.x} ${own.z} ${own.length}`, `${i} ${i} ${i} ${i} ${i} text text text`);
  check('keys', `${Object.keys(p)} ${Object.keys(q)} ${Object.keys(own)}`, 'x,y,z,w x,y,z,w x,y,length,z,w');
  const copy = { ...own, y: q };
  check('copied', `${copy.length} ${copy.y === q} ${origin.name}`, 'text true origin');
}

// a function as the constructor
const construct = (F, ...args) => new F(...args);
const sameSite = (o, v) => { o.late = v; return o; };
Named.prototype = Object.create(Pair.prototype);
for (let i = 0; i < 20; i++) {
  const made = [ new Pair(i, 'b'), pair(i, 'b'), new points.Pair(i, 'b'), construct(Pair, i, 'b'), new Named(i), construct(Named, i) ];
  made.forEach((o, k) => {
    check('made', JSON.stringify(o), k < 4 ? `{"a":${i},"b":"b"}` : `{"name":${i},"a":${i},"b":1}`);
    check('instance', `${isPair(o)} ${o instanceof Pair} ${o instanceof points.Named} ${o instanceof Point}`, `true true ${k > 3} false`);
    // a key two modules add to objects of several shapes
    const set = (i + k) & 1 ? setLate : sameSite;
    check('late', Object.keys(set(o, k)).join() + o.late, (k < 4 ? 'a,b' : 'name,a,b') + ',late' + k);
  });
  for (const o of [ {}, origin, new Point(1, 2), plain(1, 2), Object.create(null), null, 1, 'text' ]) check('no instance', isPair(o) || o instanceof Pair, false);
}
Object.defineProperty(Pair.prototype, 'late', { set(v) { this.kept = v; } });
for (const o of [ new Pair(1, 2), pair(1, 2), new Named(1) ]) for (const set of [ setLate, sameSite ]) check('setter', `${Object.keys(set(o, 5)).pop()} ${o.late}`, 'kept undefined');
