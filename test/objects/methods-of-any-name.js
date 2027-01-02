// proxies have methods of every name, also of those that otherwise only the language has
const zero = process.argv.length > 90 ? 1 : 0;
const same = (name, got, expected) => { if (!Object.is(got, expected)) throw new Error(`${name}: got ${String(got)}, expected ${String(expected)}`); };
const thrown = f => { try { return f(); } catch (e) { return e.constructor.name; } };

// a client whose methods are the names of what it asks for. No text below is only a name of a method, those would be expected
const client = new Proxy({}, { get: (target, name) => (...args) => [ String(name), ...args.map(String) ].join(' ') + '!' });
const values = JSON.parse(zero ? '[1]' : '["a,b,xc",{"a":1},["a","x"]]');
values.push(client);
const text = values[zero], list = values[zero + 2], c = values[zero + 3];

same('proxy: search', c.search('x'), 'search x!');
same('proxy: indexOf', c.indexOf('x') + 1, 'indexOf x!1');
same('proxy: lastIndexOf', c.lastIndexOf('x', 2).length, 16);
same('proxy: includes', c.includes('x'), 'includes x!');
same('proxy: trim', c.trim(), 'trim!');
same('proxy: charCodeAt', c.charCodeAt(1) + 1, 'charCodeAt 1!1');
same('proxy: startsWith', c.startsWith('x') === true, false);
same('proxy: match', c.match(/x/), 'match /x/!');
same('proxy: split', c.split(','), 'split ,!');
same('proxy: split, length', c.split(',').length, 8);
same('proxy: replace', c.replace('a', 'b'), 'replace a b!');
same('proxy: join', c.join('-'), 'join -!');
same('proxy: test', c.test('x') === true, false);
same('proxy: exec', c.exec('x'), 'exec x!');
same('proxy: exec, first', c.exec('x')[0], 'e');

same('text: search', text.search('x') + 1, 5);
same('text: indexOf', text.indexOf('x') + 1, 5);
same('text: split', text.split(',').length, 3);
same('text: match', text.match(/x(.)/)[1], 'c');
same('text: charCodeAt', text.charCodeAt(1) + 1, 45);
same('list: indexOf', list.indexOf('x') + 1, 2);
same('list: includes', list.includes('x'), true);
same('list: join', list.join('-'), 'a-x');
same('list: trim', thrown(() => list.trim()), 'TypeError');
console.log('ok');
