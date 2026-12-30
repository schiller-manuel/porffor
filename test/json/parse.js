// JSON.parse is written in c. compared here with a plain parser for the same grammar, for text with one and two bytes per
// character, cut off anywhere and with changed characters, and with revivers
const check = (name, actual, expected) => {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
};

let seed = 1234;
const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };

const wide = '\u2713';
const narrowed = s => (wide + s).slice(1); // stored with two bytes per character, equal to s

const escapes = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
const plain = (text, reviver) => {
  let at = 0;
  const fail = () => { throw new SyntaxError('plain'); };
  const space = () => { while (text[at] === ' ' || text[at] === '\t' || text[at] === '\n' || text[at] === '\r') at++; };
  const string = () => {
    let out = '';
    for (at++;;) {
      const c = text[at++];
      if (c === undefined || c < ' ') fail();
      if (c === '"') return out;
      if (c !== '\\') {
        out += c;
        continue;
      }
      const e = text[at++];
      if (e === 'u') {
        const hex = text.slice(at, at += 4);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail();
        out += String.fromCharCode(parseInt(hex, 16));
      } else out += escapes[e] ?? fail();
    }
  };

  const digits = () => {
    const from = at;
    while (text[at] >= '0' && text[at] <= '9') at++;
    if (at === from) fail();
    return from;
  };
  const number = () => {
    const from = at;
    if (text[at] === '-') at++;
    const first = digits();
    if (text[first] === '0' && at !== first + 1) fail();
    if (text[at] === '.') {
      at++;
      digits();
    }
    if (text[at] === 'e' || text[at] === 'E') {
      at++;
      if (text[at] === '+' || text[at] === '-') at++;
      digits();
    }
    return Number(text.slice(from, at));
  };

  const list = (end, add) => {
    at++;
    space();
    if (text[at] === end) {
      at++;
      return;
    }
    for (;;) {
      add();
      space();
      const c = text[at++];
      if (c === end) return;
      if (c !== ',') fail();
    }
  };
  // { v, source } or { v, children }
  const value = () => {
    space();
    const start = at, c = text[at];
    let v, children;
    if (c === '"') v = string();
    else if (c === '-' || (c >= '0' && c <= '9')) v = number();
    else if (c === '[') {
      v = [];
      children = [];
      list(']', () => {
        const child = value();
        v.push(child.v);
        children.push(child);
      });
    } else if (c === '{') {
      v = {};
      children = Object.create(null);
      list('}', () => {
        space();
        if (text[at] !== '"') fail();
        const key = string();
        space();
        if (text[at++] !== ':') fail();
        const child = value();
        Object.defineProperty(v, key, { value: child.v, writable: true, enumerable: true, configurable: true });
        children[key] = child;
      });
    } else {
      const word = c === 't' ? 'true' : c === 'f' ? 'false' : 'null';
      if (text.slice(at, at += word.length) !== word) fail();
      v = word === 'null' ? null : word === 'true';
    }
    return { v, source: children ? undefined : text.slice(start, at), children };
  };

  const out = value();
  space();
  if (at !== text.length) fail();
  if (typeof reviver !== 'function') return out.v;

  const revive = (holder, key, from) => {
    const v = holder[key];
    if (from && !Object.is(from.v, v)) from = undefined;
    if (typeof v === 'object' && v !== null) {
      const keys = Array.isArray(v) ? Array.from({ length: v.length }, (_, i) => String(i)) : Object.keys(v);
      for (const k of keys) {
        const next = revive(v, k, from?.children[k]);
        if (next === undefined) delete v[k];
          else Object.defineProperty(v, k, { value: next, writable: true, enumerable: true, configurable: true });
      }
    }
    return reviver.call(holder, key, v, from?.source === undefined ? {} : { source: from.source });
  };
  return revive({ '': out.v }, '', out);
};

