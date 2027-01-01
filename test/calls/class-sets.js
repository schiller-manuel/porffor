// what an object is, asked for sets of classes: next to each other, in two places, scattered, among more than 64
const n = process.argv.length > 5 ? 2 : 1;
const same = (got, want, what) => { if (String(got) !== String(want)) throw new Error(`${what}: ${got} instead of ${want}`); };

class Shape { constructor(v) { this.v = v; } area() { return 0; } }
class Round extends Shape { constructor(v) { super(v); this.r = v; } area() { return 3 * this.r; } }
class Circle extends Round { constructor(v) { super(v); this.c = v + 1; } }
class Ring extends Round { constructor(v) { super(v); this.i = v + 2; } area() { return super.area() - this.i; } }
class Flat extends Shape { constructor(v) { super(v); this.w = v; } }
class Square extends Flat { constructor(v) { super(v); this.h = v; } area() { return this.w * this.h; } }
const isShape = x => x instanceof Shape, isRound = x => x instanceof Round, isRing = x => x instanceof Ring, isFlat = x => x instanceof Flat, isSquare = x => x instanceof Square;
function shapes(x) { return [ isShape(x), isRound(x), isRing(x), isFlat(x), isSquare(x), x.v ].map(Number).join(''); }
same([ new Shape(n), new Round(n), new Circle(n), new Ring(n), new Flat(n), new Square(n) ].map(shapes), '100001,110001,110001,111001,100101,100111', 'instanceof');

// the same field is one of two constants, in no order
class P0 { constructor() { this.kind = 1; this.p0 = n; } }
class P1 { constructor() { this.kind = 2; this.p1 = n; } }
class P2 { constructor() { this.kind = 2; this.p2 = n; } }
class P3 { constructor() { this.kind = 1; this.p3 = n; } }
class P4 { constructor() { this.kind = 2; this.p4 = n; } }
class P5 { constructor() { this.kind = 1; this.p5 = n; } }
class P6 { constructor() { this.kind = 1; this.p6 = n; } }
class P7 { constructor() { this.kind = 2; this.p7 = n; } }
class P8 { constructor() { this.kind = 1; this.p8 = n; } }
class P9 { constructor() { this.kind = 2; this.p9 = n; } }
function kind(x) { return x.kind; }
same([ new P0, new P1, new P2, new P3, new P4, new P5, new P6, new P7, new P8, new P9 ].map(x => kind(x)).join(''), '1221211212', 'few');

