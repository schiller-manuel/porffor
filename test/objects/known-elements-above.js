
// what the compiler knows of an object includes the elements of what it inherits from
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const thrown = f => { try { return f(); } catch (e) { return e.constructor.name; } };

const list = Object.create([ 1, 2, 3 ]);
check('an array above', [ list[0], list[2], list[3], list.length, 1 in list, 3 in list, Object.keys(list).length ], '1,3,,3,true,false,0');
list[1] = 'own';
check('after a write', [ list[1], list[0], list.length, Object.keys(list) ], 'own,1,3,1');
const text = Object.create(new String('ab'));
check('a text above', [ text[0], text[1], text[2], text.length, 1 in text ], 'a,b,,2,true');
const bytes = Object.create(new Uint8Array([ 5, 6 ]));
check('bytes above', [ bytes[0], bytes[1], bytes[2], 1 in bytes, 2 in bytes, thrown(() => bytes.length) ], '5,6,,true,false,TypeError');
bytes[7] = 1;
bytes[0] = 2;
check('writes below bytes', [ Object.keys(bytes), bytes[7], bytes[0] ], '0,,2');
const frozen = Object.create(Object.freeze([ 1, 2 ]));
check('writes below what is frozen', thrown(() => { 'use strict'; frozen[0] = 5; }), 'TypeError');
const callable = Object.create(function add(a, b) { return a + b; });
check('a function above', [ callable.name, callable.length, 'name' in callable ], 'add,2,true');
const deep = Object.create(Object.create([ 7 ]));
check('two above', [ deep[0], deep.length, 0 in deep ], '7,1,true');

function List() {}
List.prototype = [ 'none' ];
List.prototype.first = function () { return this[0]; };
const old = new List();
check('nothing yet', [ old.first(), old.length ], 'none,1');
old.push(4, 5);
check('pushed', [ old.first(), old[1], old[2], old.length, Object.keys(old) ], 'none,4,5,3,1,2,length');

// the same where only types are known
const n = process.argv.length;
const run = n => {
  const list = Object.create([ n, 'b' ]), deep = Object.create(Object.create([ n ])), bytes = Object.create(new Uint8Array([ n, n + 1 ]));
  const before = [ list[0], list[1], list[2], list.length, 1 in list, deep[0], bytes[0], bytes[1], bytes[2] ];
  list[0] = 'own';
  bytes[5] = 1;
  return [ ...before, list[0], Object.keys(list), Object.keys(bytes).length ];
};
check('types', run(n), `${n},b,,2,true,${n},${n},${n + 1},,own,0,0`);
console.log('fine');