const same = (name, a, b) => {
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return check(name, a, b);
  check(name + ', prototype', Object.getPrototypeOf(a), Object.getPrototypeOf(b));
  check(name + ', array', Array.isArray(a), Array.isArray(b));
  const keys = Object.keys(a), others = Object.keys(b);
  if (Array.isArray(a)) check(name + ', length', a.length, b.length);
  check(name + ', number of keys', keys.length, others.length);
  for (let i = 0; i < keys.length; i++) {
    check(name + ', key ' + i, keys[i], others[i]);
    const d = Object.getOwnPropertyDescriptor(a, keys[i]);
    if (!d.writable || !d.configurable || !d.enumerable) throw new Error(name + ', descriptor of ' + keys[i]);
    same(name + '.' + keys[i], d.value, Object.getOwnPropertyDescriptor(b, keys[i]).value);
  }
};
let texts = 0, errors = 0;
const outcome = f => {
  try {
    return { value: f() };
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
    errors++;
    return { error: 'SyntaxError' };
  }
};
const one = (name, text, reviver) => {
  texts++;
  same(name + ' ' + text.slice(0, 200), outcome(() => reviver === undefined ? JSON.parse(text) : JSON.parse(text, reviver)), outcome(() => plain(text, reviver)));
};
// with both kinds of text, next to a two-byte character and with spaces around it
const all = (name, text, reviver) => {
  one(name, text, reviver);
  one(name + ', two-byte', narrowed(text), reviver);
  one(name + ', next to a two-byte character', '["' + wide + '",' + text + ',"' + wide + '"]', reviver);
  one(name + ', spaces', '\r\n\t  ' + text + ' \n', reviver);
};

