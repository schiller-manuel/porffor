// raw c reads params as jsvals, locals as f64s only when their function writes nothing but numbers
const got = [];
function param(x) { let y = 0; Porffor.c`${y} = porf_jv_val(${x}) * 2;`; return y; }
got.push(param(2), param(3));

function id(x) { return x; }
function local(c) {
  let a = id(1), b = c ? 1 : 2, d = 0;
  Porffor.c`${d} = porf_jv_val(${a}) + porf_jv_val(${b});`;
  return d;
}
got.push(local(true), local(false));

if (got.join() !== '4,6,2,3') throw new Error('got ' + got);