class M0 { constructor() { this.kind = 'b'; this.m0 = n; } } class M1 { constructor() { this.kind = 'b'; this.m1 = n; } } class M2 { constructor() { this.kind = 'a'; this.m2 = n; } } class M3 { constructor() { this.kind = 'b'; this.m3 = n; } }
class M4 { constructor() { this.kind = 'a'; this.m4 = n; } } class M5 { constructor() { this.kind = 'a'; this.m5 = n; } } class M6 { constructor() { this.kind = 'a'; this.m6 = n; } } class M7 { constructor() { this.kind = 'a'; this.m7 = n; } }
class M8 { constructor() { this.kind = 'b'; this.m8 = n; } } class M9 { constructor() { this.kind = 'b'; this.m9 = n; } } class M10 { constructor() { this.kind = 'a'; this.m10 = n; } } class M11 { constructor() { this.kind = 'b'; this.m11 = n; } }
class M12 { constructor() { this.kind = 'a'; this.m12 = n; } } class M13 { constructor() { this.kind = 'a'; this.m13 = n; } } class M14 { constructor() { this.kind = 'a'; this.m14 = n; } } class M15 { constructor() { this.kind = 'a'; this.m15 = n; } }
class M16 { constructor() { this.kind = 'b'; this.m16 = n; } } class M17 { constructor() { this.kind = 'b'; this.m17 = n; } } class M18 { constructor() { this.kind = 'a'; this.m18 = n; } } class M19 { constructor() { this.kind = 'b'; this.m19 = n; } }
class M20 { constructor() { this.kind = 'a'; this.m20 = n; } } class M21 { constructor() { this.kind = 'a'; this.m21 = n; } } class M22 { constructor() { this.kind = 'a'; this.m22 = n; } } class M23 { constructor() { this.kind = 'b'; this.m23 = n; } }
class M24 { constructor() { this.kind = 'a'; this.m24 = n; } } class M25 { constructor() { this.kind = 'a'; this.m25 = n; } } class M26 { constructor() { this.kind = 'a'; this.m26 = n; } } class M27 { constructor() { this.kind = 'a'; this.m27 = n; } }
class M28 { constructor() { this.kind = 'a'; this.m28 = n; } } class M29 { constructor() { this.kind = 'a'; this.m29 = n; } } class M30 { constructor() { this.kind = 'a'; this.m30 = n; } } class M31 { constructor() { this.kind = 'a'; this.m31 = n; } }
class M32 { constructor() { this.kind = 'b'; this.m32 = n; } } class M33 { constructor() { this.kind = 'b'; this.m33 = n; } } class M34 { constructor() { this.kind = 'a'; this.m34 = n; } } class M35 { constructor() { this.kind = 'a'; this.m35 = n; } }
class M36 { constructor() { this.kind = 'a'; this.m36 = n; } } class M37 { constructor() { this.kind = 'a'; this.m37 = n; } } class M38 { constructor() { this.kind = 'b'; this.m38 = n; } } class M39 { constructor() { this.kind = 'b'; this.m39 = n; } }
class M40 { constructor() { this.kind = 'a'; this.m40 = n; } } class M41 { constructor() { this.kind = 'b'; this.m41 = n; } } class M42 { constructor() { this.kind = 'b'; this.m42 = n; } } class M43 { constructor() { this.kind = 'a'; this.m43 = n; } }
class M44 { constructor() { this.kind = 'a'; this.m44 = n; } } class M45 { constructor() { this.kind = 'b'; this.m45 = n; } } class M46 { constructor() { this.kind = 'a'; this.m46 = n; } } class M47 { constructor() { this.kind = 'b'; this.m47 = n; } }
class M48 { constructor() { this.kind = 'b'; this.m48 = n; } } class M49 { constructor() { this.kind = 'a'; this.m49 = n; } } class M50 { constructor() { this.kind = 'b'; this.m50 = n; } } class M51 { constructor() { this.kind = 'a'; this.m51 = n; } }
class M52 { constructor() { this.kind = 'b'; this.m52 = n; } } class M53 { constructor() { this.kind = 'b'; this.m53 = n; } } class M54 { constructor() { this.kind = 'b'; this.m54 = n; } } class M55 { constructor() { this.kind = 'b'; this.m55 = n; } }
class M56 { constructor() { this.kind = 'b'; this.m56 = n; } } class M57 { constructor() { this.kind = 'a'; this.m57 = n; } } class M58 { constructor() { this.kind = 'b'; this.m58 = n; } } class M59 { constructor() { this.kind = 'b'; this.m59 = n; } }
class M60 { constructor() { this.kind = 'a'; this.m60 = n; } } class M61 { constructor() { this.kind = 'a'; this.m61 = n; } } class M62 { constructor() { this.kind = 'b'; this.m62 = n; } } class M63 { constructor() { this.kind = 'a'; this.m63 = n; } }
class M64 { constructor() { this.kind = 'b'; this.m64 = n; } } class M65 { constructor() { this.kind = 'b'; this.m65 = n; } } class M66 { constructor() { this.kind = 'a'; this.m66 = n; } } class M67 { constructor() { this.kind = 'b'; this.m67 = n; } }
class M68 { constructor() { this.kind = 'b'; this.m68 = n; } } class M69 { constructor() { this.kind = 'b'; this.m69 = n; } } class M70 { constructor() { this.kind = 'a'; this.m70 = n; } } class M71 { constructor() { this.kind = 'b'; this.m71 = n; } }
function among(x) { return x.kind; }
same([
  new M0, new M1, new M2, new M3, new M4, new M5, new M6, new M7, new M8,
  new M9, new M10, new M11, new M12, new M13, new M14, new M15, new M16, new M17,
  new M18, new M19, new M20, new M21, new M22, new M23, new M24, new M25, new M26,
  new M27, new M28, new M29, new M30, new M31, new M32, new M33, new M34, new M35,
  new M36, new M37, new M38, new M39, new M40, new M41, new M42, new M43, new M44,
  new M45, new M46, new M47, new M48, new M49, new M50, new M51, new M52, new M53,
  new M54, new M55, new M56, new M57, new M58, new M59, new M60, new M61, new M62,
  new M63, new M64, new M65, new M66, new M67, new M68, new M69, new M70, new M71
].map(x => among(x)).join(''), 'bbabaaaabbabaaaabbabaaabaaaaaaaabbaaaabbabbaababbababbbbbabbaababbabbbab', 'many');

