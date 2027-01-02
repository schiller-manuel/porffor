// keys only known at runtime find names like NaN, -1 and undefined where everything inherits from
Array.prototype[-1] = 'below'; Object.prototype.NaN = 'NaN of all';
let bad = '';
const check = (name, got, want) => { if (got !== want) bad += `${name}: ${got} instead of ${want}\n`; };
const P = JSON.parse('[ 0.5, 7, -1, 0 ]'), far = P[1] | 0, no = P[0] > 1, yes = P[0] < 1;
const own = []; for (let i = 0; i < 4; i++) own.push(+P[i]);
const nan = own[0] - own[far];

{
  const l = [ 1, 2 ], get = k => l[k], whole = k => l[k | 0];
  check('lists', `${get(own[2])} ${get(own[3])} ${get(own[0])}, ${whole(own[2])} ${whole(own[3])} ${whole(own[1])}`, 'below 1 undefined, below 1 undefined');
}
{
  const t = { a: 1 }, get = k => t[k];
  check('objects', `${get(nan)} ${get(own[2])} ${get(own[0])}`, 'NaN of all undefined undefined');
}
Object.prototype.undefined = 'none';
{
  const l = [ 1, 2 ], t = { a: 1 };
  const get = b => { const k = b ? own[far] : own[3]; return l[k]; }, of = b => { const k = b ? own[far] : own[0]; return t[k]; };
  check('undefined', `${get(yes)} ${get(no)}, ${of(yes)} ${of(no)}`, 'none 1, none undefined');
}
{
  const l = [ 1, 2 ], t = { a: 1 }, get = k => l[k], of = k => t[k];
  const put = x => { Array.prototype[-2] = x; Object.prototype['-Infinity'] = x; };
  const before = `${get(own[2] - 1)} ${of(-1 / own[3])}`;
  put('late' + own[1]);
  check('put there later', `${before}, ${get(own[2] - 1)} ${get(own[3])} ${of(-1 / own[3])} ${of(own[0])}`, 'undefined undefined, late7 1 late7 undefined');
}

if (bad) throw new Error(bad);
