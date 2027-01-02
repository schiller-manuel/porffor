// methods of texts on values nothing is known of, which are mostly texts
const zero = process.argv.length > 90 ? 1 : 0;
const values = JSON.parse(zero ? '[1]' : '["  one two ","k=v",["b","k"],{"length":2,"0":"q"},null,7,"\\u0161 a1b22\\u4e00",""]');
// objects of the program with methods of these names
const own = { repeat: n => 'r' + n, at: i => i + .5, startsWith: x => x, toUpperCase: () => null, substr: (a, b) => [ a, b ] };
values.push(own, new String(' K '), Object.create(String.prototype, { toString: { value: () => 'own k' } }), undefined);
const n = JSON.parse(zero ? '[1]' : '[1,"2",-3,null,1.7,"k"]');

const said = r => typeof r === 'number' ? Object.is(r, -0) ? '-0' : String(r) : r === undefined ? 'undefined' : JSON.stringify(r);
const all = f => values.map(x => { try { return said(f(x)); } catch (e) { return e instanceof TypeError ? '!' : String(e); } }).join(' ');
let count = 0;
// more than once, for what call sites remember
const is = (f, expected) => {
  count++;
  for (let i = 0; i < 2; i++) { const got = all(f); if (got !== expected) throw new Error(`check ${count}: got ${got}, expected ${expected}`); }
};

is(x => x.trim(), '"one two" "k=v" ! ! ! ! "š a1b22一" "" ! "K" "own k" !');
is(x => x.trimStart(), '"one two " "k=v" ! ! ! ! "š a1b22一" "" ! "K " "own k" !');
is(x => x.trimEnd(), '"  one two" "k=v" ! ! ! ! "š a1b22一" "" ! " K" "own k" !');
is(x => x.charCodeAt(1), '32 61 ! ! ! ! 32 NaN ! 75 119 !');
is(x => x.charCodeAt(n[1]), '111 118 ! ! ! ! 97 NaN ! 32 110 !');
is(x => x.charAt(n[0]), '" " "=" ! ! ! ! " " "" ! "K" "w" !');
is(x => x.codePointAt(0), '32 107 ! ! ! ! 353 undefined ! 32 111 !');
is(x => x.at(-1), '" " "v" "k" ! ! ! "一" undefined -0.5 " " "k" !');
is(x => x.at(n[2]), '"w" "k" undefined ! ! ! "2" undefined -2.5 " " "n" !');
is(x => x.slice(1, -1), '" one two" "=" [] ! ! ! " a1b22" "" ! "K" "wn " !');
is(x => x.slice(n[0], n[2]), '" one t" "" [] ! ! ! " a1b" "" ! "" "w" !');
is(x => x.substring(3, 1), '" o" "=v" ! ! ! ! " a" "" ! "K " "wn" !');
is(x => x.substr(-3, 2), '"wo" "k=" ! ! ! ! "22" "" [-3,2] " K" "n " !');
is(x => x.toUpperCase(), '"  ONE TWO " "K=V" ! ! ! ! "Š A1B22一" "" null " K " "OWN K" !');
is(x => x.toLowerCase(), '"  one two " "k=v" ! ! ! ! "š a1b22一" "" ! " k " "own k" !');
is(x => x.padStart(6, '.'), '"  one two " "...k=v" ! ! ! ! "š a1b22一" "......" ! "... K " ".own k" !');
is(x => x.padEnd(n[1] * 3), '"  one two " "k=v   " ! ! ! ! "š a1b22一" "      " ! " K    " "own k " !');
is(x => x.repeat(2), '"  one two   one two " "k=vk=v" ! ! ! ! "š a1b22一š a1b22一" "" "r2" " K  K " "own kown k" !');
is(x => x.startsWith('k'), 'false true ! ! ! ! false false "k" false false !');
is(x => x.endsWith('v'), 'false true ! ! ! ! false false ! false false !');
is(x => x.includes('k'), 'false true true ! ! ! false false ! false true !');
is(x => x.includes(n[5]), 'false true true ! ! ! false false ! false true !');
is(x => x.indexOf('k'), '-1 0 1 ! ! ! -1 -1 ! -1 4 !');
is(x => x.indexOf('k') + 1, '0 1 2 ! ! ! 0 0 ! 0 5 !');
is(x => x.lastIndexOf('k'), '-1 0 1 ! ! ! -1 -1 ! -1 4 !');
is(x => x.localeCompare('k'), '-1 1 ! ! ! ! 1 -1 ! -1 1 !');
is(x => x.search(/\d/), '-1 -1 ! ! ! ! 3 -1 ! -1 -1 !');
is(x => x.split(' '), '["","","one","two",""] ["k=v"] ! ! ! ! ["š","a1b22一"] [""] ! ["","K",""] ["own","k"] !');
is(x => x.split(' ').length, '5 1 ! ! ! ! 2 1 ! 3 2 !');
is(x => x.split(/[ =]/, 2), '["",""] ["k","v"] ! ! ! ! ["š","a1b22一"] [""] ! ["","K"] ["own","k"] !');
is(x => x.match(/(\w)=?(\d)?/), '["o","o",null] ["k=","k",null] ! ! ! ! ["a1","a","1"] null ! ["K","K",null] ["o","o",null] !');
is(x => x.match(/(\w)=?(\d)?/)?.index, '2 0 ! ! ! ! 2 undefined ! 1 0 !');
is(x => x.match(/\w+/g), '["one","two"] ["k","v"] ! ! ! ! ["a1b22"] null ! ["K"] ["own","k"] !');
is(x => x.match(n[5]), 'null ["k"] ! ! ! ! null null ! null ["k"] !');
is(x => x.replace('o', '0'), '"  0ne two " "k=v" ! ! ! ! "š a1b22一" "" ! " K " "0wn k" !');
is(x => x.replace(/[a-z]/g, '<$&>'), '"  <o><n><e> <t><w><o> " "<k>=<v>" ! ! ! ! "š <a>1<b>22一" "" ! " K " "<o><w><n> <k>" !');
is(x => x.replace(/[a-z]/g, (m, at) => m + at), '"  o2n3e4 t6w7o8 " "k0=v2" ! ! ! ! "š a21b422一" "" ! " K " "o0w1n2 k4" !');
is(x => x.replaceAll(' ', '_'), '"__one_two_" "k=v" ! ! ! ! "š_a1b22一" "" ! "_K_" "own_k" !');

// a value that's a text only at first
const sum = x => { let r = 0; for (let i = 0; i < x.length; i++) { r += x.charCodeAt(i) * (i + 1); if (i === 2) x = values[1 - zero]; } return r; };
is(x => x == null || typeof x === 'object' ? 0 : sum(x), '429 583 0 0 0 0 708 0 0 0 0 0');
// and one that becomes an object
const code = x => { let r = 0; for (let i = 0; i < 3; i++) { r += x.charCodeAt(i); if (i === n[0]) x = values[9 - zero]; } return r; };
is(code, '96 200 ! ! ! ! 417 NaN ! 139 262 !');
console.log('ok');