// functions, arrays, regexps, objects and everything else
const own = { f: () => 1, g: function () { return 2; }, h: async () => 3, *i() { yield 4; }, o: { q: 1 }, a: [ 1, 2 ], r: /x/g };
function type(x) { return typeof x === 'function' ? 'f' : typeof x === 'object' ? 'o' : 'p'; }
function calls(x) { return typeof x === 'function' ? 1 : 0; }
function none(x) { return typeof x !== 'function' && typeof x !== 'object' ? 1 : 0; }
same([ type(own.f), type(own.o), type(own.g), type(own.a), type(own.h), type(own.r), type(own.i), type(Shape), type(null), type(n), type('t'), type(undefined), type(n > 1) ].join(''), 'fofofoffopppp', 'type');
same([ calls(own.f), calls(own.o), calls(own.g), calls(own.a), calls(Ring), calls(null), calls(1n), calls(Symbol.iterator), calls(own.r) ].join(''), '101010000', 'calls');
same([ none(own.f), none(own.o), none(null), none(n), none('t'), none(undefined), none(own.a), none(true) ].join(''), '00011101', 'none');
const any = [ Function.prototype, own.g.bind(null), new Proxy(() => 1, {}), new Proxy({}, {}), Math.max, class {}, null, new Map, Object(1), Object('s'), 's', 1, 1n, Symbol(), undefined, [ 1 ], /r/, new Date(0), Object.create(null), globalThis ];
same(any.map(type).join(''), 'fffoffoooopppppooooo', 'any type');
same(any.map(calls).join(''), '11101100000000000000', 'any calls');
same(any.map(none).join(''), '00000000001111100000', 'any none');
same(any.map(x => typeof x).join(), 'function,function,function,object,function,function,object,object,object,object,string,number,bigint,symbol,undefined,object,object,object,object,object', 'typeof');
same([ own.a, own.o, own.f, own.r, null, 1, new Proxy([], {}), new Proxy({}, {}), [ 's' ] ].map(x => Array.isArray(x) ? 1 : 0).join(''), '100000101', 'arrays');

// what isn't a function isn't called
const attempt = (f, x) => { try { return f(x); } catch (e) { return e.constructor === TypeError ? 'T' : String(e); } };
const call = f => f(), make = f => typeof new f;
same([ own.f, own.o, own.g, own.a, own.r, Shape, null, n ].map(x => attempt(call, x)).join(), '1,T,2,T,T,T,T,T', 'call');
same([ own.f, own.o, own.g, own.a, own.r, Shape, null, n ].map(x => attempt(make, x)).join(), 'T,T,object,T,T,object,T,T', 'new');

class Box { #v; constructor(v) { this.#v = v; } static has(x) { return #v in x; } static get(x) { return x.#v; } }
class Crate extends Box { constructor(v) { super(v); this.k = v; } }
same([ new Box(1), new Shape(n), new Crate(2), new Round(n), {} ].map(x => `${Box.has(x)} ${attempt(Box.get, x)}`).join(), 'true 1,false T,true 2,false T,false T', 'private');
console.log('ok');
