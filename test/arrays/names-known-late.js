// what is written under a name only known at runtime can be a property the array has already
const assert = require('node:assert');
const zero = process.argv.length > 90 ? 1 : 0, late = x => process.argv[9] ?? x, same = assert.deepStrictEqual;

{ const a = [ 1, 2 ]; a.own = 1; a[late('own')] = 'x'; same([ a.own, a.length, a[0] ], [ 'x', 2, 1 ]); }
{ const a = [ 1, 2 ]; a[late('own')] = 'x'; same(a.own, 'x'); a.own = 1; same([ a.own, a[late('own')] ], [ 1, 1 ]); }
{ const a = [ 1, 2 ]; a.own = 1; a[late('other')] = 'x'; same([ a.own, a.other ], [ 1, 'x' ]); }
{ const a = [ 1, 2 ]; a.own = 1; for (const k of [ 'own', 'other' ]) a[k] = k; same([ a.own, a.other ], [ 'own', 'other' ]); }
{ const a = [ 1, 2 ], from = { own: 'x', other: 'y' }; a.own = 1; for (const k in from) a[k] = from[k]; same([ a.own, a.other ], [ 'x', 'y' ]); }
{ const a = [ 1, 2 ]; a.own = 1; a[late('own')]++; same(a.own, 2); a[late('own')] += 'x'; same(a.own, '2x'); }
{ const a = [ 1, 2 ]; a.own = 1; a[late('own')] = [ 5 ]; same([ a.own[0], a.own.length ], [ 5, 1 ]); }
{ const a = [ 1, 2 ]; a.own = { x: 1 }; a[late('own')] = { y: 'q' }; same([ a.own.x, a.own.y ], [ undefined, 'q' ]); }
{ const a = Object.assign([ 1, 2 ], { own: 1 }); a[late('own')] = 'x'; same(a.own, 'x'); }
{ const a = [ 1, 2 ], b = [ a, [ 3 ] ][zero]; a.own = 1; b[late('own')] = 'x'; same([ a.own, b.own ], [ 'x', 'x' ]); }
{ const a = [ 1, 2 ], set = (x, k, v) => { x[k] = v; }; a.own = 1; set(a, late('own'), 'x'); set(a, 0, 'y'); same([ a.own, a[0], a[1] ], [ 'x', 'y', 2 ]); }

console.log('ok');
