// values of a few kinds, known while compiling: a method only gets called on those that have it, the others throw after the arguments were evaluated
const said = [];
const say = (...x) => { said.push(x.map(String).join(' ')); };
const show = r => r === null || r === undefined ? String(r) : typeof r === 'object' ? Array.isArray(r) ? '[' + r.map(x => typeof x + ' ' + String(x)).join() + ']' : 'object' : typeof r + ' ' + String(r);
const rounds = process.argv.length > 9 ? 3 : 2;
{
  const list = [ 'text', '', [ 1, 2 ], [], { a: 1 }, 5, null, undefined, true ];
  for (const x of list) { try { say('at', show(x.at(0))); } catch (e) { say('at', e.constructor.name); } }
  for (const x of list) { try { say('slice', show(x.slice(0, 1))); } catch (e) { say('slice', e.constructor.name); } }
  for (const x of list) { try { say('toFixed', show(x.toFixed(1))); } catch (e) { say('toFixed', e.constructor.name); } }
  for (const x of list) { try { say('toUpperCase', show(x.toUpperCase())); } catch (e) { say('toUpperCase', e.constructor.name); } }
  for (const x of list) { try { say('map', show(x.map(y => y * 2))); } catch (e) { say('map', e.constructor.name); } }
  for (const x of list) { try { say('toString', show(x.toString())); } catch (e) { say('toString', e.constructor.name); } }
  for (const x of list) { try { say('nothing', show(x.nothing())); } catch (e) { say('nothing', e.constructor.name); } }
}
{
  // functions among them, typed ones and general ones
  const own = Object.assign(x => x + 1, { twice(x) { return x * 2; } });
  const list = [ x => x + 1, function (x) { return x + 2; }, own, { call: () => 'own call', twice: x => 'record ' + x }, { a: 1 }, 'text', 3 ];
  for (const x of list) { try { say('call', show(x.call(null, 1))); } catch (e) { say('call', e.constructor.name); } }
  for (const x of list) { try { say('twice', show(x.twice(4))); } catch (e) { say('twice', e.constructor.name); } }
  for (const x of list) { try { say('trim', show(x.trim())); } catch (e) { say('trim', e.constructor.name); } }
}
{
  class Point { constructor(x) { this.x = x; } at(n) { return this.x + n; } only() { return 'point'; } }
  class Other { constructor(x) { this.x = x; } at(n) { return this.x - n; } }
  const list = [ new Point(3), new Other(4), [ 5, 6 ], 'text', { x: 1 }, new Point(8) ];
  for (const x of list) { try { say('at', show(x.at(1))); } catch (e) { say('at', e.constructor.name); } }
  for (const x of list) { try { say('only', show(x.only())); } catch (e) { say('only', e.constructor.name); } }
  for (const x of list) { try { say('push', show(x.push(1))); } catch (e) { say('push', e.constructor.name); } }
}
{
  const list = [ new Map([ [ 'a', 1 ] ]), new Set([ 'a' ]), [ 'a' ], { a: 1 }, 'a', 7 ];
  for (const x of list) { try { say('has', show(x.has('a'))); } catch (e) { say('has', e.constructor.name); } }
  for (const x of list) { try { say('get', show(x.get('a'))); } catch (e) { say('get', e.constructor.name); } }
  for (const x of list) { try { say('add', typeof x.add('b')); } catch (e) { say('add', e.constructor.name); } }
  for (const x of list) { try { let n = 0; x.forEach(() => { n++; }); say('forEach', n); } catch (e) { say('forEach', e.constructor.name); } }
}
{
  const list = [ /a+/, new Date(5), new Error('wrong'), { a: 1 }, 'aa', 10n, Symbol('s') ];
  for (const x of list) { try { say('exec', show(x.exec('baa'))); } catch (e) { say('exec', e.constructor.name); } }
  for (const x of list) { try { say('getTime', show(x.getTime())); } catch (e) { say('getTime', e.constructor.name); } }
  for (const x of list) { try { say('toLocaleString', typeof x.toLocaleString()); } catch (e) { say('toLocaleString', e.constructor.name); } }
  for (const x of list) { try { say('charAt', show(x.charAt(1))); } catch (e) { say('charAt', e.constructor.name); } }
}
{
  // what comes before it throws
  const order = [], arg = n => { order.push(n); return n; };
  const list = [ 'text', [ 1, 2 ], { a: 1 }, null, 5 ];
  for (const x of list) { try { say(show(x.at(arg(0), arg(1)))); } catch (e) { say(e.constructor.name, order.length); } }
  say(order.join());
}
{
  // methods that come and go
  const late = { a: 1 }, list = [ 'text', [ 1, 2 ], late, 5 ];
  const ask = () => { for (const x of list) { try { say(show(x.at(1))); } catch (e) { say(e.constructor.name); } } };
  for (let i = 0; i < rounds; i++) {
    ask();
    late.at = n => 'late ' + n;
    ask();
    delete late.at;
  }
}
{
  // on the prototype of numbers
  const list = [ 'text', [ 1, 2 ], { a: 1 }, 5, true ];
  const ask = () => { for (const x of list) { try { say(show(x.flat2())); } catch (e) { say(e.constructor.name); } } };
  ask();
  Number.prototype.flat2 = function () { return 'number ' + this; };
  ask();
  Object.prototype.flat2 = function () { return 'any ' + typeof this; };
  ask();
  delete Object.prototype.flat2;
  delete Number.prototype.flat2;
  ask();
}
{
  // getters
  let asked = 0;
  const list = [ 1, 'b', [ 3 ], { get at() { asked++; return n => 'got ' + n; } }, { a: 1 } ];
  for (const x of list) { try { say(show(x.at(0))); } catch (e) { say(e.constructor.name); } }
  const none = [ 1, 'b', { get size2() { asked++; return 5; } }, { a: 1 } ];
  for (const x of none) { try { say(show(x.size2())); } catch (e) { say(e.constructor.name); } }
  say(asked);
}
{
  // no prototype, another one
  const list = [ Object.create(null), Object.create({ at: n => 'from ' + n }), [ 1 ], 'a', Object.setPrototypeOf([ 4 ], null), Object.setPrototypeOf({ x: 1 }, Array.prototype) ];
  for (const x of list) { try { say(show(x.at(0))); } catch (e) { say(e.constructor.name); } }
  for (const x of list) { try { say(show(x.join('-'))); } catch (e) { say(e.constructor.name); } }
}

