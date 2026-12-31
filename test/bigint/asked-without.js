// a program that has none can still ask for them
const late = process.argv.length > 1, text = v => {
  switch (typeof v) {
    case 'bigint': return `big ${v}n`;
    case 'number': return `number ${v}`;
  }
  return typeof v === 'bigint' && v > 2 ** 32 ? `${v}` : String(v);
};
const kinds = v => [ 'bigint', 'string', 'number' ].filter(x => typeof v === x).join();
const values = late ? JSON.parse('[1,"a",null,[2],{"b":3}]') : [];
let r = '';
for (const v of values) r += `${text(v)} ${kinds(v)};`;
if (r !== 'number 1 number;a string;null ;2 ;[object Object] ;') throw new Error(r);
const add = v => typeof v === 'bigint' ? v + v : typeof v === 'bigint' || v;
if (add(values[0]) !== 1 || add(values[1]) !== 'a') throw new Error('add');
