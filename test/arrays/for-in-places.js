// for in over arrays, whose keys are their places: what is done with a key as a number and as a text, and what happens to the array meanwhile
const Z = process.argv.length > 99 ? 1 : 0, has = Object.prototype.hasOwnProperty;
const parsed = a => JSON.parse(JSON.stringify(a));
const said = [];
// known makes a list of one kind, parsed nothing is known about it
const on = (name, f, ...known) => { said.push(name + ': ' + known.map(make => { const s = String(f(make())), p = String(f(parsed(make()))); return s === p ? s : `${s}, but parsed ${p}`; }).join(' | ')); };

const ints = () => [ 3, 1, 4, 1, 5, 9 + Z ], floats = () => [ 0.5, 1.5, -2.5 - Z ], texts = () => [ 'a', 'bc', 'd' + Z ], things = () => [ { n: 1 + Z }, { n: 2 }, { n: 3 } ], none = () => ints().slice(6 + Z);

on('sum', a => { let s = 0; for (const k in a) s += a[k]; return s; }, ints, floats, texts, none);
on('of things', a => { let s = 0; for (const k in a) { const o = a[k]; s += o.n; } return s; }, things);
on('as a number', a => { const r = []; for (const k in a) r.push(+k + 1, -k, k * 2, k - 1, k / 2, k % 2, k ** 2, k | 0, ~~k, k >>> 1, k << 3, k & 1, ~k); return r.join(); }, floats);
on('made a number', a => { const r = []; for (const k in a) r.push(Number(k), parseInt(k), parseInt(k, 10), parseInt(k, 8), parseInt(k, 2), parseFloat(k), Math.max(k, 2), Math.round(k), isNaN(k), Number.isInteger(k)); return r.join(); }, texts);
on('as a text', a => { const r = []; for (const k in a) r.push(k.length, typeof k, k + '', k + 1, 1 + k, 'x' + k, `${k}:${a[k]}`, k + k, k + null, k + true, undefined + k, k.charCodeAt(0), k.concat('!')); return r.join(); }, floats, texts);
on('texts of it', a => { let s = '', t = '', u = ''; for (const k in a) { s += k; t = k + t; u += k + '=' + a[k] + ';'; } return s + t + u; }, ints, floats, texts);
on('only its text', a => { let s = ''; for (const k in a) s += k + ','; return s; }, ints, texts);
on('added to it', a => { let s = 0; for (const k in a) s = k + a[k] + s; return s; }, ints, texts);
on('the same as', a => { const r = []; for (const k in a) r.push(+(k === '1'), +(k == 1), +(k == '01'), +(k !== '1'), +(k != 1), +(k === 1), +(k === '01'), +(k === '-1'), +(k == 1.5), +(k == null), +(k === undefined), +(k == true), +(k == false), +(k === ''), +(k == ''), +(k == NaN), +(k === '4294967295')); return r.join(''); }, texts);
on('below', a => { const r = []; for (const k in a) r.push(+(k < 2), +(k <= 2), +(k > 1), +(k >= '1'), +(k < '2'), +('1' < k), +(1 < k), +(k < 'a'), +(k > null), +(k < undefined)); return r.join(''); }, texts);
on('two keys', a => { const r = []; for (const k in a) for (const l in a) r.push(+(k === l), +(k == l), +(k !== l), +(k < l), +(k >= l), k - l, k + l, a[k] + a[l]); return r.join(); }, floats, texts);
on('chosen', a => { let s = ''; for (const k in a) { switch (k) { case '0': s += 'first '; break; case '2': s += 'third '; break; case 1: s += 'never '; break; default: s += k + ' '; } } return s; }, ints, texts);
on('one of two', a => { let s = ''; for (const k in a) { const x = a[k] > 2 ? k : 'small'; s += x + ' ' + x.length + ' '; } return s; }, ints);
on('another variable', a => { let s = '', last, before; for (const k in a) { before = last; last = k; s += before + last + ' '; } return s + last; }, ints);
on('after it', a => { let k, s = ''; for (k in a) if (a[k] > 3) break; s += k + a[k]; for (k in a); s += k + a[k]; for (k in a) { } return s + typeof k + (+k + 1); }, ints, none);
on('changed', a => { let s = 0; for (let k in a) { k = +k; s += k + a[k]; } for (let k in a) { k++; s += a[k] ?? 100; } for (var k in a) { k += '0'; s += k; } return s; }, ints);
on('places next to it', a => { const r = []; for (const k in a) r.push(a[+k + 1], a[k - 1], a[k + 1], a[k + '']); return r.join(); }, ints, texts);
on('asked for', a => { let s = ''; for (const k in a) s += [ k in a, a.hasOwnProperty(k), has.call(a, k), Object.hasOwn(a, k), k + 1 in a, +k + 1 in a ].map(Number).join('') + ' '; return s; }, ints, texts);
on('all of it', a => { let s = 0; for (const k in a) if (a.hasOwnProperty(k)) s += a[k]; for (const k in a) if (k in a) s += a[k]; for (const k in a) if (has.call(a, k)) s += a[k]; return s; }, ints, floats);
on('of others', a => { const o = { 0: 'zero', 1: 'one', x: 1 }, p = parsed([ 'p', 'q' ]), u = new Uint8Array([ 7, 8 ]), m = new Map([ [ '1', 'text' ], [ 1, 'number' ] ]); let s = ''; for (const k in a) s += `${o[k]} ${p[k]} ${u[k]} ${m.get(k)} ${m.get(+k)} ${'xyz'[k]},`; return s; }, ints);
on('written', a => { for (const k in a) a[k] = a[k] * 2 + +k; for (const k in a) a[k]++; for (const k in a) a[k] += 0.5; return a.join(); }, ints, floats);
on('a copy', a => { const r = []; for (const k in a) r[k] = a[k]; const l = [ 1 ]; for (const k in a) l[k] = k; const m = new Array(2); for (const k in a) m[k] = a; return r.join() + r.length + l.join() + typeof l[1] + m.length; }, ints, floats, texts, things);
on('an object', a => { const o = {}; for (const k in a) o[k] = a[k]; const c = {}; for (const k in a) c['k' + k] = (c['k' + k] || 0) + 1; return JSON.stringify(o) + JSON.stringify(c); }, ints, texts);
on('kept', a => { const l = [], m = new Map(), s = new Set(), f = []; for (const k in a) { l.push(k, [ k, a[k] ], { k }); m.set(k, a[k]); s.add(k); f.push(() => k); } return JSON.stringify(l) + [ ...m.keys() ].join('') + s.has('1') + s.has(1) + f.map(g => g() + typeof g()).join(); }, ints, texts);
const given = (k, n) => k + n + k.length, first = k => k.charAt(0), twice = k => k * 2;
on('given', a => { let s = ''; for (const k in a) s += given(k, 1) + first(k) + twice(k) + String(k) + JSON.stringify(k) + ' '; return s; }, ints, texts);
on('its characters', a => { let s = ''; for (const k in a) { for (const c of k) s += c; s += [ ...k ].length + k.split('').join('-') + Array.from(k).length; for (const j in k) s += j; } return s; }, ints);
on('longer', a => { let n = 0, s = ''; for (const k in a) { if (n++ < 3) a.push(a[0]); s += k; } return s + a.length; }, ints, texts);
on('shorter', a => { let s = ''; for (const k in a) { if (k === '1') a.length = 3; s += k; } return s + a.length; }, ints, texts);
on('taken', a => { let s = ''; for (const k in a) { s += k + a.pop(); } return s + a.length; }, ints, texts);
on('deleted', a => { let s = ''; for (const k in a) { delete a[+k + 1]; s += k + a[k]; } return s + a.length + (1 in a); }, ints, texts);
on('deleted and back', a => { let s = ''; for (const k in a) { if (k === '0') { delete a[1]; delete a[2]; a[2] = a[0]; } s += k + a[k]; } return s; }, ints);
on('another one', a => { let s = ''; for (const k in a) { s += k + a[k]; if (k === '1') a = a.slice(1); } return s; }, ints);
on('in loops', a => { let s = 0; for (let i = 0; i < 5; i++) { for (const k in a) { if (i === 3) continue; if (+k > i) break; s += a[k] * i; } } out: for (const k in a) for (const l in a) { if (l > k) continue out; if (a[l] > 4) break out; s += +l; } return s; }, ints);
on('once more', a => { let s = ''; for (const k in a) { s += k; for (const k in a) if (k > 0) { s += '(' + k + ')'; break; } } return s; }, ints);
on('thrown', a => { let s = ''; for (const k in a) try { if (a[k] === 4) throw new Error(k); if (a[k] === 9) null.x; s += k; } catch (e) { s += `<${k} ${e.message.length > 1}>`; } finally { s += '.' + k; } return s; }, ints);
on('waiting', a => { function* g() { for (const k in a) { const n = +k; yield n; yield k; yield a[k] + n; } } return [ ...g() ].join(); }, ints, texts);
on('only a number while waiting', a => { function* g() { for (const k in a) { yield; yield k * 2; } } return [ ...g() ].join(); }, ints);