const words = 'the quick brown fox jumps over the lazy dog, 12 times';
const person = '{"id":1,"name":"Jane Doe","email":"jane@example.com","address":{"street":"1 Main St","city":"X","geo":{"lat":-37.3159,"lng":81.1496}},"tags":["a","bc"],"active":true,"note":null,"empty":{},"list":[]}';
const valid = [
  person, JSON.stringify(JSON.parse(person), null, 2), JSON.stringify(JSON.parse(person), null, '\t'), JSON.stringify(JSON.parse(person), null, 9),
  'null', 'true', 'false', '0', '-0', '""', '"a"', '"ab"', '[]', '{}', '[[]]', '[{}]', '{"":""}', '{"a":{"a":{"a":[]}}}', '[1,"1",null,true,false]',
  '[ 1 , 2 ]', '{ "a" : 1 , "b" : 2 }', '[1, 2]', '{"a": 1, "b": 2}', '{\r\n"a"\r\n:\r\n1\r\n}', '[\t\t\t\t\t\t\t\t\t1\t\t\t\t\t\t\t\t\t]', '[                 1                 ]',
  '[0,-0,0.0,-0.0,0e1,0E+1,1e0]', '"' + words + '"', '["' + words + '","' + words + words + '"]',
  '"\\"\\\\\\/\\b\\f\\n\\r\\t"', '"\\u0041\\u00e9\\u00FF"', '"\\u2713"', '"\\ud83d\\ude00"', '"\\ud83d"', '"\\ude00x"', '"\\u0000"', '"\u007f\u0080\u00ff"',
  '"' + wide + '"', '{"' + wide + '":"' + wide + '"}', '"\ud83d\ude00"', '"\ude00"', '"' + words + '\\n' + words + '\\u2713' + words + '"', '"' + words + wide + '\\n' + words + '"',
  // the same key again, also through an escape
  '{"a":1,"b":2,"a":3}', '{"a":1,"\\u0061":2}', '{"a":1,"a":{"a":2,"a":3},"c":4}', '{"a":1,"b":[{"b":1,"b":2}],"b":3,"c":{}}',
  // keys with a meaning elsewhere
  '{"__proto__":1}', '{"__proto__":{"x":1},"x":2}', '{"a":1,"__proto__":null,"b":2}', '{"constructor":1,"toString":2,"toJSON":3,"length":4}',
  // indexes come first
  '{"b":1,"2":2,"a":3,"1":4,"01":5,"-1":6,"4294967295":7,"4294967294":8}', '{"1":1,"1":2}',
  // longer keys that start alike
  '{"exactly 8":1,"exactly 8 ":2,"exactly 8 and more":3,"exactly ":4,"exactly":5}', '{"userName":1,"userId":2,"userNames":3,"user":4,"username":5}',
  '{"a key of more than sixteen characters":1,"a key of more than sixteen character":2,"a key of more than sixteen characterz":3}',
  '{"k\\"":1,"k\\\\":2,"k\\n":3,"k":4,"\\u006b":5}', '{"\u00e9":1,"\u00e8":2,"\u00e9\u00e8":3}', '{"a' + wide + '":1,"a":2,"' + wide + 'a":3}',
  '[{"id":1,"on":true},{"id":2,"on":false},{"on":true,"id":3},{"id":4},{"id":5,"on":null,"x":1},{"id":6,"on":1}]'
];
for (let i = 0; i < valid.length; i++) all('valid ' + i, valid[i]);
const invalid = [
  '', ' ', '\n', 'nul', 'nulll', 'NULL', 'truefalse', 'tru', 'True', 'undefined', 'NaN', 'Infinity', '-Infinity', '-', '+1', '01', '-01', '00', '1.', '.1', '-.1', '1e', '1e+', '1E-', '1.e1', '0x1', '1_0', '1n', '--1', '1-', '1 2',
  '1.2.3', '1e1.5', '1e1e1', "'a'", '"', '"a', '"\\', '"\\"', '"\\x"', '"\\u"', '"\\u12"', '"\\u123"', '"\\u123', '"\\u123g"', '"\\u 123"', '"\\uD83D\\u"', '"\\\u2713"', '"\\\n"', '"a\nb"', '"\t"', '"\u0000"', '"\u001f"', '"abcdefgh\u0001"',
  '[', ']', '[,]', '[1,]', '[,1]', '[1,,2]', '[1 2]', '[1', '[1,', '[1}', '[}', '{', '}', '{]', '{,}', '{"a"}', '{"a":}', '{"a":1,}', '{"a":1,,"b":2}', '{,"a":1}', '{"a" 1}', '{"a"::1}', '{"a":1 "b":2}', '{"a":1]', '{"a":1',
  '{"a":1,', '{"a":', '{"a', '{a:1}', '{1:1}', '{null:1}', "{'a':1}", '{"a":1}}', '[1]]', '[1]1', '{"a":1}{', '{"a\nb":1}', '{"a\\x":1}', '{"abcdefghij\\', '{"a":1,"a', '/*c*/1', '1//c', '\ufeff1', '\u00a01', '[1\u00a0]', '[1\u2028]', '\v1', '\f1', '\u00001', '1\u0000',
  '"\\ud83d\\ude0"', '[1,2,3,4,5,6,7,8,9', '[[[[[[[[[[', '{"a":{"a":{"a":', '[true,fals]', '[nul,1]', '{"a":tru}',
  '1],[2', '-00', '-00.5', '01.5', '0123456', '01234567', '-0123456', '1234567.', '12345678.', '0.1234567.', '0.12345678.', '0.12345678e', '0.1234567812345678.1', '0.1234567812345678-', '[1,2,3 4]', '[1,2,-]', '[1,2,-,3]', '[1,2,01]'
];
for (let i = 0; i < invalid.length; i++) {
  const before = errors;
  all('invalid ' + i, invalid[i]);
  check('is invalid: ' + invalid[i], errors - before, 8);
}
for (const text of [ '1,2', '"a","b"', '{},{}', '[1],[2]', ',1', '1,' ]) for (const x of [ text, narrowed(text), text + ' ' ]) one('more than one value', x);

