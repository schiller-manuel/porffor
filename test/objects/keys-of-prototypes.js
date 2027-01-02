// getters of a class are no more enumerable than its methods, asked of the prototype and the class themselves
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
class A { constructor(n) { this.a = n; } m() {} get g() { return this.m ? 1 : 2; } static get s() { return 5; } static t = 1; }
class B { get g() { return 1; } set g(v) {} }
class C { set only(v) {} }
class D { constructor(n) { this.a = n; } get g() { return this.m ? 1 : 2; } }
const proto = n => B.prototype, again = n => D.prototype, late = process.argv.length > 99 ? null : A.prototype;

check('keys', Object.keys(A.prototype).join(), '');
check('values', Object.values(A.prototype).length, 0);
check('entries', Object.entries(A.prototype).length, 0);
check('JSON', JSON.stringify(A.prototype), '{}');
check('JSON through a call', JSON.stringify(proto(1)), '{}');
check('keys through a call', Object.keys(again(1)).join(), '');
check('spread through a call', JSON.stringify({ ...again(2) }), '{}');
check('spread', JSON.stringify({ ...A.prototype }), '{}');
check('assign', JSON.stringify(Object.assign({}, C.prototype)), '{}');
check('keys of the class', Object.keys(A).join(), 't');
check('spread of the class', JSON.stringify({ ...A }), '{"t":1}');
{ const { a, ...rest } = B.prototype; check('rest', Object.keys(rest).join(), ''); }
let seen = '';
for (const k in A.prototype) seen += k;
for (const k in new A(1)) seen += k;
check('for in', seen, 'a');
check('getter', A.prototype.g + A.s, 6);
check('of a literal', JSON.stringify({ get g() { return 1; } }), '{"g":1}');
