// replace and replaceAll with a function
const none = String(Date.now()).slice(99);
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what); return; }
  throw new Error(what + ' does not throw');
};

{
  const s = none + 'some_snake_case_name';
  eq(s.replace(/_([a-z])/g, (m, c) => c.toUpperCase()), 'someSnakeCaseName', 'camel case');
  eq(s.replace(/_([a-z])/, (m, c) => c.toUpperCase()), 'someSnake_case_name', 'only the first');
  eq(s.replaceAll(/_([a-z])/g, (m, c) => m + c), 'some_ssnake_ccase_nname', 'replaceAll');
  eq(s.replace('_', (m, at, all) => `<${m}${at}${all.length}>`), 'some<_420>snake_case_name', 'a text');
  eq(s.replaceAll('_', (m, at) => at), 'some4snake10case15name', 'all of a text');
  eq(s.replaceAll('', () => '.'), '.s.o.m.e._.s.n.a.k.e._.c.a.s.e._.n.a.m.e.', 'the empty text');
  eq(s.replace('', at => at + '!'), '!some_snake_case_name', 'the empty text once');
  eq(s.replace('nothing', () => { throw 1; }), s, 'nothing found');
  eq(s.replaceAll('nothing', () => { throw 1; }), s, 'nothing found by replaceAll');
  eq(s.replace(/nothing/g, () => { throw 1; }), s, 'nothing found by an expression');
  eq(none.replaceAll('', () => 'x'), 'x', 'nothing in nothing');
  eq(none.replace(/^/, () => 'x'), 'x', 'the start of nothing');
  eq(s.replace(/[^]+/g, () => ''), '', 'nothing left');
}

{
  const s = none + 'a1b22c333';
  eq(s.replace(/\d+/g, m => m * 2), 'a2b44c666', 'numbers');
  eq(s.replace(/\d+/g, m => m.length > 1 ? undefined : null), 'anullbundefinedcundefined', 'undefined and null');
  eq(s.replace(/\d+/g, () => [ 1, 2 ]), 'a1,2b1,2c1,2', 'arrays');
  eq(s.replace(/\d+/g, () => ({ toString: () => 'o' })), 'aoboco', 'objects');
  eq(s.replace(/b/, () => ({ valueOf: () => 'v', toString: () => 't' })), 'a1t22c333', 'as a text');
  eq(s.replace(/b/, () => true), 'a1true22c333', 'booleans');
  throws(() => s.replace(/\d+/g, () => Symbol('x')), TypeError, 'a symbol');
  throws(() => s.replace('b', () => Symbol('x')), TypeError, 'a symbol for a text');
  throws(() => s.replace(/c/g, () => { throw new RangeError('own'); }), RangeError, 'its own error');
  eq(s.replace(/\d+/g, () => '$&$1$$'), 'a$&$1$$b$&$1$$c$&$1$$', 'no patterns in results');
}

{
  const s = none + 'k1=v1;k2;k3=v3';
  eq(s.replace(/(\w+)(?:=(\w+))?/g, (m, k, v, at, all) => `${v}:${k}@${at}/${all.length}`), 'v1:k1@0/14;undefined:k2@6/14;v3:k3@9/14', 'groups that found nothing');
  eq(s.replace(/(?<key>\w+)=(?<value>\w+)/g, (m, a, b, at, all, groups) => groups.value + '=' + groups.key + Object.keys(groups).join('')), 'v1=k1keyvalue;k2;v3=k3keyvalue', 'names');
  eq(s.replace(/(?<class>k)(\d)(?<$x>.)/, (...all) => all.length + all[6].class + all[6].$x + (Object.getPrototypeOf(all[6]) === null)), '7k=truev1;k2;k3=v3', 'some names');
  eq(s.replace(/k(\d)/g, function () { return arguments.length + arguments[1] + (this === undefined || this === globalThis); }), '41true=v1;42true;43true=v3', 'arguments');
  eq(s.replace(/k(\d)/g, (m, ...rest) => rest.length + rest[0]), '31=v1;32;33=v3', 'the rest');
  eq(s.replace(/k(\d)/g, () => '-'), '-=v1;-;-=v3', 'no parameters');
  eq(s.replace(/;/g, String), s, 'String');
  eq(s.replace(/[=;]/g, encodeURIComponent), 'k1%3Dv1%3Bk2%3Bk3%3Dv3', 'encodeURIComponent');
  eq(s.replace(/\d/g, parseInt), 'k1=vNaN;k2;kNaN=vNaN'.replace(/[^]*/, () => s.split('').map((c, i) => c >= '0' && c <= '9' ? parseInt(c, i) : c).join('')), 'parseInt');
}