{ // with gaps
  const gaps = () => { const a = [ 1, , 3, 4 + Z ]; a[9] = 10; return a; }, list = a => { let s = ''; for (const k in a) s += k + a[k] + ' '; return s; };
  said.push(list(gaps()), list([ , 'x', , 'y' + Z ]), list(new Array(3 + Z)), list([ undefined, Z ? 1 : undefined ]), list([ null, 'x' + Z ]));
}
{ // many, with texts nobody made yet
  const many = Array.from({ length: 3000 }, (_, i) => i * 2 + Z), sum = a => { let n = 0, s = 0, t = 0; for (const k in a) { n += k.length; s += a[k] - k; t += `k${k}`.length; } return [ n, s, t ].join(); };
  said.push(sum(many), sum(parsed(many)));
  const all = []; for (const k in many) all.push(k);
  said.push(all.length + all[1023] + all[1024] + all[2999] + all.join('').length);
}
{ // none, or one of several
  const maybe = [ null, ints(), undefined, ints().slice(3), null ], mixed = [ ints(), texts(), { 0: 'o', x: 'y' }, parsed([ 1, 'two', [ 3 ] ]), 'text', 5, null, new Float64Array(2), things() ];
  let s = '';
  for (const a of maybe) for (const k in a) s += k + a[k];
  for (const a of mixed) { let n = 0; for (const k in a) { s += ` ${k}${typeof a[k]}`; n += k.length; } s += n; }
  const number = list => { let s = 0; for (const a of list) for (const k in a) { s += +k; if (k === '1') s += 10; } return s; };
  said.push(s, number(mixed.slice(0, 2)), number(mixed.slice(3, 4)), number(maybe));
}
{ // what was expected of the values turns out wrong in the middle
  const by = parsed([ 2, 3, 'x', 4, null, [ 5 ] ]), mix = a => { let s = 0, t = ''; for (const k in a) { s += a[k] * by[k]; t += k + by[k]; } return s + t; }, adds = a => { let s = 0; for (const k in a) s += by[k]; return s; };
  said.push(mix(ints()), mix(floats()), adds(ints()), adds(floats()));
  const rows = parsed([ [ 1, 2 ], [ 3, 'four' ], [ 5, 6 ] ]), cells = rows => { let s = 0, t = ''; for (const y in rows) for (const x in rows[y]) { s += rows[y][x]; t += y + x; } return s + t; };
  said.push(cells([ [ 1, 2 ], [ 3, 4 + Z ] ]), cells(rows), cells(rows.slice(0, 1)));
}
{ // with names of its own, of a match, of a class
  const named = ints(); named.name = 'n'; named[-1] = 'm'; named['01'] = 'o';
  class L extends Array { constructor(...a) { super(...a); this.own = 1; } }
  const list = a => { let s = ''; for (const k in a) s += `${k}=${a[k]} `; return s; };
  said.push(list(named), list(new L('a', 'b', 'c')), list(/(t)(x)?/.exec('text')), list((function () { return arguments; })('p', 'q' + Z)), list(new Uint16Array(3)), list('ab' + Z), list(Object.freeze([ 1, 2 + Z ])));
  const odd = [ 1, 2, 3 ]; Object.defineProperty(odd, 1, { get() { return 'got'; }, enumerable: Z === 0 }); Object.defineProperty(odd, 2, { enumerable: false });
  said.push(list(odd), list(new Proxy([ 7, 8 ], { ownKeys: () => [ '1', 'length', '0' ] })));
}
{ // both at once, written and read again
  const a = ints(), b = ints();
  for (const k in a) { b[k] += a[k]; a[k] = b[a.length - 1 - k]; }
  said.push(a.join() + ' ' + b.join());
}
const later = async a => { let s = ''; for (const k in a) { await null; s += k + a[k]; await null; s += +k + 1; } return s; };

