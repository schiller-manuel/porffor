// everything finds the numbers Object.prototype has
const said = [], say = x => said.push(x);
const many = process.argv.length > 99 ? 3 : 2, later = x => process.argv.length > 99 ? null : x;

const numbers = [], words = [], things = [];
for (let i = 0; i < many; i++) { numbers.push(i * 2); words.push('w' + i); things.push({ i }); }
const number = (list, i) => list[i], word = (list, i) => list[i], thing = (list, i) => list[i], letter = (text, i) => text[i], any = (x, i) => x[i];
const keys = [ -1, 0, 1, 2, 4, 5, 1.5, Infinity, NaN ];
const show = () => {
  say(keys.map(k => number(numbers, k)).join());
  say(keys.map(k => word(words, k)).join());
  say(keys.map(k => typeof thing(things, k)).join());
  say(keys.map(k => letter('a' + many, k)).join());
  for (const x of [ 'ab', 5, true, { x: 1 }, () => 1, new Map(), Symbol(), 5n ]) say(keys.map(k => String(any(later(x), k)) + (any(later(x), k) === any(later(x), String(k)) ? '' : ' or ' + String(any(later(x), String(k))))).join());
  let sum = '';
  for (let i = 0; i < 6; i++) sum += numbers[i] + ' ' + words[i] + ' ' + typeof things[i] + ' ' + ('a' + many)[i] + ' ';
  say(sum + (5)[5] + true[5] + 'ab'[5] + (5)['5'] + 'ab'['5']);
};
show();
Object.prototype[5] = 'five';
String.prototype[4] = 'four';
Array.prototype[4] = 'list';
Object.prototype[-1] = 'minus';
Object.prototype[1.5] = 'half';
Object.prototype[Infinity] = 'inf';
show();
delete Object.prototype[5];
Object.assign(Object.prototype, { 5: 'assigned' });
show();
for (const k of [ 5, -1, 1.5, Infinity ]) delete Object.prototype[k];
Object.defineProperty(Object.prototype, later(5), { configurable: true, get() { 'use strict'; return typeof this; } });
show();
delete Object.prototype[5];

const want = [
  ',0,2,,,,,,',
  ',w0,w1,,,,,,',
  'undefined,object,object,undefined,undefined,undefined,undefined,undefined,undefined',
  ',a,2,,,,,,',
  'undefined,a,b,undefined,undefined,undefined,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined',
  '0 w0 object a 2 w1 object 2 undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefinedundefinedundefinedundefinedundefined',
  'minus,0,2,,list,five,half,inf,',
  'minus,w0,w1,,list,five,half,inf,',
  'string,object,object,undefined,string,string,string,string,undefined',
  'minus,a,2,,four,five,half,inf,',
  'minus,a,b,undefined,four,five,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,five,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,five,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,five,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,five,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,five,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,five,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,five,half,inf,undefined',
  '0 w0 object a 2 w1 object 2 undefined undefined undefined undefined undefined undefined undefined undefined list list string four five five string five fivefivefivefivefive',
  'minus,0,2,,list,assigned,half,inf,',
  'minus,w0,w1,,list,assigned,half,inf,',
  'string,object,object,undefined,string,string,string,string,undefined',
  'minus,a,2,,four,assigned,half,inf,',
  'minus,a,b,undefined,four,assigned,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,assigned,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,assigned,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,assigned,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,assigned,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,assigned,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,assigned,half,inf,undefined',
  'minus,undefined,undefined,undefined,undefined,assigned,half,inf,undefined',
  '0 w0 object a 2 w1 object 2 undefined undefined undefined undefined undefined undefined undefined undefined list list string four assigned assigned string assigned assignedassignedassignedassignedassigned',
  ',0,2,,list,object,,,',
  ',w0,w1,,list,object,,,',
  'undefined,object,object,undefined,string,string,undefined,undefined,undefined',
  ',a,2,,four,string,,,',
  'undefined,a,b,undefined,four,string,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,number,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,boolean,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,object,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,function,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,object,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,symbol,undefined,undefined,undefined',
  'undefined,undefined,undefined,undefined,undefined,bigint,undefined,undefined,undefined',
  '0 w0 object a 2 w1 object 2 undefined undefined undefined undefined undefined undefined undefined undefined list list string four object object string string numberbooleanstringnumberstring'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