// each text cut off anywhere, and with other characters
const replaced = [ '"', '\\', ',', ':', '{', '}', '[', ']', '0', '-', '.', 'e', ' ', '\n', '\u0000', 'a', '\u00e9', wide ];
for (let i = 0; i < valid.length; i++) {
  const text = valid[i];
  for (let n = 0; n < text.length; n += 1 + (text.length >> 7)) {
    one('start of ' + i, text.slice(0, n));
    one('start of ' + i, narrowed(text).slice(0, n));
    const other = text.slice(0, n) + replaced[random(replaced.length)] + text.slice(n + random(2));
    one('changed ' + i, other);
    one('changed ' + i, narrowed(other));
  }
}

// numbers
const numbers = [
  '9007199254740991', '9007199254740992', '9007199254740993', '9007199254740995', '-9007199254740993', '123456789012345678', '999999999999999999', '1234567890123456789', '18446744073709551615', '18446744073709551617', '123456789012345678901234567890',
  '0.1', '0.2', '0.30000000000000004', '0.1234567890123456', '0.12345678901234567', '0.123456789012345678', '3.141592653589793', '-73.98765432109876', '1.7976931348623157e308', '1.7976931348623158e308', '1.7976931348623159e308', '1e308', '1e309', '-1e400', '5e-324', '2e-324', '3e-324', '4.9e-324',
  '2.2250738585072014e-308', '2.2250738585072011e-308', '1e-400', '1e22', '1e23', '1E22', '1e+22', '1e-22', '1e-23', '123456789e-5', '12345678901234567e5', '0.000001', '0.0000001', '0.' + '0'.repeat(30) + '1', '1' + '0'.repeat(40), '1' + '0'.repeat(400), '0.' + '0'.repeat(400) + '1',
  '1e00005', '1e-00005', '1e99999999999', '1e-99999999999', '0e99999999999', '10', '100', '4294967295', '4294967296', '2147483648', '-2147483649', '1.0', '1.10', '100.001', '8.5', '1.5', '-1.5', '9.5e2', '1.25e-1', '4.35', '0.000035', '8.41', '299792458', '6.02214076e23', '6.62607015e-34'
];
for (let i = 1; i < 22; i++) numbers.push('1' + '0'.repeat(i), '9'.repeat(i), '-1' + '0'.repeat(i), '-' + '9'.repeat(i), '0.' + '9'.repeat(i), '-0.' + '0'.repeat(i) + '1', '12.' + '7'.repeat(i), '-1234567.' + '3'.repeat(i));
for (const n of numbers) {
  all('number', n);
  all('number', '[' + n + ',{"n":' + n + '}]');
  check('number ' + n, JSON.parse(n), Number(n));
}
for (let i = 0; i < 3000; i++) {
  let n = random(3) === 0 ? '-' : '';
  n += random(4) === 0 ? '0' : String(1 + random(9)) + '7294018365'.slice(random(11));
  if (random(3) === 0) n += '8015623947'.slice(0, random(11)) + '40173';
  if (random(2) === 0) n += '.' + '00031415926535897932'.slice(random(5), 5 + random(16));
  if (random(4) === 0) n += 'e' + [ '', '+', '-' ][random(3)] + random(random(9) === 0 ? 330 : 30);
  one('generated number', random(2) === 0 ? n : '[' + n + ']');
}
for (let i = 0; i < 2000; i++) {
  const n = (random(1 << 22) * (1 << 22) + random(1 << 22)) / 10 ** random(20);
  check('number written and read', JSON.parse(String(n)), n);
}

// text of every length, with a special character anywhere
const specials = [ '\\"', '\\\\', '\\n', '\\u0001', '\\u00e9', '\\u2713', '\u007f', '\u00ff', wide, '\ud83d\ude00', '\n', '\u0000', '\\', '\\u12' ];
for (let n = 0; n < 70; n++) {
  const base = (words + words).slice(0, n);
  all('text of ' + n, '"' + base + '"');
  all('key of ' + n, '{"' + base + '":"' + base + '","' + base + '!":1}');
  for (let k = 0; k < 4; k++) {
    const at = random(n + 1), special = specials[random(specials.length)], text = base.slice(0, at) + special + base.slice(at);
    all('special in text of ' + n, '["' + text + '",1]');
    all('special in key of ' + n, '{"' + text + '":1,"b":"' + text + '"}');
  }
}

