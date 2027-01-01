import { part, Bytes } from './shapes.js';

export const own = new Bytes([ 1, 2, 3, 4, 5 ]);
export const inner = x => x.subarray(1).subarray(1);
export const same = x => part(x, 1).constructor === x.subarray(1).constructor;
export const shadow = x => { x.set = () => 'mine'; x.note = 'own'; return x; };
export const callSet = (x, y) => x.set(y);
export const readSize = x => x.byteLength;
