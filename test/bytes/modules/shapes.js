// a module of its own for modules.js: calls here and there have to agree on what copies of a view are
export const part = (x, from, to) => x.subarray(from, to);
export const copy = (x, from, to) => x.slice(from, to);
export const size = x => x.byteLength;
export const put = (x, y, at) => { x.set(y, at); return x.join(); };

export class Bytes extends Uint8Array {
  get last() { return this[this.length - 1]; }
}
export const change = value => { Uint8Array.prototype.constructor = value; };
