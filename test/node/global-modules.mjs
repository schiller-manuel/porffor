// globals of node read from the global object that another module gives
import given from './modules/root.cjs';
import root, { find } from './modules/root.mjs';

const failed = [];
const has = (how, x) => { if (typeof x !== 'function') failed.push(`${how}: ${typeof x}`); };
has('exports of a CommonJS module', given.TextEncoder);
has('a default export', root.Event);
has('a function that is exported', find().structuredClone);
if (failed.length) throw new Error(failed.join('\n'));
console.log('ok');
