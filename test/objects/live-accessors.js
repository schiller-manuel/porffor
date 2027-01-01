// getters and setters that use variables of the function they are made in
import assert from 'node:assert';

const make = (unit, factor) => {
  let made = 0;
  class Size {
    constructor(v) { this.v = v; made++; }
    get value() { return this.v * factor; }
    set value(x) { this.v = x / factor; }
    get text() { return this.value + unit; }
    get nothing() { return undefined; }
    set only(x) { this.v += x; }
    add(o) { return new Size(this.v + o.v); }
    static get made() { return made; }
    static get unit() { return unit; }
    static set unit(x) { unit = x; }
    static of(v) { return new this(v); }
  }
  class Big extends Size {
    constructor(v) { super(v * 1000); this.big = true; }
    get text() { return 'big ' + super.text; }
    get twice() { return this.value * 2; }
  }
  return { Size, Big };
};
const a = make('cm', 100), b = make('in', 39);
const run = ({ Size, Big }) => {
  const s = new Size(2), t = new Big(3);
  let sum = 0;
  for (let i = 0; i < 10; i++) { s.value += i; sum += s.value + t.twice; t.only = 1; }
  const out = [ s.text, t.text, sum, s.add(t).text, s.nothing, s.only, Size.made, Big.made, Size.unit, Big.unit ];
  Size.unit = 'm';
  out.push(Size.unit, Size.of(4).text, Big.of(5).text, Object.keys(s).join(), JSON.stringify(t));
  assert.throws(() => { s.text = 1; }, TypeError);
  return out;
};
assert.deepEqual(run(a), [ '245.00000000000003cm', 'big 301000cm', 6011165, '301245cm', undefined, undefined, 3, 3, 'cm', 'cm', 'm', '400m', 'big 500000m', 'v', '{"v":3010,"big":true}' ]);
assert.deepEqual(run(b), [ '123in', 'big 117390in', 2344455, '117513in', undefined, undefined, 3, 3, 'in', 'in', 'm', '156m', 'big 195000m', 'v', '{"v":3010,"big":true}' ]);
assert.equal(Object.getOwnPropertyDescriptor(a.Size.prototype, 'value').get.name, 'get value');
assert.ok('text' in new a.Big(1));

// a getter per object
const counter = start => ({ n: start, get next() { return start + this.n++; }, set reset(v) { start = v; this.n = 0; } });
const counters = [ 1, 10, 100 ].map(counter), next = () => counters.map(x => x.next).join();
assert.equal(next(), '2,20,200');
assert.equal(next(), '3,21,201');
counters[1].reset = 7;
assert.equal(next(), '4,7,202');

// a spread defines instead of calling a setter, Object.assign calls it
let set = 0;
for (let i = 0; i < 3; i++) {
  assert.equal({ get a() { return i; }, ...{ a: i + 2 } }.a, i + 2);
  assert.equal({ set a(v) { set += i; }, ...{ a: i + 2 } }.a, i + 2);
  assert.equal({ get b() { return 7; }, b: i }.b, i);
  assert.equal({ b: i, get b() { return 7; } }.b, 7);
  const proto = { get c() { return i; }, set c(v) { set += v; } }, o = { __proto__: proto, ...{ c: 5 } };
  assert.equal(o.c, 5);
  assert.equal(Object.keys(o).join(), 'c');
  assert.equal(set, i * 10);
  const p = Object.assign({ __proto__: proto }, { c: 10 });
  assert.equal(p.c, i);
  assert.equal(Object.keys(p).join(), '');
}
assert.equal(set, 30);
