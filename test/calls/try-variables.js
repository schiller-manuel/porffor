// variables that are written in a try and read in it, in its catch or finally or after it
import assert from 'node:assert';

const list = [];
const fail = what => { throw what; };
const none = () => {};
const add = x => { list.push(x); return x; };

const firstOnly = () => {
  for (var i = 0; i < 3; i++) {
    try {
      if (i === 0) var x = 5;
      if (i === 2) return x;
      throw 1;
    } catch {}
  }
};

const branches = count => {
  let out = '';
  let kept, text = 'a', part = 0.5;
  for (let i = 0; i < count; i++) {
    try {
      if (i % 3 === 0) {
        kept = i * 2;
        text = 'b' + i;
        part = i / 4;
      } else if (i % 3 === 1) fail(i);
      out += kept + text + part + ',';
    } catch (e) {
      out += 'c' + e + kept + text + part + ',';
      text = [ e ];
      part += 0.25;
    }
  }
  return out;
};

const kinds = values => {
  const out = [];
  let last, at = -1;
  for (const value of values) {
    try {
      at++;
      last = value;
      if (typeof value === 'object') fail(last);
      last = [ last ];
    } catch (e) {
      out.push(e === last, at);
      last = undefined;
    } finally {
      out.push(last);
    }
  }
  return JSON.stringify(out);
};

const nested = n => {
  let a = 0, b = 'x', c = null;
  try {
    a = n + 1;
    try {
      b = a * 1.5;
      if (n === 1) fail('inner');
      c = { a, b };
    } catch (e) {
      a += 10;
      c = e;
      if (n === 1) fail(e + '!');
    } finally {
      b = [ a, b ];
      if (n === 2) fail('last');
    }
    a = -a;
  } catch (e) {
    return JSON.stringify([ 'caught', e, a, b, c ]);
  }
  return JSON.stringify([ a, b, c ]);
};

const returned = n => {
  let x = 1;
  try {
    x = 2;
    if (n === 0) return x;
    x = 3;
    if (n === 1) fail(x);
    x = 4;
  } catch (e) {
    x = e + 10;
    return x;
  } finally {
    add(x);
    x = 50;
    if (n === 3) return x + 1;
  }
  return x;
};

const jumps = () => {
  let sum = 0, last = '';
  outer: for (let i = 0; i < 5; i++) {
    for (let j = 0; ; j++) {
      try {
        sum += i;
        last = i + '/' + j;
        if (j === i) continue outer;
        if (sum > 20) break outer;
        if (j === 1) fail(j);
      } catch (e) {
        sum += e * 100;
        last += 'c';
        break;
      } finally {
        sum++;
        last += 'f';
      }
    }
  }
  return sum + last;
};

const parameters = (a, b = 2, ...rest) => {
  try {
    a = b;
    b = rest;
    rest = a;
    fail();
  } catch {
    return JSON.stringify([ a, b, rest ]);
  }
};

const counted = (values, limit) => {
  let i = 0, sum = 0, big = 0;
  try {
    for (; i < values.length; i++) {
      sum += values[i];
      if (sum > limit) fail(sum);
      big = sum * 1000;
    }
  } catch (e) {
    return [ i, sum, big, e ].join();
  }
  return [ i, sum, big ].join();
};

const captured = () => {
  const made = [];
  for (let i = 0; i < 3; i++) {
    let own = 'n' + i;
    try {
      own = i;
      made.push(() => own);
      if (i === 1) fail(own);
      own += 0.5;
    } catch (e) {
      own = 'c' + e;
    }
  }
  return made.map(x => x()).join();
};

const swapped = () => {
  let a = 1, b = 'two', c = 3.5, t;
  for (let i = 0; i < 4; i++) {
    try {
      t = a;
      a = b;
      b = c;
      c = t;
      if (i % 2 === 1) fail();
    } catch {
      t = [ a, b, c ];
    }
  }
  return JSON.stringify([ a, b, c, t ]);
};

const deep = n => {
  let own = n;
  try {
    own = n * 2;
    if (n === 0) fail('end');
    deep(n - 1);
    own = -1;
  } catch (e) {
    fail(e + own);
  }
};

function* steps(n) {
  let at = 0, seen = '';
  try {
    for (; at < n; at++) {
      try {
        seen += yield at;
        if (at === 1) fail('one');
      } catch (e) {
        seen += '[' + e + at + ']';
      }
    }
  } finally {
    list.push(seen + at);
  }
  return seen;
}

const later = async n => {
  let at = 'start', sum = 0;
  try {
    for (let i = 0; i < n; i++) {
      at = i;
      sum += await i;
      if (i === 2) await Promise.reject(sum);
    }
    at = 'end';
  } catch (e) {
    return [ at, sum, e ].join();
  } finally {
    await null;
    sum++;
    list.push(at + ':' + sum);
  }
  return [ at, sum ].join();
};

for (let round = 0; round < 3; round++) {
  assert.equal(firstOnly(), 5);
  assert.equal(branches(8), '0b00,c10b00,010.25,6b30.75,c46b30.75,641,12b61.5,c712b61.5,');
  assert.equal(kinds([ 1, 'a', null, [ 2 ], undefined, 1.5, { x: 1 }, true ]), '[[1],["a"],true,2,null,true,3,null,[null],[1.5],true,6,null,[true]]');
  assert.equal([ 0, 1, 2 ].map(x => nested(x)).join(' '), '[-1,[1,1.5],{"a":1,"b":1.5}] ["caught","inner!",12,[12,3],"inner"] ["caught","last",3,[3,4.5],{"a":3,"b":4.5}]');
  assert.equal([ 0, 1, 2, 3 ].map(x => returned(x)).join(), '2,13,50,51');
  assert.equal(list.splice(0).join(), '2,13,4,4');
  assert.equal(jumps(), '1153/0f');
  assert.equal(parameters(1, undefined, 3, 4) + parameters('a', 'b'), '[2,[3,4],2]["b",[],"b"]');
  assert.equal([ 2, 5, 100 ].map(x => counted([ 1, 2, 3, 4 ], x)).join(' '), '1,3,1000,3 2,6,3000,6 4,10,10000');
  assert.equal(captured(), '0.5,c1,2.5');
  assert.equal(swapped(), '["two",3.5,1,["two",3.5,1]]');

  let text;
  try {
    deep(3);
  } catch (e) {
    text = e;
  }
  assert.equal(text, 'end0246');

  const it = steps(3);
  assert.equal([ it.next(), it.next('a'), it.next('b'), it.next('c') ].map(x => x.value + '' + x.done).join(), '0false,1false,2false,ab[one1]ctrue');
  const thrown = steps(9);
  thrown.next();
  thrown.throw('t');
  thrown.return(1);
  assert.equal(list.splice(0).join(), 'ab[one1]c3,[t0]1');

  assert.equal([ await later(2), await later(5) ].join(' '), 'end,2 2,3,3');
  assert.equal(list.splice(0).join(), 'end:2,2:4');
}

none();
