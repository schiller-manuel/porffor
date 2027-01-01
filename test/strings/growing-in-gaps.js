// a text added where a list has a gap is added to what the prototype has there
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const rounds = Number(process.argv[20] ?? 6);
const same = (is, should, what) => { if (is !== should) throw new Error(`${what}: ${is} instead of ${should}`); };

Array.prototype[1] = 'p';
const grow = list => { for (let i = 0; i < rounds; i++) list[i % 3] += 'x' + i; return list.join(); };
const known = list => { for (let i = 0; i < rounds; i++) list[i % 3] += 'y' + i; return list.join(); };
const byNumbers = list => { for (let i = 0; i < rounds * 2; i++) list[i % 6 / 2] += 'z' + i; return list.join(); };
const byKeys = (list, keys) => { for (let i = 0; i < rounds; i++) list[keys[i % 3]] += 'k' + i; return list.join(); };
same(grow(any([ 'a', , 'c' ])), 'ax0x3,px1x4,cx2x5', 'list nobody knows');
same(known([ 'a', , 'c' ]), 'ay0y3,py1y4,cy2y5', 'known list');
same(byNumbers(any([ 'a', , 'c' ])), 'az0z6,pz2z8,cz4z10', 'places known as numbers');
same(byKeys(any([ 'a', , 'c' ]), any([ 0, '1', 2 ])), 'ak0k3,pk1k4,ck2k5', 'places nobody knows');
const cleared = any([ 'a', 'b', 'c' ]);
delete cleared[1];
same(grow(cleared), 'ax0x3,px1x4,cx2x5', 'deleted');
same(grow(any([])), 'undefinedx0x3,px1x4,undefinedx2x5', 'empty list');
same(grow(any([ 'a', 'b', 'c' ])), 'ax0x3,bx1x4,cx2x5', 'no gap');
same(Array.prototype[1], 'p', 'prototype');
delete Array.prototype[1];
same(grow(any([ 'a', , 'c' ])), 'ax0x3,undefinedx1x4,cx2x5', 'nothing in the prototype any more');
console.log('ok');
