// a handler that has to leave the fast code still knows what the variables were when it was thrown
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: got ${actual}, expected ${expected}`); };
const zero = process.argv.length > 100 ? 1 : 0;

// the additions leave the fast code when they get an object or a text
const list = [ 1, 2, { valueOf() { return 40; } }, 'text' ];
const all = (f, what, expected) => {
  let text = '';
  for (let i = 0; i < 5; i++) text += f(list, i) + ', ';
  check(text, expected, what);
};

all((list, start) => {
  let i = start % list.length, sum = 0;
  try {
    if (list[0] > zero) throw new Error('out');
    i++;
  } catch {
    sum = sum + list[i];
  }
  return sum + ' ' + i;
}, 'catch', '1 0, 2 1, 40 2, 0text 3, 1 0, ');

all((list, start) => {
  let i = start % list.length, sum = 0, name = 'name';
  try {
    i = (i + 1) % list.length;
    name += i;
    if (list[0] > zero) throw new Error('out');
    i = 0;
  } catch (e) {
    sum = sum + list[i];
    name += e.message;
  }
  return sum + ' ' + i + ' ' + name;
}, 'changed in the try', '2 1 name1out, 40 2 name2out, 0text 3 name3out, 1 0 name0out, 2 1 name1out, ');

all((list, start) => {
  let i = start % list.length, sum = 0;
  try {
    try {
      i = (i + 1) % list.length;
      if (list[0] > zero) throw new Error('out');
    } finally {
      sum = sum + list[i];
      i += 10;
    }
  } catch (e) {
    sum += e.message + i;
  }
  return sum;
}, 'finally in a try', '2out11, 40out12, 0textout13, 1out10, 2out11, ');

all((list, start) => {
  let i = start % list.length, sum = 0;
  for (let n = 0; n < 3; n++) {
    try {
      i = (i + 1) % list.length;
      if (n !== 1) throw new Error('out');
      i += zero;
    } catch {
      sum = sum + list[i] * 1;
    }
  }
  return sum + ' ' + i;
}, 'in a loop', 'NaN 3, 41 0, NaN 1, 41 2, NaN 3, ');
