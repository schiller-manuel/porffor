// keys keep their order when some values are only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
const n = process.argv.length;
exports.a = 1;
exports.b = n;
exports.c = function c() { return n; };
exports.d = 'd';
exports.b2 = n + 1;
exports.e = class E { constructor() { this.v = n; } };
say(Object.keys(exports).join());
exports.f = Object.keys(exports).length;
exports.g = 7;
say(JSON.stringify(exports), Object.keys(exports).join(), new exports.e().v, exports.c());
function F() {}
F.x = 1; F.y = n; F.z = 3;
F.prototype.one = function () { return 1; };
F.prototype.two = n > 100 ? null : function () { return 2; };
F.prototype.three = function () { return this.one() + this.two(); };
const keys = []; for (const k in new F()) keys.push(k);
say(Object.keys(F).join(), keys.join(), new F().three());
const o = { p: 1 };
o.q = 'q' in o ? 'before' : n;
o.r = 2;
const p = {};
p.x = n;
p.y = 1;
p.x = 5;
p.z = 2;
delete p.x;
p.x = n;
p.w = 1;
say(JSON.stringify(o), JSON.stringify(p));
const base = { set hidden(v) { this._h = v; } }, child = Object.create(base);
child.first = n; child.hidden = n; child.last = 1;
say(Object.keys(child).join());
const s = {};
function fill(t) { t.one = n; t.two = 2; t.three = n; return t; }
fill(s).four = 4;
say(Object.entries(s).join(';'), Object.keys(fill({ three: 0 })).join());

const want = [
  'a,b,c,d,b2,e',
  '{"a":1,"b":2,"d":"d","b2":3,"f":6,"g":7} a,b,c,d,b2,e,f,g 2 2',
  'x,y,z one,two,three 3',
  '{"p":1,"q":2,"r":2} {"y":1,"z":2,"x":2,"w":1}',
  'first,_h,last',
  'one,2;two,2;three,2;four,4 three,one,two'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
