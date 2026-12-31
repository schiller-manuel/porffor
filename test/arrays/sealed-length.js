'use strict';
// a sealed array whose length is read-only can still be written to, it isn't frozen
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const tried = f => { try { return f(); } catch (e) { return e.name; } };
const fixed = a => Object.defineProperty(a, 'length', { writable: false });
const kinds = { 'sealed first': x => fixed(Object.seal(x)), 'length first': x => Object.seal(fixed(x)) };

for (const kind in kinds) {
  const make = (...x) => unknown(kinds[kind](x));
  const both = (name, f, want) => check(`${kind}, ${name}`, tried(() => f(make(1, 2, 3))), want);
  both('state', a => [ Object.isFrozen(a), Object.isSealed(a), Object.isExtensible(a), a.length ], 'false,true,false,3');
  both('write', a => { a[unknown(1)] = 7; a[0]++; return a; }, '2,7,3');
  both('fill', a => a.fill(9), '9,9,9');
  both('reverse', a => a.reverse(), '3,2,1');
  both('sort', a => a.sort((x, y) => y - x), '3,2,1');
  both('copyWithin', a => a.copyWithin(0, 1), '2,3,3');
  both('Reflect.set', a => [ Reflect.set(a, 0, 5), Reflect.set(a, 3, 5), a ], 'true,false,5,2,3');
  both('defineProperty', a => Object.defineProperty(a, 0, { value: 8 }), '8,2,3');
  both('descriptor', a => JSON.stringify(Object.getOwnPropertyDescriptor(a, 1)), '{"value":2,"writable":true,"enumerable":true,"configurable":false}');
  both('keys', a => [ Object.keys(a), JSON.stringify(a), a.map(x => x * 2), a.indexOf(3), 2 in a ], '0,1,2,[1,2,3],2,4,6,2,true');
  both('delete', a => delete a[0], 'TypeError');
  both('push', a => a.push(1), 'TypeError');
  both('pop', a => a.pop(), 'TypeError');
  both('length', a => { a.length = 1; }, 'TypeError');
  both('then frozen', a => { Object.freeze(a); return [ Object.isFrozen(a), tried(() => { a[0] = 5; }), a ]; }, 'true,TypeError,1,2,3');
  check(`${kind}, holes`, (a => [ 1 in a, a.length, Object.isFrozen(a), tried(() => { a[1] = 5; }), a[2] = 6 ])(kinds[kind](unknown([ 1, , 3 ]))), 'false,3,false,TypeError,6');
  check(`${kind}, empty`, (a => [ a.length, Object.isSealed(a), tried(() => a.push(1)) ])(make()), '0,true,TypeError');
}

const frozen = unknown(Object.freeze([ 1, 2 ]));
Object.seal(frozen);
check('frozen stays frozen', [ Object.isFrozen(frozen), tried(() => { frozen[0] = 5; }), frozen ], 'true,TypeError,1,2');
const sealed = unknown(Object.seal([ 1, 2 ]));
sealed[0] = 5;
check('only sealed', [ Object.isFrozen(sealed), Object.isSealed(sealed), sealed, tried(() => sealed.pop()) ], 'false,true,5,2,TypeError');
console.log('fine');