// special characters close together
for (let i = 0; i < 1500; i++) {
  let text = '';
  for (let k = random(12); k >= 0; k--) text += words.slice(0, random(3) === 0 ? random(20) : random(4)) + specials[random(i % 3 === 0 ? 10 : 5)];
  all('special characters', '"' + text + words.slice(0, random(9)) + '"');
}
for (const text of [ '1', '-1.5', 'true', 'false', 'null', '"a"', '"a\\n"' ]) for (const space of [ ' ', '\t\r\n ', '\v', '\f', ' \f ', '\u0000', '\u00a0', '"', ',', 'e', '1' ]) {
  one('after a value', text + space);
  one('after a value', narrowed(text + space));
  one('before a value', space + text);
}

// white space that changes from one value to the next, and keys that are about as long as what is compared at once
const gaps = [ '', '', '', ' ', ' ', '  ', '\n', '\r\n\t', '\n        ', ' '.repeat(16), ' '.repeat(17), '\t'.repeat(40), ' '.repeat(70) ];
const gap = () => gaps[random(gaps.length)];
const known = [ 'id', 'name', 'x', '', 'longer than sixteen characters', 'k'.repeat(59), 'k'.repeat(60), 'k'.repeat(61), 'k'.repeat(100), wide ];
const scalars = [ '0', '7', '-7', '42', '1234567', '-123456', '12345678', '0.5', '-1.25', '1234.56789012', '1e3', '""', '"a"', '"ab"', '"' + words.slice(0, 15) + '"', '"' + words.slice(0, 16) + '"', '"' + words + '"', '"\\n"', 'true', 'false', 'null', '{}', '[]' ];
const laid = depth => {
  if (depth <= 0) return scalars[random(scalars.length)];
  const own = gap(), space = random(4) === 0 ? gap : () => own;
  const array = random(2) === 0, from = random(3) * 3, out = [];
  for (let i = random(6); i > 0; i--) out.push(space() + (array ? '' : '"' + known[(from + i) % known.length] + '"' + space() + ':' + space()) + laid(depth - 1 - random(3)) + space());
  return (array ? '[' : '{') + (out.join(',') || space()) + (array ? ']' : '}');
};
for (let i = 0; i < 1500; i++) {
  const text = laid(4), at = random(text.length);
  one('white space', text);
  one('white space, two-byte', narrowed(text));
  one('white space, changed', text.slice(0, at) + replaced[random(replaced.length)] + text.slice(at + 1));
}

// objects with many keys
const many = (n, name) => {
  let out = '{';
  for (let i = 0; i < n; i++) out += (i === 0 ? '"' : ',"') + name(i) + '":' + (i % 3 === 0 ? '"' + i + '"' : i % 3 === 1 ? '{"i":' + i + '}' : i);
  return out + '}';
};
for (const n of [ 3, 4, 5, 8, 9, 31, 32, 63, 64, 65, 66, 100, 1000 ]) {
  all(n + ' keys', many(n, i => 'key' + i));
  all(n + ' indexes', many(n, i => i * 7 % 101));
  all(n + ' keys, some twice', many(n, i => 'k' + (i * i) % 70));
  all(n + ' keys with escapes', many(n, i => i % 2 ? 'k\\n' + i : wide + i));
  all(n + ' keys around others', '{"a":' + many(n, i => 'k' + i) + ',"b":[' + many(n, i => 'k' + i) + '],"c":1}');
}
for (let round = 0; round < 2; round++) {
  for (let i = 0; i < 3000; i++) one('many shapes', '{"id":1,"k' + i + '":2,"name' + i % 50 + '":{"k' + i + '":3}}');
}