const want = [
  'at string t',
  'at undefined',
  'at number 1',
  'at undefined',
  'at TypeError',
  'at TypeError',
  'at TypeError',
  'at TypeError',
  'at TypeError',
  'slice string t',
  'slice string ',
  'slice [number 1]',
  'slice []',
  'slice TypeError',
  'slice TypeError',
  'slice TypeError',
  'slice TypeError',
  'slice TypeError',
  'toFixed TypeError',
  'toFixed TypeError',
  'toFixed TypeError',
  'toFixed TypeError',
  'toFixed TypeError',
  'toFixed string 5.0',
  'toFixed TypeError',
  'toFixed TypeError',
  'toFixed TypeError',
  'toUpperCase string TEXT',
  'toUpperCase string ',
  'toUpperCase TypeError',
  'toUpperCase TypeError',
  'toUpperCase TypeError',
  'toUpperCase TypeError',
  'toUpperCase TypeError',
  'toUpperCase TypeError',
  'toUpperCase TypeError',
  'map TypeError',
  'map TypeError',
  'map [number 2,number 4]',
  'map []',
  'map TypeError',
  'map TypeError',
  'map TypeError',
  'map TypeError',
  'map TypeError',
  'toString string text',
  'toString string ',
  'toString string 1,2',
  'toString string ',
  'toString string [object Object]',
  'toString string 5',
  'toString TypeError',
  'toString TypeError',
  'toString string true',
  'nothing TypeError',
  'nothing TypeError',
  'nothing TypeError',
  'nothing TypeError',
  'nothing TypeError',
  'nothing TypeError',
  'nothing TypeError',
  'nothing TypeError',
  'nothing TypeError',
  'call number 2',
  'call number 3',
  'call number 2',
  'call string own call',
  'call TypeError',
  'call TypeError',
  'call TypeError',
  'twice TypeError',
  'twice TypeError',
  'twice number 8',
  'twice string record 4',
  'twice TypeError',
  'twice TypeError',
  'twice TypeError',
  'trim TypeError',
  'trim TypeError',
  'trim TypeError',
  'trim TypeError',
  'trim TypeError',
  'trim string text',
  'trim TypeError',
  'at number 4',
  'at number 3',
  'at number 6',
  'at string e',
  'at TypeError',
  'at number 9',
  'only string point',
  'only TypeError',
  'only TypeError',
  'only TypeError',
  'only TypeError',
  'only string point',
  'push TypeError',
  'push TypeError',
  'push number 3',
  'push TypeError',
  'push TypeError',
  'push TypeError',
  'has boolean true',
  'has boolean true',
  'has TypeError',
  'has TypeError',
  'has TypeError',
  'has TypeError',
  'get number 1',
  'get TypeError',
  'get TypeError',
  'get TypeError',
  'get TypeError',
  'get TypeError',
  'add TypeError',
  'add object',
  'add TypeError',
  'add TypeError',
  'add TypeError',
  'add TypeError',
  'forEach 1',
  'forEach 2',
  'forEach 1',
  'forEach TypeError',
  'forEach TypeError',
  'forEach TypeError',
  'exec [string aa]',
  'exec TypeError',
  'exec TypeError',
  'exec TypeError',
  'exec TypeError',
  'exec TypeError',
  'exec TypeError',
  'getTime TypeError',
  'getTime number 5',
  'getTime TypeError',
  'getTime TypeError',
  'getTime TypeError',
  'getTime TypeError',
  'getTime TypeError',
  'toLocaleString string',
  'toLocaleString string',
  'toLocaleString string',
  'toLocaleString string',
  'toLocaleString string',
  'toLocaleString string',
  'toLocaleString string',
  'charAt TypeError',
  'charAt TypeError',
  'charAt TypeError',
  'charAt TypeError',
  'charAt string a',
  'charAt TypeError',
  'charAt TypeError',
  'string t',
  'number 1',
  'TypeError 6',
  'TypeError 6',
  'TypeError 8',
  '0,1,0,1,0,1,0,1',
  'string e',
  'number 2',
  'TypeError',
  'TypeError',
  'string e',
  'number 2',
  'string late 1',
  'TypeError',
  'string e',
  'number 2',
  'TypeError',
  'TypeError',
  'string e',
  'number 2',
  'string late 1',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'string number 5',
  'TypeError',
  'string any object',
  'string any object',
  'string any object',
  'string number 5',
  'string any object',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'string b',
  'number 3',
  'string got 0',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  '2',
  'TypeError',
  'string from 0',
  'number 1',
  'string a',
  'TypeError',
  'undefined',
  'TypeError',
  'TypeError',
  'string 1',
  'TypeError',
  'TypeError',
  'string '
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
