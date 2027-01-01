import { list as numbers } from './callbacks-a.mjs';
export const list = { map: f => 'mapped ' + f(7) };
const y = 1, x = 0;
export const results = [ numbers.map(x => x + y), list.map(() => x + y), numbers.every(n => n > x) ];
export const use = list => { const parts = []; list.forEach(x => parts.push(x)); return [ ...parts ].reduce((a, x) => a + '-' + x); };
