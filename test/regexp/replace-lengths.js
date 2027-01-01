// pieces and replacements of all lengths up to 40, short ones are copied in another way than long ones

const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnopqrstuvwxyz';

const results = [];
const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`);
  results.push(got, want);
};

const all = (wide, step) => {
  for (let a = 0; a <= 40; a += step) for (let b = 0; b <= 40; b += step) {
    const piece = letters.slice(0, a), repl = letters.slice(30, 30 + b), last = '.' + letters.slice(7, 7 + (a * 7 + b) % 41) + wide;
    const what = `piece of ${a}, replacement of ${b}${wide}`;

    check((piece + '-' + last).replace(/-/, repl), piece + repl + last, what);
    check((piece + '--' + last + '-').replace(/-+/, repl), piece + repl + last + '-', what);

    let str = '', want = '', kept = '', twice = '';
    for (let i = 0; i < 5; i++) {
      str += '.' + piece + '-' + last + '--';
      want += '.' + piece + repl + last + repl;
      kept += '.' + piece + repl + '-' + last + repl + '--';
      twice += '.' + piece + '-' + repl + '-' + last + '--' + repl + '--';
    }
    check(str.replace(/-+/g, repl), want, `${what}, g`);
    check(str.replace(/(?<!-)(?=-)/g, repl), kept, `${what}, before the match`);
    check(str.replace(/-+/g, '$&' + repl + '$&'), twice, `${what}, with the match`);
    check(str.replaceAll(/-+/g, repl), want, `${what}, replaceAll`);
  }
};

all('', 1);
all('\u03a9', 5);

// nothing wrote into the strings around a result
for (let i = 0; i < results.length; i += 2) {
  if (results[i] !== results[i + 1]) throw new Error(`result ${i} changed later: ${results[i]} instead of ${results[i + 1]}`);
}

// results which outgrow their buffer again and again
for (let n = 1; n < 3000; n = n * 2 + 1) {
  for (const repl of [ 'x', '0123456789abcdef', '0123456789abcdefg', letters ]) {
    let want = '';
    for (let i = 0; i < n; i++) want += repl;
    check('-'.repeat(n).replace(/-/g, repl), want, `${n} times ${repl}`);
    check(('ab-').repeat(n).replace(/-/g, repl), ('ab' + repl).repeat(n), `${n} times ab and ${repl}`);
  }
}
