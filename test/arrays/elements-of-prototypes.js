// what an array lacks is what its prototypes have there, also in what can be worked out while compiling
Object.prototype[5] = 'of objects';
Array.prototype[1] = 'of arrays';
const list = [ 1 ];
const said = [ list[1], list[5], list[6], [ 2, 3 ][1], [ 2, 3 ][5], 'abc'[5], ({})[5], 5 in list, list.length ].join('|');
if (said !== 'of arrays|of objects||3|of objects|of objects|of objects|true|1') throw new Error(said);
const holes = [ 0, , 2 ], [ a, b, c ] = holes;
let each = '';
for (const x of holes) each += x + ',';
const more = [ holes[1], b, a + c, each, [ ...holes ][1] ].join('|');
if (more !== 'of arrays|of arrays|2|0,of arrays,2,|of arrays') throw new Error(more);