const want = [
  'sum: 23 | -0.5 | 0abcd0 | 0',
  'of things: 6',
  'as a number: 1,0,0,-1,0,0,0,0,0,0,0,0,-1,2,-1,2,0,0.5,1,1,1,1,0,8,1,-2,3,-2,4,1,1,0,4,2,2,1,16,0,-3',
  'made a number: 0,0,0,0,0,0,2,0,false,false,1,1,1,1,1,1,2,1,false,false,2,2,2,2,NaN,2,2,2,false,false',
  'as a text: 1,string,0,01,10,x0,0:0.5,00,0null,0true,undefined0,48,0!,1,string,1,11,11,x1,1:1.5,11,1null,1true,undefined1,49,1!,1,string,2,21,12,x2,2:-2.5,22,2null,2true,undefined2,50,2! | 1,string,0,01,10,x0,0:a,00,0null,0true,undefined0,48,0!,1,string,1,11,11,x1,1:bc,11,1null,1true,undefined1,49,1!,1,string,2,21,12,x2,2:d0,22,2null,2true,undefined2,50,2!',
  'texts of it: 0123455432100=3;1=1;2=4;3=1;4=5;5=9; | 0122100=0.5;1=1.5;2=-2.5; | 0122100=a;1=bc;2=d0;',
  'only its text: 0,1,2,3,4,5, | 0,1,2,',
  'added to it: 5945312411030 | 2d01bc0a0',
  'the same as: 000110000000100001100000000010000000011000000000000',
  'below: 110010010011011001100111011110',
  'two keys: 1,1,0,0,1,0,00,1,0,0,1,1,0,-1,01,2,0,0,1,1,0,-2,02,-2,0,0,1,0,1,1,10,2,1,1,0,0,1,0,11,3,0,0,1,1,0,-1,12,-1,0,0,1,0,1,2,20,-2,0,0,1,0,1,1,21,-1,1,1,0,0,1,0,22,-5 | 1,1,0,0,1,0,00,aa,0,0,1,1,0,-1,01,abc,0,0,1,1,0,-2,02,ad0,0,0,1,0,1,1,10,bca,1,1,0,0,1,0,11,bcbc,0,0,1,1,0,-1,12,bcd0,0,0,1,0,1,2,20,d0a,0,0,1,0,1,1,21,d0bc,1,1,0,0,1,0,22,d0d0',
  'chosen: first 1 third 3 4 5  | first 1 third ',
  'one of two: 0 1 small 5 2 1 small 5 4 1 5 1 ',
  'another variable: undefined0 01 12 23 34 45 5',
  'after it: 2459string6 | NaNNaNundefinedNaN',
  'changed: 158001020304050',
  'places next to it: 1,,,3,4,3,,1,1,1,,4,5,4,,1,9,1,,5,,5,,9 | bc,,,a,d0,a,,bc,,bc,,d0',
  'asked for: 111101 111101 111101 111101 111101 111100  | 111101 111101 111100 ',
  'all of it: 69 | -1.5',
  'of others: zero p 7 undefined undefined x,one q 8 text number y,undefined undefined undefined undefined undefined z,undefined undefined undefined undefined undefined undefined,undefined undefined undefined undefined undefined undefined,undefined undefined undefined undefined undefined undefined,',
  'written: 7.5,4.5,11.5,6.5,15.5,24.5 | 2.5,5.5,-1.5',
  'a copy: 3,1,4,1,5,960,1,2,3,4,5string6 | 0.5,1.5,-2.530,1,2string3 | a,bc,d030,1,2string3 | [object Object],[object Object],[object Object]30,1,2string3',
  'an object: {"0":3,"1":1,"2":4,"3":1,"4":5,"5":9}{"k0":1,"k1":1,"k2":1,"k3":1,"k4":1,"k5":1} | {"0":"a","1":"bc","2":"d0"}{"k0":1,"k1":1,"k2":1}',
  'kept: ["0",["0",3],{"k":"0"},"1",["1",1],{"k":"1"},"2",["2",4],{"k":"2"},"3",["3",1],{"k":"3"},"4",["4",5],{"k":"4"},"5",["5",9],{"k":"5"}]012345truefalse0string,1string,2string,3string,4string,5string | ["0",["0","a"],{"k":"0"},"1",["1","bc"],{"k":"1"},"2",["2","d0"],{"k":"2"}]012truefalse0string,1string,2string',
  'given: 011000"0" 111121"1" 211242"2" 311363"3" 411484"4" 5115105"5"  | 011000"0" 111121"1" 211242"2" ',
  'its characters: 010101111021210313104141051510',
  'longer: 0123459 | 0126',
  'shorter: 0123 | 0123',
  'taken: 0915213 | 0d01bc1',
  'deleted: 0324456false | 0a2d03false',
  'deleted and back: 0323314559',
  'another one: 03112135495undefined',
  'in loops: 92',
  'once more: 0(1)1(1)2(1)3(1)4(1)5(1)',
  'thrown: 0.01.1<2 false>.23.34.4<5 true>.5',
  'waiting: 0,0,3,1,1,2,2,2,6,3,3,4,4,4,9,5,5,14 | 0,0,a0,1,1,bc1,2,2,d02',
  'only a number while waiting: ,0,,2,,4,,6,,8,,10',
  '01 23 34 910 ',
  '1x 3y0 ',
  '',
  '0undefined 1undefined ',
  '0null 1x0 ',
  '10890,4498500,13890',
  '10890,4498500,13890',
  '300010231024299910890',
  '031124314559011529 0number 1number 2number 3number 4number 5number6 0string 1string 2string3 0string xstring2 0number 1string 2object3 0string 1string 2string 3string400 0number 1number2 0object 1object 2object3',
  '38',
  '13',
  '38',
  'NaN02132x344null55',
  'NaN02132x',
  '5x4null5',
  '5x',
  '1000011011',
  '6four56000110112021',
  '30001',
  '0=3 1=1 2=4 3=1 4=5 5=9 name=n -1=m 01=o ',
  '0=a 1=b 2=c own=1 ',
  '0=t 1=t 2=undefined index=0 input=text groups=undefined ',
  '0=p 1=q0 ',
  '0=0 1=0 2=0 ',
  '0=a 1=b 2=0 ',
  '0=1 1=2 ',
  '0=1 1=got ',
  '1=8 0=7 ',
  '9,5,1,8,2,6 6,2,8,2,10,18',
  '031112243314455596',
  '0a11bc22d03'
];
Promise.all([ later(ints()), later(parsed(texts())) ]).then(all => {
  said.push(...all);
  let wrong = 0;
  for (let i = 0; i < Math.max(said.length, want.length); i++) if (String(said[i]) !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
  if (wrong) throw new Error(wrong + ' wrong');
});
