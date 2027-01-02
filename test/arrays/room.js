// arrays have room behind their end where something old can be: only what they really got may show
const data = JSON.parse('{ "one": 1, "five": 5, "half": 0.5 }');
const one = data.one & 1, five = data.five & 7, half = +data.half;
const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};

// each kind of element has its own code, so the steps are here once for each

// whole numbers
{
  const of = i => i * five;
  const make = n => { const a = []; for (let i = 0; i < n; i++) a.push(of(i)); return a; };
  const text = a => { let s = a.length + ':'; for (let i = 0; i < a.length; i++) s += i in a ? ' ' + a[i] : ' _'; return s; };
  const popped = n => { const a = make(n); while (a.length > 2) a.pop(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const shifted = n => { const a = make(n); while (a.length > 2) a.shift(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const sliced = n => { const a = make(n).slice(); a.shift(); a[n] = of(9); return text(a.slice(n - 3)); };
  const cut = n => { const a = make(n); a.length = 2; a.length = n - 5; a.push(of(1)); return text(a); };
  const spliced = n => { const a = make(n); a.splice(1, n - 3); a[n - 5] = of(9); return text(a); };
  const sized = n => { const a = new Array(n); a[1] = of(1); a[n + 3] = of(9); return text(a); };
  const steps = n => { const a = []; for (let i = 0; i < n; i++) a[i + (i > 4)] = of(i); return text(a); };
  const ends = n => { const a = []; for (let i = 0; i < n; i++) { a[a.length] = of(i); if (i % 4 === 3) a.length -= 2; } a.length += 2; return text(a); };
  const taken = n => { const a = make(n); let s = ''; for (let i = 0; i < n; i++) { const x = i % 2 ? a.pop() : a.shift(); s += (x === undefined) + ' '; if (i === 1) a.length = 2; } return s + text(a); };
  check('ints popped', popped(five + 5), '7: 0 5 _ _ _ 45 5');
  check('ints shifted', shifted(five + 5), '7: 40 45 _ _ _ 45 5');
  check('ints sliced', sliced(five * 7 + 1), '4: 170 175 _ 45');
  check('ints cut', cut(five + 5), '6: 0 5 _ _ _ 5');
  check('ints spliced', spliced(five + 5), '6: 0 40 45 _ _ 45');
  check('ints sized', sized(five), '9: _ 5 _ _ _ _ _ _ 45');
  check('ints steps', steps(five + 5), '11: 0 5 10 15 20 _ 25 30 35 40 45');
  check('ints ends', ends(five + 5), '8: 0 5 20 25 40 45 _ _');
  check('ints taken', taken(five + 1), 'false false false false true true 0:');
}

// numbers
{
  const of = i => i * half;
  const make = n => { const a = []; for (let i = 0; i < n; i++) a.push(of(i)); return a; };
  const text = a => { let s = a.length + ':'; for (let i = 0; i < a.length; i++) s += i in a ? ' ' + a[i] : ' _'; return s; };
  const popped = n => { const a = make(n); while (a.length > 2) a.pop(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const shifted = n => { const a = make(n); while (a.length > 2) a.shift(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const sliced = n => { const a = make(n).slice(); a.shift(); a[n] = of(9); return text(a.slice(n - 3)); };
  const cut = n => { const a = make(n); a.length = 2; a.length = n - 5; a.push(of(1)); return text(a); };
  const spliced = n => { const a = make(n); a.splice(1, n - 3); a[n - 5] = of(9); return text(a); };
  const sized = n => { const a = new Array(n); a[1] = of(1); a[n + 3] = of(9); return text(a); };
  const steps = n => { const a = []; for (let i = 0; i < n; i++) a[i + (i > 4)] = of(i); return text(a); };
  const ends = n => { const a = []; for (let i = 0; i < n; i++) { a[a.length] = of(i); if (i % 4 === 3) a.length -= 2; } a.length += 2; return text(a); };
  const taken = n => { const a = make(n); let s = ''; for (let i = 0; i < n; i++) { const x = i % 2 ? a.pop() : a.shift(); s += (x === undefined) + ' '; if (i === 1) a.length = 2; } return s + text(a); };
  check('halves popped', popped(five + 5), '7: 0 0.5 _ _ _ 4.5 0.5');
  check('halves shifted', shifted(five + 5), '7: 4 4.5 _ _ _ 4.5 0.5');
  check('halves sliced', sliced(five * 7 + 1), '4: 17 17.5 _ 4.5');
  check('halves cut', cut(five + 5), '6: 0 0.5 _ _ _ 0.5');
  check('halves spliced', spliced(five + 5), '6: 0 4 4.5 _ _ 4.5');
  check('halves sized', sized(five), '9: _ 0.5 _ _ _ _ _ _ 4.5');
  check('halves steps', steps(five + 5), '11: 0 0.5 1 1.5 2 _ 2.5 3 3.5 4 4.5');
  check('halves ends', ends(five + 5), '8: 0 0.5 2 2.5 4 4.5 _ _');
  check('halves taken', taken(five + 1), 'false false false false true true 0:');
}

// booleans
{
  const of = i => (i & 1) === one;
  const make = n => { const a = []; for (let i = 0; i < n; i++) a.push(of(i)); return a; };
  const text = a => { let s = a.length + ':'; for (let i = 0; i < a.length; i++) s += i in a ? ' ' + a[i] : ' _'; return s; };
  const popped = n => { const a = make(n); while (a.length > 2) a.pop(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const shifted = n => { const a = make(n); while (a.length > 2) a.shift(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const sliced = n => { const a = make(n).slice(); a.shift(); a[n] = of(9); return text(a.slice(n - 3)); };
  const cut = n => { const a = make(n); a.length = 2; a.length = n - 5; a.push(of(1)); return text(a); };
  const spliced = n => { const a = make(n); a.splice(1, n - 3); a[n - 5] = of(9); return text(a); };
  const sized = n => { const a = new Array(n); a[1] = of(1); a[n + 3] = of(9); return text(a); };
  const steps = n => { const a = []; for (let i = 0; i < n; i++) a[i + (i > 4)] = of(i); return text(a); };
  const ends = n => { const a = []; for (let i = 0; i < n; i++) { a[a.length] = of(i); if (i % 4 === 3) a.length -= 2; } a.length += 2; return text(a); };
  const taken = n => { const a = make(n); let s = ''; for (let i = 0; i < n; i++) { const x = i % 2 ? a.pop() : a.shift(); s += (x === undefined) + ' '; if (i === 1) a.length = 2; } return s + text(a); };
  check('flags popped', popped(five + 5), '7: false true _ _ _ true true');
  check('flags shifted', shifted(five + 5), '7: false true _ _ _ true true');
  check('flags sliced', sliced(five * 7 + 1), '4: false true _ true');
  check('flags cut', cut(five + 5), '6: false true _ _ _ true');
  check('flags spliced', spliced(five + 5), '6: false false true _ _ true');
  check('flags sized', sized(five), '9: _ true _ _ _ _ _ _ true');
  check('flags steps', steps(five + 5), '11: false true false true false _ true false true false true');
  check('flags ends', ends(five + 5), '8: false true false true false true _ _');
  check('flags taken', taken(five + 1), 'false false false false true true 0:');
}

// texts
{
  const of = i => 't' + i * five;
  const make = n => { const a = []; for (let i = 0; i < n; i++) a.push(of(i)); return a; };
  const text = a => { let s = a.length + ':'; for (let i = 0; i < a.length; i++) s += i in a ? ' ' + a[i] : ' _'; return s; };
  const popped = n => { const a = make(n); while (a.length > 2) a.pop(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const shifted = n => { const a = make(n); while (a.length > 2) a.shift(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const sliced = n => { const a = make(n).slice(); a.shift(); a[n] = of(9); return text(a.slice(n - 3)); };
  const cut = n => { const a = make(n); a.length = 2; a.length = n - 5; a.push(of(1)); return text(a); };
  const spliced = n => { const a = make(n); a.splice(1, n - 3); a[n - 5] = of(9); return text(a); };
  const sized = n => { const a = new Array(n); a[1] = of(1); a[n + 3] = of(9); return text(a); };
  const steps = n => { const a = []; for (let i = 0; i < n; i++) a[i + (i > 4)] = of(i); return text(a); };
  const ends = n => { const a = []; for (let i = 0; i < n; i++) { a[a.length] = of(i); if (i % 4 === 3) a.length -= 2; } a.length += 2; return text(a); };
  const taken = n => { const a = make(n); let s = ''; for (let i = 0; i < n; i++) { const x = i % 2 ? a.pop() : a.shift(); s += (x === undefined) + ' '; if (i === 1) a.length = 2; } return s + text(a); };
  check('texts popped', popped(five + 5), '7: t0 t5 _ _ _ t45 t5');
  check('texts shifted', shifted(five + 5), '7: t40 t45 _ _ _ t45 t5');
  check('texts sliced', sliced(five * 7 + 1), '4: t170 t175 _ t45');
  check('texts cut', cut(five + 5), '6: t0 t5 _ _ _ t5');
  check('texts spliced', spliced(five + 5), '6: t0 t40 t45 _ _ t45');
  check('texts sized', sized(five), '9: _ t5 _ _ _ _ _ _ t45');
  check('texts steps', steps(five + 5), '11: t0 t5 t10 t15 t20 _ t25 t30 t35 t40 t45');
  check('texts ends', ends(five + 5), '8: t0 t5 t20 t25 t40 t45 _ _');
  check('texts taken', taken(five + 1), 'false false false false true true 0:');
}

// objects
{
  const of = i => ({ n: i * five });
  const make = n => { const a = []; for (let i = 0; i < n; i++) a.push(of(i)); return a; };
  const text = a => { let s = a.length + ':'; for (let i = 0; i < a.length; i++) s += i in a ? ' ' + (a[i] ? a[i].n : a[i]) : ' _'; return s; };
  const popped = n => { const a = make(n); while (a.length > 2) a.pop(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const shifted = n => { const a = make(n); while (a.length > 2) a.shift(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const sliced = n => { const a = make(n).slice(); a.shift(); a[n] = of(9); return text(a.slice(n - 3)); };
  const cut = n => { const a = make(n); a.length = 2; a.length = n - 5; a.push(of(1)); return text(a); };
  const spliced = n => { const a = make(n); a.splice(1, n - 3); a[n - 5] = of(9); return text(a); };
  const sized = n => { const a = new Array(n); a[1] = of(1); a[n + 3] = of(9); return text(a); };
  const steps = n => { const a = []; for (let i = 0; i < n; i++) a[i + (i > 4)] = of(i); return text(a); };
  const ends = n => { const a = []; for (let i = 0; i < n; i++) { a[a.length] = of(i); if (i % 4 === 3) a.length -= 2; } a.length += 2; return text(a); };
  const taken = n => { const a = make(n); let s = ''; for (let i = 0; i < n; i++) { const x = i % 2 ? a.pop() : a.shift(); s += (x === undefined) + ' '; if (i === 1) a.length = 2; } return s + text(a); };
  check('objects popped', popped(five + 5), '7: 0 5 _ _ _ 45 5');
  check('objects shifted', shifted(five + 5), '7: 40 45 _ _ _ 45 5');
  check('objects sliced', sliced(five * 7 + 1), '4: 170 175 _ 45');
  check('objects cut', cut(five + 5), '6: 0 5 _ _ _ 5');
  check('objects spliced', spliced(five + 5), '6: 0 40 45 _ _ 45');
  check('objects sized', sized(five), '9: _ 5 _ _ _ _ _ _ 45');
  check('objects steps', steps(five + 5), '11: 0 5 10 15 20 _ 25 30 35 40 45');
  check('objects ends', ends(five + 5), '8: 0 5 20 25 40 45 _ _');
  check('objects taken', taken(five + 1), 'false false false false true true 0:');
}

// anything
{
  const of = i => i % 3 ? i * half : i % 2 ? 't' + i : null;
  const make = n => { const a = []; for (let i = 0; i < n; i++) a.push(of(i)); return a; };
  const text = a => { let s = a.length + ':'; for (let i = 0; i < a.length; i++) s += i in a ? ' ' + a[i] : ' _'; return s; };
  const popped = n => { const a = make(n); while (a.length > 2) a.pop(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const shifted = n => { const a = make(n); while (a.length > 2) a.shift(); a[n - 5] = of(9); a.push(of(1)); return text(a); };
  const sliced = n => { const a = make(n).slice(); a.shift(); a[n] = of(9); return text(a.slice(n - 3)); };
  const cut = n => { const a = make(n); a.length = 2; a.length = n - 5; a.push(of(1)); return text(a); };
  const spliced = n => { const a = make(n); a.splice(1, n - 3); a[n - 5] = of(9); return text(a); };
  const sized = n => { const a = new Array(n); a[1] = of(1); a[n + 3] = of(9); return text(a); };
  const steps = n => { const a = []; for (let i = 0; i < n; i++) a[i + (i > 4)] = of(i); return text(a); };
  const ends = n => { const a = []; for (let i = 0; i < n; i++) { a[a.length] = of(i); if (i % 4 === 3) a.length -= 2; } a.length += 2; return text(a); };
  const taken = n => { const a = make(n); let s = ''; for (let i = 0; i < n; i++) { const x = i % 2 ? a.pop() : a.shift(); s += (x === undefined) + ' '; if (i === 1) a.length = 2; } return s + text(a); };
  check('mixed popped', popped(five + 5), '7: null 0.5 _ _ _ t9 0.5');
  check('mixed shifted', shifted(five + 5), '7: 4 t9 _ _ _ t9 0.5');
  check('mixed sliced', sliced(five * 7 + 1), '4: 17 17.5 _ t9');
  check('mixed cut', cut(five + 5), '6: null 0.5 _ _ _ 0.5');
  check('mixed spliced', spliced(five + 5), '6: null 4 t9 _ _ t9');
  check('mixed sized', sized(five), '9: _ 0.5 _ _ _ _ _ _ t9');
  check('mixed steps', steps(five + 5), '11: null 0.5 1 t3 2 _ 2.5 null 3.5 4 t9');
  check('mixed ends', ends(five + 5), '8: null 0.5 2 2.5 4 t9 _ _');
  check('mixed taken', taken(five + 1), 'false false false false true true 0:');
}

// whole numbers that are only pushed, taken until none are left and further
{
  const make = n => { const a = []; for (let i = 0; i < n; i++) a.push(i * five); return a; };
  const text = a => { let s = 0; for (let i = 0; i < a.length; i++) s = s * 3 + a[i]; return a.length + ': ' + s; };
  const last = n => { const a = make(n); let s = 0, t = 0; for (let i = 0; i < n + 2; i++) { if (i === n) t = s; s = s * 3 + a.pop(); } a.push(one); return t + ' ' + s + ' ' + text(a); };
  const first = n => { const a = make(n); let s = 0, t = 0; for (let i = 0; i < n + 2; i++) { if (i === n) t = s; s = s * 3 + a.shift(); } a.push(one); return t + ' ' + s + ' ' + text(a); };
  const between = n => { const a = make(n); let s = 0; for (let i = 0; i < n * 9; i++) { a.push(i, i + 1); s = s * 3 + a.pop() & 65535; } return s + ' ' + text(a); };
  check('last', last(five + 5), '1254795 NaN 1: 1');
  check('first', first(five + 5), '73785 NaN 1: 1');
  check('between', between(five), '359 50: 8.574892630763792e+23');
}

// loops that start over in the same list
{
  const again = n => {
    const a = [];
    let s = 0;
    for (let k = 0; k < 3; k++) {
      a.length = k;
      for (let i = k; i < n * 4; i++) a[i] = i * k;
      for (let i = 0; i < a.length; i++) s = s * 3 + a[i] & 65535;
    }
    return a.length + ' ' + s;
  };
  const doubles = n => {
    const a = [], b = [];
    for (let i = 0; i < n * 4; i++) { a[i] = i * half; b[a.length] = a[i] * half; }
    let s = 0;
    for (let i = 0; i < b.length; i++) s += b[i] === undefined ? 1000 : b[i];
    return a.length + ' ' + b.length + ' ' + s;
  };
  const gap = n => {
    const a = [];
    let s = 0;
    for (let i = 0; i < n; i++) a.push(i * five);
    a[n + 2] = 7;
    for (let i = 0; i < a.length; i++) s = s * 3 + a[i] & 65535;
    return a.length + ' ' + s;
  };
  const turns = n => {
    const a = [], b = [], c = [];
    for (let i = 0; i < n * 40; i++) { a.push(i); b.push(-i); c.push(i * half); }
    let s = 0;
    for (let i = 0; i < n * 40; i++) s = s * 3 + a[i] - b[i] + c[i] & 65535;
    return s;
  };
  check('again', again(five), '20 23525');
  check('doubles', doubles(five), '20 21 1047.5');
  check('gap', gap(five), '8 7');
  check('turns', String(turns(five)), '57952');
}
