// indexes and texts written in turn to objects whose keys were deleted before, with more of them than there was room for
// (an argument keeps this from being done while compiling)
const emptied = () => { const o = {}; o.gone = process.argv.length; o.last = 1; delete o.gone; delete o.last; return o; };
const check = (what, o, want) => { const got = Reflect.ownKeys(o).map(String).join(); if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };
{ const o = emptied(); for (const k of [ 0, 'a', 1, 2, 3, 4 ]) o[k] = k; check('one list', o, '0,1,2,3,4,a'); }
{ const o = emptied(), list = [ 0, 'a', 1, 2, 3, 4 ]; for (const k of list) o[k] = 5; check('a text among indexes', o, '0,1,2,3,4,a'); }
{ const o = emptied(), list = [ 0, 1, 2, 3, 4, 5, 6, 7 ]; for (const k of list) o[k] = 5; check('indexes', o, '0,1,2,3,4,5,6,7'); }
{ const o = emptied(), list = [ 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i' ]; for (const k of list) o[k] = 5; check('texts', o, 'a,b,c,d,e,f,g,h,i'); }
{ const o = emptied(), list = [ 0, 1, 2, 'a', 3, 4, 5, 6, 7 ]; for (const k of list) o[k] = 5; check('a text later', o, '0,1,2,3,4,5,6,7,a'); }
{ const o = emptied(), list = [ 0, 'a', 1, 2, 3, 4 ]; for (const k of list) { o[k] = 5; o['x' + k] = 6; } check('two writes in turn', o, '0,1,2,3,4,x0,a,xa,x1,x2,x3,x4'); }
{ const o = Object.create(null), list = [ 0, 'a', 1, 2, 3, 4 ]; for (const k of list) { o[k] = 5; o['x' + k] = 6; } check('without a prototype', o, '0,1,2,3,4,x0,a,xa,x1,x2,x3,x4'); }
{ const o = Object.create(null), list = [ 0, 'a', 1, 2, 3, 4 ]; o.a = process.argv.length; o.b = 2; delete o.a; for (const k of list) o[k] = 5; check('one of two deleted', o, '0,1,2,3,4,b,a'); }
{
  const o = emptied(), list = [ 0, 'a', 1, 2, 3, 4 ];
  for (const k of list) o[k] = 5;
  check('before', o, '0,1,2,3,4,a');
  delete o.a;
  check('after', o, '0,1,2,3,4');
}
