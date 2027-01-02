// what a prototype has shows again when the object's own is deleted, and before it has one
const table = [ 1, 2 ], other = { k: 1 }, runtime = process.argv.length, said = [];
function F(x) { this.x = x; }
F.prototype.d = 't0';
F.prototype.e = 5;
F.prototype.g = null;
F.prototype.h = -0;
F.prototype.i = table;
F.prototype.j = other;
F.prototype.k = 'é✓';
F.prototype.l = true;
F.prototype.n = 1.5;
F.prototype.m = function () { return 'above ' + (this.x - runtime); };
class G { constructor(x) { this.x = x; if (x % 3) this.m = () => 'own'; } m() { return 'method'; } }
class H extends G { constructor(x) { super(x); if (x % 2) this.m = null; } }
const show = o => { said.push([ o.d, o.e, o.g, Object.is(o.h, -0), o.i === table, o.j === other, o.k, o.l, o.n, o.m(), Object.keys(o) ].join()); };
for (let i = 0; i < 4; i++) {
  const o = new F(i + runtime);
  if (i % 2) { o.d = null; o.e = i / 4; o.m = () => 'own ' + i; o.g = 'g'; o.h = 0; o.i = [ i ]; o.j = { k: i }; o.k = 'k' + i; o.l = false; o.n = i; }
  show(o);
  delete o.d; delete o.e; delete o.m; delete o.g; delete o.h; delete o.i; delete o.j; delete o.k; delete o.l; delete o.n;
  show(o);
  const g = new G(i), h = new H(i);
  said.push([ g.m(), h.m ? h.m() : h.m ].join());
  delete g.m; delete h.m;
  said.push([ g.m(), h.m() ].join());
}

const want = [
  't0,5,,true,true,true,é✓,true,1.5,above 0,x',
  't0,5,,true,true,true,é✓,true,1.5,above 0,x',
  'method,method',
  'method,method',
  ',0.25,g,false,false,false,k1,false,1,own 1,x,d,e,m,g,h,i,j,k,l,n',
  't0,5,,true,true,true,é✓,true,1.5,above 1,x',
  'own,',
  'method,method',
  't0,5,,true,true,true,é✓,true,1.5,above 2,x',
  't0,5,,true,true,true,é✓,true,1.5,above 2,x',
  'own,own',
  'method,method',
  ',0.75,g,false,false,false,k3,false,3,own 3,x,d,e,m,g,h,i,j,k,l,n',
  't0,5,,true,true,true,é✓,true,1.5,above 3,x',
  'method,',
  'method,method'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