// long arrays, also inside of others and with values that need memory
const repeat = (n, item) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(item(i));
  return '[' + out.join(',') + ']';
};
for (const n of [ 1, 2, 3, 4, 5, 6, 7, 1023, 1024, 1025, 4094, 4095, 4096, 4097, 9000, 20000 ]) {
  one(n + ' numbers', repeat(n, i => i));
  one(n + ' texts', repeat(n, i => '"text ' + i + '"'));
  one(n + ' mixed', '{"a":[1,2,' + repeat(n, i => i % 5 === 0 ? '{"i":' + i + ',"t":"' + i + '"}' : i % 5 === 1 ? '[' + i + ',[]]' : '0') + ',3],"b":' + repeat(n, i => i & 1) + '}');
}
one('long arrays in a long array', repeat(9, i => repeat(5000, k => i * k % 10)));
one('long two-byte array', repeat(5000, i => i % 9 === 0 ? '"' + wide + i + '"' : '"' + i + '"'));

// deeper than any stack
let deep = JSON.parse('['.repeat(200000) + '1' + ']'.repeat(200000)), depth = 0;
for (; typeof deep === 'object'; deep = deep[0]) depth++;
check('deep arrays', depth, 200000);
deep = JSON.parse('{"a":'.repeat(50000) + '1' + '}'.repeat(50000));
for (depth = 0; typeof deep === 'object'; deep = deep.a) depth++;
check('deep objects', depth, 50000);
check('unfinished', outcome(() => JSON.parse('['.repeat(200000))).error, 'SyntaxError');
same('after it', JSON.parse('[[1]]'), [ [ 1 ] ]);

// generated values, written by JSON.stringify
const names = [ 'id', 'name', 'value', 'list', 'x', 'y', 'next', 'a longer name of a key', '3', '12', wide, 'q"', '__proto__' ];
const generate = depth => {
  switch (random(depth > 0 ? 12 : 7)) {
    case 0: return random(100);
    case 1: return random(1000000) / 64 - 5000;
    case 2: return [ null, true, false, -0, 1e300, '', 'x' ][random(7)];
    case 3: case 4: return words.slice(random(20), 20 + random(30));
    case 5: return [ wide, '"', 'a\nb', '\ud800', '\u00e9' ][random(5)] + words.slice(0, random(9));
    case 6: return random(2) === 0 ? [] : {};
    case 7: case 8: case 9: return Array.from({ length: random(9) }, () => generate(depth - 1));
    default: {
      const o = {};
      for (let i = random(9); i > 0; i--) Object.defineProperty(o, names[random(names.length)], { value: generate(depth - 1), writable: true, enumerable: true, configurable: true });
      return o;
    }
  }
};
for (let i = 0; i < 1500; i++) {
  const text = JSON.stringify(generate(4), null, i % 4);
  one('generated', text);
  if (i % 3 === 0) one('generated, two-byte', narrowed(text));
  check('written again', JSON.stringify(JSON.parse(text), null, i % 4), text);
}

// what was parsed is used like other objects
const used = JSON.parse('{"a":1,"b":[1,2],"c":{},"d":[]}');
used.e = 5;
used.c.x = used.b;
used.d.push(used.c, 2, 3, 4, 5, 6);
used.b.push(3);
used.b[5] = 6;
delete used.a;
check('used', JSON.stringify(used), '{"b":[1,2,3,null,null,6],"c":{"x":[1,2,3,null,null,6]},"d":[{"x":[1,2,3,null,null,6]},2,3,4,5,6],"e":5}');
const literal = { id: 1, name: 'x' }, parsed = JSON.parse('{"id":2,"name":"y"}');
const read = o => o.id + o.name + (o.missing ?? '') + ('toString' in o);
check('read like a literal', read(literal) + read(parsed) + read(literal), '1xtrue2ytrue1xtrue');
check('empty objects are not shared', JSON.parse('{}') === JSON.parse('{}') || JSON.parse('[]') === JSON.parse('[]'), false);

