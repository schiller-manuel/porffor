import { name as shared } from './shared.cjs';
globalThis.ran.push('after.mjs with ' + shared);
export const name = 'after';
