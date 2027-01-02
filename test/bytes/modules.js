// the short ways of views in several modules: a change made in one has to be seen in all
import { part, copy, size, put, Bytes, change } from './modules/shapes.js';
import { own, inner, same, shadow, callSet, readSize } from './modules/other.js';
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };

const u8 = new Uint8Array([ 1, 2, 3, 4, 5, 6 ]), u32 = new Uint32Array([ 7, 8, 9 ]);
const plain = what => {
  for (let i = 0; i < 3; i++) {
    eq(part(u8, 1, 4).join() + ' ' + u8.subarray(1, 4).join() + ' ' + inner(u8).join(), '2,3,4 2,3,4 3,4,5,6', what);
    eq(copy(u8, -2).join() + ' ' + u8.slice(-2).join(), '5,6 5,6', what + ', slice');
    eq(part(u8, 1).constructor === Uint8Array && u8.subarray(1).constructor === Uint8Array && same(u8), true, what + ', type');
    eq(size(u32) + readSize(u32) + u32.byteLength, 36, what + ', size');
    eq(put(new Uint32Array(4), u32, 1) + ' ' + put(new Uint32Array(4), u8.subarray(4), 2), '0,7,8,9 0,0,5,6', what + ', set');
  }
};
plain('untouched');

for (let i = 0; i < 3; i++) {
  eq(own.last + inner(own).last + part(own, 0, 2).last + copy(own, 1, 3).last, 15, 'subclass');
  eq(inner(own) instanceof Bytes && same(own), true, 'subclass type');
  plain('next to a subclass');
}

change(Bytes);
eq(inner(u8).last + part(u8, 0, 2).last + u8.slice(1, 3).last, 11, 'constructor changed');
change(Uint8Array);
eq(inner(u8).last, undefined, 'constructor changed back');
plain('changed back');

const mine = shadow(new Uint8Array([ 1, 2, 3 ]));
for (let i = 0; i < 2; i++) {
  eq(callSet(mine, u8), 'mine', 'own set');
  eq(mine.note + readSize(mine) + size(mine) + mine.byteLength, 'own333', 'own note');
  eq(callSet(new Uint8Array(6), u8), undefined, 'set of another');
  eq(readSize(new Uint8Array(6)), 6, 'byteLength of another');
  plain('with own properties elsewhere');
}
console.log('ok');
