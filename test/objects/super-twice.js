// every super() makes an object, only the first becomes this
const said = [], later = x => process.argv.length > 99 ? null : x;
const say = (name, f) => { let r; try { r = String(f()); } catch (e) { r = e.constructor.name + ': ' + e.message; } said.push(name + ': ' + r); };
let made = 0;
class Fields { x = 1; list = []; constructor(x) { made++; if (x) this.x = x; this.kind = new.target.name; } }
class Hidden { #x = 1; constructor(x) { made++; if (x) this.#x = x; this.kind = new.target.name; } get x() { return this.#x; } }
class Method { #m() { return this.y ?? 1; } constructor(x) { made++; this.y = x; this.kind = new.target.name; } get x() { return this.#m(); } }
class Way { get #x() { return this.y ?? 1; } constructor(x) { made++; this.y = x; this.kind = new.target.name; } get x() { return this.#x; } }
class Middle extends Hidden { #z = 2; constructor(x) { super(x); } get z() { return this.#z; } }
const parents = { Fields, Hidden, Middle, list: Array };
const show = o => [ o.x, o.kind, o.y, o.z, o.length, o.size, o.e ].map(x => x === undefined ? '-' : String(x)).join(' ');
const ways = {
  once: B => class Once extends B { constructor(x) { super(x); } },
  twice: B => class Twice extends B { constructor(x) { super(x); super(x); } },
  caught: B => class Caught extends B { constructor(x) { super(x); this.y = 5; try { super(x + 1); } catch (e) { this.e = e.message; } } },
  'own fields': B => class Own extends B { #own = made; y = this.#own; constructor(x) { super(x); try { super(x + 1); } catch (e) { this.e = e.message + (made - this.#own); } } },
  branches: B => class Branches extends B { constructor(x) { if (x > 1) super(x); else super(2); } },
  either: B => class Either extends B { constructor(x) { x > 5 ? super(x) : super(7); } },
  maybe: B => class Maybe extends B { constructor(x) { if (x > 1) super(x); super(9); } },
  cases: B => class Cases extends B { constructor(x) { switch (x) { case 1: super(1); break; case 3: super(3); default: super(4); } } },
  loop: B => class Loop extends B { constructor(x) { for (let i = 0; i < x; i++) super(i + 1); } },
  leaves: B => class Leaves extends B { constructor(x) { while (true) { super(x); break; } } },
  'loop, caught': B => class Again extends B { constructor(x) { let e = 0; do { try { super(x); } catch { e++; } } while (x-- > 1); this.e = e; } },
  'after a throw': B => class Late extends B { constructor(x) { try { super({ toString() { throw 1; } } + ''); } catch { super(x); } } },
  'in a catch': B => class Tried extends B { constructor(x) { try { super(x); throw 1; } catch (e) { try { super(8); } catch (e) { this.e = e.message; } } } },
  'in a finally': B => class Last extends B { constructor(x) { try { this.y = 1; } catch { } finally { super(x); } } },
  'finally again': B => class More extends B { constructor(x) { try { super(x); } finally { super(x); } } },
  arrow: B => class Arrow extends B { constructor(x) { const f = () => super(x); f(); this.f = () => this.y; } },
  'arrow twice': B => class Arrows extends B { constructor(x) { const f = x => super(x); f(x); try { f(4); } catch (e) { this.e = e.message; } } },
  'arrow, then super': B => class Then extends B { constructor(x) { const f = () => super(x); f(); try { super(6); } catch (e) { this.e = e.message; } } },
  'super, then arrow': B => class First extends B { constructor(x) { super(x); try { (() => super(6))(); } catch (e) { this.e = e.message; } } },
  'kept by an arrow': B => class Kept extends B { constructor(x) { if (x > 1) super(x); else super(2); this.f = () => this.x; this.e = this.f(); } },
  spread: B => class Spread extends B { constructor(...a) { super(...a); try { super(...a, 1); } catch (e) { this.e = e.message; } } },
  never: B => class Never extends B { constructor(x) { if (x > 9) super(); } },
  early: B => class Early extends B { constructor(x) { this.y = 1; super(x); } },
  'early in an arrow': B => class Soon extends B { constructor(x) { const f = () => this.y; f(); super(x); } },
  'something else': B => class Other extends B { constructor(x) { return { x, y: 'other' }; } }
};
for (const p in parents) for (const w in ways) say(p + ', ' + w, () => [ 1, 3 ].map(x => {
  made = 0;
  try { return show(new (ways[w](parents[p]))(x)) + ' ' + made; } catch (e) { return e.constructor.name + ': ' + e.message + ' ' + made; }
}).join(', '));
class Empty extends Map { constructor(n) { super(); this.set(1, 2); for (let i = 0; i < n; i++) super(); } }
say('map', () => new Empty(later(0)).size);
say('map, twice', () => new Empty(later(1)).size);
class Known extends Hidden { constructor(x) { super(x); if (x > 2) super(x); } }
say('known', () => new Known(later(2)).x + ' ' + new Known(later(1)).x);
say('known, twice', () => new Known(later(3)).x);
class One extends Hidden { constructor(x) { if (x > 2) super(x); else super(7); } }
say('known, branches', () => new One(later(2)).x + ' ' + new One(later(4)).x);
class Often extends Hidden { constructor(x) { for (let i = 0; i < x; i++) super(x); } }
say('known, loop', () => new Often(later(1)).x);
say('known, loop again', () => new Often(later(2)).x);
say('known, loop never', () => new Often(later(0)).x);
class Early extends Fields { constructor(x) { if (x > 2) this.x = 1; super(x); } }
say('known, early', () => new Early(later(2)).x);
say('known, too early', () => new Early(later(3)).x);
class Safe extends Fields { constructor(x) { super(x); this.x = 5; try { super(x); } catch { } } }
say('what was written stays', () => new Safe(later(3)).x);

const want = [
  'Fields, once: 1 Once - - - - - 1, 3 Once - - - - - 1',
  'Fields, twice: ReferenceError: Super constructor may only be called once 2, ReferenceError: Super constructor may only be called once 2',
  'Fields, caught: 1 Caught 5 - - - Super constructor may only be called once 2, 3 Caught 5 - - - Super constructor may only be called once 2',
  'Fields, own fields: 1 Own 1 - - - Super constructor may only be called once1 2, 3 Own 1 - - - Super constructor may only be called once1 2',
  'Fields, branches: 2 Branches - - - - - 1, 3 Branches - - - - - 1',
  'Fields, either: 7 Either - - - - - 1, 7 Either - - - - - 1',
  'Fields, maybe: 9 Maybe - - - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Fields, cases: 1 Cases - - - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Fields, loop: 1 Loop - - - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Fields, leaves: 1 Leaves - - - - - 1, 3 Leaves - - - - - 1',
  'Fields, loop, caught: 1 Again - - - - 0 1, 3 Again - - - - 2 3',
  'Fields, after a throw: 1 Late - - - - - 1, 3 Late - - - - - 1',
  'Fields, in a catch: 1 Tried - - - - Super constructor may only be called once 2, 3 Tried - - - - Super constructor may only be called once 2',
  'Fields, in a finally: 1 Last - - - - - 1, 3 Last - - - - - 1',
  'Fields, finally again: ReferenceError: Super constructor may only be called once 2, ReferenceError: Super constructor may only be called once 2',
  'Fields, arrow: 1 Arrow - - - - - 1, 3 Arrow - - - - - 1',
  'Fields, arrow twice: 1 Arrows - - - - Super constructor may only be called once 2, 3 Arrows - - - - Super constructor may only be called once 2',
  'Fields, arrow, then super: 1 Then - - - - Super constructor may only be called once 2, 3 Then - - - - Super constructor may only be called once 2',
  'Fields, super, then arrow: 1 First - - - - Super constructor may only be called once 2, 3 First - - - - Super constructor may only be called once 2',
  'Fields, kept by an arrow: 2 Kept - - - - 2 1, 3 Kept - - - - 3 1',
  'Fields, spread: 1 Spread - - - - Super constructor may only be called once 2, 3 Spread - - - - Super constructor may only be called once 2',
  'Fields, never: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Fields, early: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Fields, early in an arrow: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Fields, something else: 1 - other - - - - 0, 3 - other - - - - 0',
  'Hidden, once: 1 Once - - - - - 1, 3 Once - - - - - 1',
  'Hidden, twice: ReferenceError: Super constructor may only be called once 2, ReferenceError: Super constructor may only be called once 2',
  'Hidden, caught: 1 Caught 5 - - - Super constructor may only be called once 2, 3 Caught 5 - - - Super constructor may only be called once 2',
  'Hidden, own fields: 1 Own 1 - - - Super constructor may only be called once1 2, 3 Own 1 - - - Super constructor may only be called once1 2',
  'Hidden, branches: 2 Branches - - - - - 1, 3 Branches - - - - - 1',
  'Hidden, either: 7 Either - - - - - 1, 7 Either - - - - - 1',
  'Hidden, maybe: 9 Maybe - - - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Hidden, cases: 1 Cases - - - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Hidden, loop: 1 Loop - - - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Hidden, leaves: 1 Leaves - - - - - 1, 3 Leaves - - - - - 1',
  'Hidden, loop, caught: 1 Again - - - - 0 1, 3 Again - - - - 2 3',
  'Hidden, after a throw: 1 Late - - - - - 1, 3 Late - - - - - 1',
  'Hidden, in a catch: 1 Tried - - - - Super constructor may only be called once 2, 3 Tried - - - - Super constructor may only be called once 2',
  'Hidden, in a finally: 1 Last - - - - - 1, 3 Last - - - - - 1',
  'Hidden, finally again: ReferenceError: Super constructor may only be called once 2, ReferenceError: Super constructor may only be called once 2',
  'Hidden, arrow: 1 Arrow - - - - - 1, 3 Arrow - - - - - 1',
  'Hidden, arrow twice: 1 Arrows - - - - Super constructor may only be called once 2, 3 Arrows - - - - Super constructor may only be called once 2',
  'Hidden, arrow, then super: 1 Then - - - - Super constructor may only be called once 2, 3 Then - - - - Super constructor may only be called once 2',
  'Hidden, super, then arrow: 1 First - - - - Super constructor may only be called once 2, 3 First - - - - Super constructor may only be called once 2',
  'Hidden, kept by an arrow: 2 Kept - - - - 2 1, 3 Kept - - - - 3 1',
  'Hidden, spread: 1 Spread - - - - Super constructor may only be called once 2, 3 Spread - - - - Super constructor may only be called once 2',
  'Hidden, never: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Hidden, early: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Hidden, early in an arrow: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Hidden, something else: 1 - other - - - - 0, 3 - other - - - - 0',
  'Middle, once: 1 Once - 2 - - - 1, 3 Once - 2 - - - 1',
  'Middle, twice: ReferenceError: Super constructor may only be called once 2, ReferenceError: Super constructor may only be called once 2',
  'Middle, caught: 1 Caught 5 2 - - Super constructor may only be called once 2, 3 Caught 5 2 - - Super constructor may only be called once 2',
  'Middle, own fields: 1 Own 1 2 - - Super constructor may only be called once1 2, 3 Own 1 2 - - Super constructor may only be called once1 2',
  'Middle, branches: 2 Branches - 2 - - - 1, 3 Branches - 2 - - - 1',
  'Middle, either: 7 Either - 2 - - - 1, 7 Either - 2 - - - 1',
  'Middle, maybe: 9 Maybe - 2 - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Middle, cases: 1 Cases - 2 - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Middle, loop: 1 Loop - 2 - - - 1, ReferenceError: Super constructor may only be called once 2',
  'Middle, leaves: 1 Leaves - 2 - - - 1, 3 Leaves - 2 - - - 1',
  'Middle, loop, caught: 1 Again - 2 - - 0 1, 3 Again - 2 - - 2 3',
  'Middle, after a throw: 1 Late - 2 - - - 1, 3 Late - 2 - - - 1',
  'Middle, in a catch: 1 Tried - 2 - - Super constructor may only be called once 2, 3 Tried - 2 - - Super constructor may only be called once 2',
  'Middle, in a finally: 1 Last - 2 - - - 1, 3 Last - 2 - - - 1',
  'Middle, finally again: ReferenceError: Super constructor may only be called once 2, ReferenceError: Super constructor may only be called once 2',
  'Middle, arrow: 1 Arrow - 2 - - - 1, 3 Arrow - 2 - - - 1',
  'Middle, arrow twice: 1 Arrows - 2 - - Super constructor may only be called once 2, 3 Arrows - 2 - - Super constructor may only be called once 2',
  'Middle, arrow, then super: 1 Then - 2 - - Super constructor may only be called once 2, 3 Then - 2 - - Super constructor may only be called once 2',
  'Middle, super, then arrow: 1 First - 2 - - Super constructor may only be called once 2, 3 First - 2 - - Super constructor may only be called once 2',
  'Middle, kept by an arrow: 2 Kept - 2 - - 2 1, 3 Kept - 2 - - 3 1',
  'Middle, spread: 1 Spread - 2 - - Super constructor may only be called once 2, 3 Spread - 2 - - Super constructor may only be called once 2',
  'Middle, never: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Middle, early: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Middle, early in an arrow: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'Middle, something else: 1 - other - - - - 0, 3 - other - - - - 0',
  'list, once: - - - - 1 - - 0, - - - - 3 - - 0',
  'list, twice: ReferenceError: Super constructor may only be called once 0, ReferenceError: Super constructor may only be called once 0',
  'list, caught: - - 5 - 1 - Super constructor may only be called once 0, - - 5 - 3 - Super constructor may only be called once 0',
  'list, own fields: - - 0 - 1 - Super constructor may only be called once0 0, - - 0 - 3 - Super constructor may only be called once0 0',
  'list, branches: - - - - 2 - - 0, - - - - 3 - - 0',
  'list, either: - - - - 7 - - 0, - - - - 7 - - 0',
  'list, maybe: - - - - 9 - - 0, ReferenceError: Super constructor may only be called once 0',
  'list, cases: - - - - 1 - - 0, ReferenceError: Super constructor may only be called once 0',
  'list, loop: - - - - 1 - - 0, ReferenceError: Super constructor may only be called once 0',
  'list, leaves: - - - - 1 - - 0, - - - - 3 - - 0',
  'list, loop, caught: - - - - 1 - 0 0, - - - - 3 - 2 0',
  'list, after a throw: - - - - 1 - - 0, - - - - 3 - - 0',
  'list, in a catch: - - - - 1 - Super constructor may only be called once 0, - - - - 3 - Super constructor may only be called once 0',
  'list, in a finally: - - - - 1 - - 0, - - - - 3 - - 0',
  'list, finally again: ReferenceError: Super constructor may only be called once 0, ReferenceError: Super constructor may only be called once 0',
  'list, arrow: - - - - 1 - - 0, - - - - 3 - - 0',
  'list, arrow twice: - - - - 1 - Super constructor may only be called once 0, - - - - 3 - Super constructor may only be called once 0',
  'list, arrow, then super: - - - - 1 - Super constructor may only be called once 0, - - - - 3 - Super constructor may only be called once 0',
  'list, super, then arrow: - - - - 1 - Super constructor may only be called once 0, - - - - 3 - Super constructor may only be called once 0',
  'list, kept by an arrow: - - - - 2 - - 0, - - - - 3 - - 0',
  'list, spread: - - - - 1 - Super constructor may only be called once 0, - - - - 3 - Super constructor may only be called once 0',
  'list, never: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'list, early: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'list, early in an arrow: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0, ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor 0',
  'list, something else: 1 - other - - - - 0, 3 - other - - - - 0',
  'map: 1',
  'map, twice: ReferenceError: Super constructor may only be called once',
  'known: 2 1',
  'known, twice: ReferenceError: Super constructor may only be called once',
  'known, branches: 7 4',
  'known, loop: 1',
  'known, loop again: ReferenceError: Super constructor may only be called once',
  'known, loop never: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor',
  'known, early: 2',
  'known, too early: ReferenceError: Must call super constructor in derived class before accessing \'this\' or returning from derived constructor',
  'what was written stays: 5'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
