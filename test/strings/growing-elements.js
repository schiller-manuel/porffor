// texts that grow as elements of lists nobody knows at compile time
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const rounds = Number(process.argv[20] ?? 40);
const same = (is, should, what) => { if (is !== should) throw new Error(`${what}: ${is} instead of ${should}`); };

// the last one, by a whole number
{
  const collect = list => { let open = false; return item => { const text = typeof item === 'string'; if (open && text) { list[list.length - 1] += item; return; } list.push(item); open = text; }; };
  const list = any([]), push = collect(list);
  for (let i = 0; i < rounds; i++) push(i % 8 ? 'a' + i : i);
  same(list.length, 10, 'parts');
  same(list[1], 'a1a2a3a4a5a6a7', 'first part');
  same(list[9], 'a33a34a35a36a37a38a39', 'last part');
  same(list[8], 32, 'number between');
  const before = list[9];
  push('!');
  same(before, 'a33a34a35a36a37a38a39', 'read before');
  same(list[9], before + '!', 'added later');
}

// several at a time, numbers and missing ones too
{
  const list = any([ '', 'b', 1, undefined, null, true ]);
  for (let i = 0; i < 12; i++) list[i % 6] += 'x' + i;
  same(list.join(), 'x0x6,bx1x7,1x2x8,undefinedx3x9,nullx4x10,truex5x11', 'kinds');
}
{
  const list = any([ , 'h', , ]);
  for (let i = 0; i < 5; i++) list[i] += '!' + i;
  same(list.join(), 'undefined!0,h!1,undefined!2,undefined!3,undefined!4', 'gaps and places behind the end');
  same(list.length, 5, 'length with places behind the end');
}

// indexes that are numbers, but none of an element
{
  const list = any([ 'a', 'b' ]), at = any([ 0, -0, .5, -1, NaN, 2 ** 32, 1 ]);
  for (const k of at) for (let i = 0; i < 3; i++) list[k] += '' + i;
  const halves = any([ 'c', 'd' ]);
  for (let i = 0; i < 4; i++) halves[i / 2] += '' + i;
  same(list.join(), 'a012012,b012', 'elements');
  for (const k of [ .5, -1, NaN, 2 ** 32 ]) same(list[k], 'undefined012', `[${k}]`);
  same(list.length, 2, 'length');
  same(halves.join(), 'c0,d2', 'elements by halves');
  same(halves[.5] + halves[1.5], 'undefined1undefined3', 'between elements');
}

// keys of any kind, objects of any kind
{
  const list = any([ 'a', 'b' ]), keys = any([ 0, '1', 'name', '01' ]);
  for (let i = 0; i < 12; i++) list[keys[i % 4]] += '' + i;
  same(list.join(), 'a048,b159', 'by numbers and texts');
  same(list.name + list['01'], 'undefined2610undefined3711', 'by names');
  const object = any({ 0: 'o', a: '' });
  for (let i = 0; i < 6; i++) object[i % 2] += '' + i;
  same(JSON.stringify(object), '{"0":"o024","1":"undefined135","a":""}', 'object');
  const bytes = any(new Uint8Array([ 1, 2 ]));
  for (let i = 0; i < 3; i++) bytes[i] += '1';
  same(bytes.join(), '11,21', 'typed array');
  const asked = [];
  const proxy = any(new Proxy([ 'p' ], { get(t, k) { asked.push('get ' + String(k)); return t[k]; }, set(t, k, v) { asked.push('set ' + k); t[k] = v; return true; } }));
  for (let i = 0; i < 2; i++) proxy[i] += 'q';
  same(asked.join(), 'get 0,set 0,get 1,set 1', 'proxy asked');
}

// lists that refuse
{
  const fixed = any(Object.freeze([ 'f' ])), errors = [];
  for (let i = 0; i < 2; i++) try { (() => { 'use strict'; fixed[i] += 'no'; })(); } catch (e) { errors.push(e.name); }
  for (let i = 0; i < 2; i++) fixed[i] += 'no';
  same(errors.join(), 'TypeError,TypeError', 'frozen');
  same(fixed.length + fixed[0], '1f', 'frozen list');
  const closed = any(Object.preventExtensions([ 'c' ]));
  for (let i = 0; i < 2; i++) closed[i] += 'd';
  same(closed.length + closed.join(), '1cd', 'closed list');
}
{
  let stored = 'g';
  const list = any([ 'a', 'b' ]);
  Object.defineProperty(list, 0, { get: () => stored, set(v) { stored = v + '.'; } });
  for (let i = 0; i < 4; i++) list[i % 2] += i;
  same(stored + list[1], 'g0.2.b13', 'getter and setter');
}

// always lists, but of two kinds
{
  const lists = [ [ 'a' ], [ { toString: () => 'o' } ], [ 7 ] ];
  for (let i = 0; i < 9; i++) lists[i % 3][0] += i;
  same(lists.join('|'), 'a036|o147|22', 'known lists');
}

// long ones
{
  const list = any([ '', '' ]);
  for (let i = 0; i < 3000; i++) list[i & 1] += i % 10;
  same(list[0], '02468'.repeat(300), 'long');
  same(list[1].length, 1500, 'length of a long one');
}
console.log('ok');
