// functions whose parameters are numbers or left out: loops over them stay fast, all other values still work
let failed = 0;
const same = (name, a, b) => { if (!Object.is(a, b)) { failed++; console.log(name, 'is', a, 'and not', b); } };
const unknown = JSON.parse('{ "a": 1 }'), hide = (k, v) => { unknown[k] = v; return unknown[k]; };
const many = process.argv.length > 0 ? 3 : 1;

const from = hide('from', (list, start = 0) => {
  let q = '';
  for (let i = start; i < list.length; i++) q += list[i];
  return q;
});
const upTo = hide('upTo', (list, end = list.length) => {
  let n = 0;
  for (let i = 0; i < end; i++) n += list[i];
  return n;
});
const step = hide('step', function (n, by) {
  if (by === void 0) by = 2;
  let k = 0;
  for (let i = 0; i < n; i += by) k++;
  return k;
});
const orNull = hide('orNull', (list, max) => {
  max = max == null ? 2 : max;
  let k = 0;
  for (const x of list) if (k < max) k++;
  return k;
});
const given = hide('given', (n, x) => {
  let k = 0;
  if (x !== undefined) for (let i = 0; i < n; i++) if (i < x) k++;
  return x === undefined ? 'none' : k;
});
const effect = [];
const lazy = hide('lazy', (n, x = (effect.push(n), n * 2)) => {
  let k = 0;
  while (k < x) k += 3;
  return k;
});
const twice = hide('twice', (a = 1, b = a + 1, c = b > a ? b : a) => {
  let r = '';
  for (let i = a; i <= c; i++) r += i + ',';
  return r + b;
});

const list = [ 1, 2, 3, 4 ];
for (let r = 0; r < many; r++) {
  same('left out', from(list), '1234');
  same('undefined', from(list, undefined), '1234');
  same('1', from(list, 1), '234');
  same('-0', from(list, -0), '1234');
  same('.5', from(list, .5), 'undefined'.repeat(4));
  same('NaN', from(list, NaN), '');
  same('Infinity', from(list, Infinity), '');
  same('null', from(list, null), 'undefined234');
  same('text', from(list, '2'), '34');
  same('true', from(list, true), 'undefined34');
  same('object', from(list, { valueOf() { return 3; } }), 'undefined');
  same('no number', from(list, 'x'), '');
  same('bigint', from(list, 1n), '234');
  try { from(list, Symbol()); same('symbol', 'no error', 'TypeError'); } catch (e) { same('symbol', e.constructor, TypeError); }

  same('end left out', upTo(list), 10);
  same('end 2', upTo(list, 2), 3);
  same('end null', upTo(list, null), 0);
  same('end text', upTo(list, '3'), 6);
  same('end NaN', upTo(list, NaN), 0);
  same('end bigint', upTo(list, 3n), 6);

  same('step left out', step(6), 3);
  same('step 3', step(6, 3), 2);
  same('step text', step(3, '1'), 2);
  same('step .5', step(2, .5), 4);

  same('max left out', orNull(list), 2);
  same('max undefined', orNull(list, undefined), 2);
  same('max null', orNull(list, null), 2);
  same('max 3', orNull(list, 3), 3);
  same('max 0', orNull(list, 0), 0);
  same('max text', orNull(list, '1'), 1);
  same('max NaN', orNull(list, NaN), 0);

  same('not given', given(5), 'none');
  same('given 0', given(5, 0), 0);
  same('given 3', given(5, 3), 3);
  same('given NaN', given(5, 0 / 0), 0);
  same('given -NaN', given(5, -(0 / 0)), 0);
  same('given null', given(5, null), 0);
  same('given text', given(5, '4'), 4);
  same('given object', given(5, []), 0);

  same('lazy', lazy(4), 9);
  same('lazy 1', lazy(4, 1), 3);
  same('lazy null', lazy(4, null), 0);

  same('all left out', twice(), '1,2,2');
  same('first', twice(3), '3,4,4');
  same('two', twice(3, 1), '3,1');
  same('third', twice(1, 1, 3), '1,2,3,1');
  same('third only', twice(undefined, undefined, 1), '1,2');
  same('texts', twice('a'), 'a,a1');
}
same('effects', effect.join(), Array(many).fill(4).join());