{
  const s = none + 'ab';
  const at = [];
  eq(s.replace(/x*/g, (m, i) => { at.push(i); return '-'; }), '-a-b-', 'empty matches');
  eq(at.join(), '0,1,2', 'where they are');
  eq((none + 'a😀b').replace(/x*/g, () => '-').length, 9, 'between halves');
  eq((none + 'a😀b').replace(/x*/gu, () => '-'), '-a-😀-b-', 'not between halves');
  eq((none + 'a😀b').replace(/./gu, m => m.length), '121', 'pairs');
  eq((none + 'a😀b').replace(/./g, m => m.length), '1111', 'halves');
  eq((none + 'aéb').replace(/é/g, () => '→é'), 'a→éb', 'wider results');
  eq((none + 'a→b→').replace(/→/g, () => '>'), 'a>b>', 'narrower results');
  eq((none + 'a→b→').replaceAll('→', (m, i) => i), 'a1b3', 'a wide text');
  eq((none + 'aéb').replace('é', () => '→'), 'a→b', 'one wider result');
  eq((none + 'abc').replaceAll('→', () => 'x'), 'abc', 'wide in narrow');
}

{
  // the function can use expressions as well, also the same one
  const word = /(\w)(\w*)/g;
  const outer = t => t.replace(word, (m, a, b) => {
    const r = b.replace(/[aeiou]/g, v => v.toUpperCase());
    word.lastIndex = 3;
    if (b.length > 3) outer('x' + none);
    return a + r + /\w$/.exec(m)[0];
  });
  eq(outer(none + 'one twoo three'), 'onEe twOOo thrEEe', 'nested');
  eq(word.lastIndex, 3, 'lastIndex from the function');
  word.lastIndex = 5;
  eq('ab cd'.concat(none).replace(word, m => word.lastIndex + m), '0ab 0cd', 'lastIndex before the function');
  const once = /b/;
  once.lastIndex = 7;
  eq((none + 'abab').replace(once, () => 'x'), 'axab', 'one without g');
  eq(once.lastIndex, 7, 'lastIndex without g');
  let made = '';
  for (const by of [ m => m + 1, (m, a) => a + 2, (m, a, at) => at + 3 ]) made += (none + 'q1q').replace(/q(1?)/g, by) + ';';
  eq(made, 'q11q1;122;35;', 'several functions');
}

{
  // longer and shorter results of many sizes
  let s = none + 'x';
  for (let n = 1; n < 300; n = n * 3 + 1) {
    s = none + 'x-'.repeat(n);
    for (const part of [ '', 'y', 'yy', 'yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy', 'é→' ]) {
      eq(s.replace(/x/g, () => part), s.split('x').join(part), `${n} times ${part}`);
      eq(s.replaceAll('x', () => part), s.split('x').join(part), `${n} times ${part} for a text`);
      eq(s.replace(/-$/, () => part), s.slice(0, -1) + part, `${n} times ${part} at the end`);
    }
  }
}

{
  const s = none + 'a-b';
  throws(() => s.replaceAll(/-/, () => 'x'), TypeError, 'replaceAll without g');
  const sticky = /[ab]/y;
  eq(s.replace(sticky, () => 'x') + sticky.lastIndex, 'x-b1', 'sticky');
  eq((none + 'aab').replace(/a/gy, () => 'x'), 'xxb', 'sticky and global');
}

console.log('ok');
