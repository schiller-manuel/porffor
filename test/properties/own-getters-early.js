// what is made and asked while the program is compiled: properties in front of the language's getters count there too
const told = {}, say = (name, f) => { told[name] = f(); };
const flagged = r => [ r.source, r.flags, r.global, r.multiline ].join();
const a = /a/g, b = /b/m, c = /c/g;
Object.defineProperty(a, 'flags', { value: 'mine' });
Object.setPrototypeOf(b, { source: 'above', flags: 7 });
Object.setPrototypeOf(c, Object.create(RegExp.prototype));
say('a', () => flagged(a));
say('b', () => flagged(b));
say('c', () => flagged(c));
const m = new Map([ [ 1, 2 ] ]), s = new Set([ 1 ]), t = new Set([ 1, 2 ]);
Object.defineProperty(m, 'size', { value: 'mine' });
Object.setPrototypeOf(s, null);
Object.setPrototypeOf(t, Object.create(Set.prototype));
say('sizes', () => [ m.size, s.size, t.size ].join());
const u = new Uint8Array(3), v = new Uint8Array(4), w = new Uint8Array(5);
Object.defineProperty(u, 'length', { value: 'mine' });
Object.setPrototypeOf(v, { length: 'above' });
const lengths = () => [ u, v, w ].map(x => x.length + ' ' + x.byteLength).join();
say('bytes', lengths);

const expected = '{"a":"a,mine,true,false","b":"above,7,,","c":"c,g,true,false","sizes":"mine,,2","bytes":"mine 3,above undefined,5 5"}';
if (JSON.stringify(told) !== expected) throw new Error('early: ' + JSON.stringify(told));
const later = JSON.stringify({ a: flagged(a), b: flagged(b), c: flagged(c), sizes: [ m.size, s.size, t.size ].join(), bytes: lengths() });
if (later !== expected) throw new Error('later: ' + later);