// NaNs whose bits are those that stand for undefined
const bits = new BigUint64Array(1), floats = new Float64Array(bits.buffer);
for (const b of [ 0xfffa000000000001n, 0xfff8000000000000n, 0x7ff8000000000001n, 0xfffa000000000000n, 0xffffffffffffffffn ]) {
  bits[0] = b;
  same('NaN ' + b.toString(16), from(list, floats[0]), '');
  same('given NaN ' + b.toString(16), given(5, floats[0]), 0);
  same('lazy NaN ' + b.toString(16), lazy(4, floats[0]), 0);
}

// what comes out of arithmetic with undefined is NaN, not undefined
const some = [ 1, undefined, 3, many > 9 ? undefined : 4 ];
for (let i = 0; i < 4; i++) {
  same('sum ' + i, from(list, some[i] + 1), [ '34', '', '', '' ][i]);
  same('product ' + i, lazy(1, some[i] * 2), [ 3, 0, 6, 9 ][i]);
  same('difference ' + i, given(5, some[i] - 1), [ 0, 0, 2, 3 ][i]);
}

// properties and elements that are left out
const options = hide('options', (all) => {
  let n = 0;
  for (const o of all) {
    const { limit = 3 } = o;
    for (let i = 0; i < limit; i++) n += 1;
    n += limit * 10;
  }
  return n;
});
same('options', options([ {}, { limit: 1 }, { limit: undefined }, JSON.parse('{ "limit": 2 }') ]), 99);
same('options text', options([ { limit: '2' } ]), 22);
same('options null', options([ { limit: null } ]), 0);
const weights = hide('weights', (all) => {
  let n = 0, none = 0;
  for (let i = 0; i < all.length; i++) {
    const w = all[i].weight;
    if (w !== undefined) n -= w * 2; else none++;
  }
  return n + ':' + none;
});
same('weights', weights(JSON.parse('[ { "weight": 1 }, {}, { "weight": 2.5 }, { "a": 1 } ]')), '-7:2');
same('weights of all', weights(JSON.parse('[ { "weight": "3" }, {}, { "weight": null }, { "weight": true }, { "weight": [ 4 ] } ]')), '-16:1');
same('weights with NaN', weights([ { weight: some[1] * 2 }, hide('w', {}) ]), 'NaN:1');
const pairs = hide('pairs', (all) => {
  let n = 0;
  for (const [ a, b = 5 ] of all) n += a * b;
  return n;
});
same('pairs', pairs([ [ 1 ], [ 2, 3 ], [ 3, undefined ], [ 4, '2' ], [ 5, null ] ]), 34);

// `.length` of what is a text or a list
class Token { constructor(type, content) { this.type = type; this.content = content; this.length = content.length; } }
const lengths = hide('lengths', (all) => {
  let n = 0, texts = 0;
  for (let i = 0; i < all.length; i++) {
    const x = all[i];
    n += x.length;
    if (typeof x === 'string') texts++;
  }
  return n + ':' + texts;
});
const tokens = (n) => { const r = []; for (let i = 0; i < n; i++) r.push(i % 3 ? 'ab'.repeat(i) : new Token('t', 'x' + i)); return r; };
same('lengths', lengths(tokens(7)), '30:4');
same('lengths of all', lengths([ 'a', 'é', '😀', [ 1, 2 ], { length: 3 }, { length: '4' }, new Uint8Array(5), (a, b) => a ]), '9452:3');
same('lengths of other', lengths([ 'abc', 5, true ]), 'NaN:1');
try { lengths([ 'a', undefined ]); same('length of undefined', 'no error', 'TypeError'); } catch (e) { same('length of undefined', e.constructor, TypeError); }
try { lengths([ 'a', null ]); same('length of null', 'no error', 'TypeError'); } catch (e) { same('length of null', e.constructor, TypeError); }

// texts and typed objects in one list whose length is known to be a number
const total = (all) => {
  let n = 0;
  for (let node = all; node; node = node.next) n += node.value.length;
  return n;
};
const chain = (n) => { let first = null; for (let i = n; i-- > 0;) first = { value: i % 2 ? new Token('u', 'yy') : 'z'.repeat(i), next: first }; return first; };
same('chain', total(chain(6)), 12);
same('chain of texts', total({ value: 'abc', next: { value: 'é', next: null } }), 4);
try { total({ value: undefined, next: null }); same('chain with undefined', 'no error', 'TypeError'); } catch (e) { same('chain with undefined', e.constructor, TypeError); }

console.log(failed ? failed + ' failed' : 'fine');
if (failed) throw new Error(failed + ' failed');