// what is not text
check('number', JSON.parse(5), 5);
check('null', JSON.parse(null), null);
check('array', JSON.parse([ '1' ]), 1);
check('object', JSON.parse({ toString: () => '{"a":7}' }).a, 7);
check('String object', JSON.parse(new String('8')), 8);
let caught;
try { JSON.parse(undefined); } catch (e) { caught = e; }
check('undefined', caught instanceof SyntaxError, true);
try { JSON.parse(Symbol('x')); } catch (e) { caught = e; }
check('symbol', caught instanceof TypeError, true);
try { JSON.parse({ toString() { throw 'from toString'; } }); } catch (e) { caught = e; }
check('throwing toString', caught, 'from toString');
let built = '[';
for (let i = 0; i < 300; i++) built += (i === 0 ? '' : ',') + '{"i":' + i + '}';
check('text built with +=', JSON.parse(built + ']').length, 300);

// revivers: order of calls, this, source text, and changes to values that are still to come
let log = [];
const revivers = {
  same: (key, value) => value,
  logged(key, value, context) {
    log.push(typeof key + ' ' + key + ' ' + (typeof value === 'object' ? 'object' : String(value)) + ' ' + context.source + ' ' + Object.keys(context).length + ' ' + Object.keys(this).join());
    return value;
  },
  changing: (key, value) => typeof value === 'number' ? value + 1 : typeof value === 'string' ? [ value ] : value,
  removing: (key, value) => key === 'a' || key === '1' || value === null ? undefined : value,
  'not objects': (key, value) => typeof value === 'object' && value !== null ? Object.keys(value).length : value,
  replacing(key, value, context) {
    if (key === 'a' && typeof this.b !== 'undefined') this.b = { a: 'new', c: [ 1, { x: 2 } ] };
    if (key === '0' && this.length > 2) this[2] = [ 'new' ];
    if (key === '1' && this.length > 3) this.length = 3;
    if (key === 'id') this.added = { toString: 1 };
    log.push(key + ' ' + context.source);
    return value;
  }
};
for (const name in revivers) {
  for (let i = 0; i < valid.length; i++) {
    for (const text of [ valid[i], narrowed(valid[i]), '[1,' + valid[i] + ',"' + wide + '",2]' ]) {
      log = [];
      one('reviver ' + name, text, revivers[name]);
      check('order of calls, ' + name + ' ' + text, log.slice(0, log.length >> 1).join('\n'), log.slice(log.length >> 1).join('\n'));
    }
  }
  for (let i = 0; i < invalid.length; i += 3) one('reviver, invalid', invalid[i], revivers[name]);
  one('reviver, many keys', many(100, i => 'k' + i % 90), revivers[name]);
  one('reviver, long array', repeat(600, i => i % 7 === 0 ? '{"a":' + i + '}' : i), revivers[name]);
}
for (let i = 0; i < 300; i++) one('reviver, generated', JSON.stringify(generate(3)), i % 2 ? revivers.logged : revivers.replacing);
check('reviver that is not callable', JSON.stringify(JSON.parse('{"a":[1]}', { a: 1 })), '{"a":[1]}');
check('date reviver', JSON.parse('{"at":"2024-02-03T04:05:06.000Z","n":1}', (k, v) => typeof v === 'string' && v.endsWith('Z') ? new Date(v) : v).at.getTime(), 1706933106000);
caught = undefined;
try { JSON.parse('[1,[2]]', (k, v) => { if (v === 2) throw 'from reviver'; return v; }); } catch (e) { caught = e; }
check('throwing reviver', caught, 'from reviver');
check('parse in a reviver', JSON.stringify(JSON.parse('["[1,2]",{"a":"{\\"b\\":[3]}"}]', (k, v) => typeof v === 'string' ? JSON.parse(v) : v)), '[[1,2],{"a":{"b":[3]}}]');
let context;
JSON.parse('1', (k, v, c) => { context = c; });
check('context', Object.getPrototypeOf(context), Object.prototype);

check('arguments', JSON.parse.length, 2);
check('number of texts', texts, 36629);
check('number of errors', errors, 17485);

console.log('ok');
