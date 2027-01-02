// Object(x) gives objects back and makes some of the rest
const same = (got, want, name) => { if (String(got) !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const list = JSON.parse('[ { "a": 1, "b": [ 1, 2 ] }, [ 3, 4 ], "text", 5, true, null ]');

same(list.map(v => Object(v) === v), 'true,true,false,false,false,false', 'the same');
same(list.map(v => typeof Object(v)), 'object,object,object,object,object,object', 'type');
same(list.map(v => Object.prototype.toString.call(Object(v)).slice(8, -1)), 'Object,Array,String,Number,Boolean,Object', 'kind');
const has = (key, v) => v != null && key in Object(v);
same(list.map(v => [ 'a', 'length', 0, 'toString' ].map(key => +has(key, v)).join('')), '1001,0111,0111,0001,0001,0000', 'names');
same(list.map(v => Object(v).length), ',2,4,,,', 'length');

// what is changed through it is changed
const o = Object(list[0]);
o.c = 5;
Object(list[1]).push(6);
same(JSON.stringify(list), '[{"a":1,"b":[1,2],"c":5},[3,4,6],"text",5,true,null]', 'changed');

const empty = Object(list[5]);
empty.k = 1;
same(JSON.stringify([ empty, Object(list[5]), Object(), new Object(undefined) ]), '[{"k":1},{},{},{}]', 'new ones');

class A { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
same([ new A(1), new A(2), list[2] ].map(x => Object(x).twice), '2,4,', 'getter');
const f = Object((x, y) => x);
same([ f(3), f.length, Object(A) === A, new (Object(A))(4).twice ], '3,2,true,8', 'functions');

const text = Object(list[2]), number = Object(list[3]), no = Object(!list[4]);
text.extra = 1;
same([ text.extra, text.length, text[1], text + '!', Object.keys(text).join('') ].join(), '1,4,e,text!,0123extra', 'text');
same([ number + 1, number.toFixed(1), number == 5, number === 5, no ? 'yes' : 'no', no == false ], '6,5.0,true,false,yes,true', 'number and boolean');
same([ new Object('xyz')[1], new Object(o) === o ], 'y,true', 'new');
