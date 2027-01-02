// sizes of maps and sets that are known while compiling
const a = new Map([ [ 1, 2 ], [ 3, 4 ] ]), b = new Set([ 1, 2, 3 ]), sizes = [ a.size, b.size ];
class Named extends Set { get size() { return `${super.size} of them`; } }
class Fixed extends Map { size = 7; }
class Plain extends Map {}
sizes.push(new Named([ 1, 2 ]).size, new Fixed([ [ 1, 2 ] ]).size, new Plain([ [ 1, 2 ] ]).size);
const own = new Set([ 1, 2 ]), bare = new Map([ [ 1, 1 ] ]), other = new Map([ [ 1, 1 ] ]), swapped = new Map([ [ 1, 1 ] ]);
Object.defineProperty(own, 'size', { value: 'own', configurable: true });
sizes.push(own.size);
delete own.size;
sizes.push(own.size);
Object.setPrototypeOf(bare, null);
Object.setPrototypeOf(other, { size: 'other' });
Object.setPrototypeOf(swapped, Set.prototype);
sizes.push(bare.size, other.size);
try { sizes.push(swapped.size); } catch (e) { sizes.push(e.name); }
a.set(5, 6);
b.delete(1);
try { (() => { 'use strict'; a.size = 9; })(); } catch (e) { sizes.push(e.name); }
const { size } = b;
sizes.push(a.size, a?.size, a['si' + 'ze'], size);
Object.defineProperty(Set.prototype, 'size', { get() { return 'replaced'; } });
sizes.push(b.size, new Set([ 1 ]).size, a.size);
if (sizes.join() !== '2,3,2 of them,7,1,own,2,,other,TypeError,TypeError,3,3,3,2,replaced,replaced,3') throw new Error(sizes.join());
console.log('ok');
