// a constructor that returns another object: what it had set by then on its own one does not matter
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Version {
  constructor(text, options) {
    if (text instanceof Version) {
      if (text.loose === !!options) return text;
      text = text.text;
    }
    this.loose = !!options;
    this.text = text;
    const [ major, minor ] = text.split('.');
    this.major = +major;
    this.minor = +minor;
  }
  compare(other) {
    other = new Version(other, this.loose);
    return this.major - other.major || this.minor - other.minor;
  }
}
const list = [ '1.2', '10.0', '1.10', '2.5' ].map((x, i) => new Version(x, i > 5));
list.sort((a, b) => a.compare(b));
say(list.map(x => x.text).join(), Object.keys(list[0]).join());
say(new Version(list[0], false) === list[0], new Version(list[0], true) === list[0], JSON.stringify(new Version(list[1], true)));

const cache = new Map();
class Point {
  constructor(x) {
    this.x = x;
    const old = cache.get(x);
    if (old) return old;
    cache.set(x, this);
    this.made = cache.size;
  }
}
class Named extends Point {
  constructor(x, name) { super(x); this.name = name; }
}
const points = [ 1, 2, 1, 3, 2 ].map(x => new Point(x)), named = new Named(3, 'three'), own = new Named(9, 'nine');
say(JSON.stringify(points), points[0] === points[2], named === points[3], JSON.stringify([ named, own ]), own instanceof Named, named instanceof Named);

class Maybe { constructor(x) { if (x === 1) return undefined; if (x === 2) return { other: true }; this.x = x; if (x === 3) return 5 > 4 ? this : null; this.y = 1; } }
say(JSON.stringify([ 0, 1, 2, 3, 4 ].map(x => new Maybe(x))));
function Old(x) { this.x = x; if (x > 1) return [ x ]; this.late = x; }
say(JSON.stringify([ 0, 1, 2 ].map(x => new Old(x))));

const want = [
  '1.2,1.10,2.5,10.0 loose,text,major,minor',
  'true false {"loose":true,"text":"1.10","major":1,"minor":10}',
  '[{"x":1,"made":1},{"x":2,"made":2},{"x":1,"made":1},{"x":3,"made":3,"name":"three"},{"x":2,"made":2}] true true [{"x":3,"made":3,"name":"three"},{"x":9,"made":4,"name":"nine"}] true false',
  '[{"x":0,"y":1},{},{"other":true},{"x":3},{"x":4,"y":1}]',
  '[{"x":0,"late":0},{"x":1,"late":1},[2]]'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
