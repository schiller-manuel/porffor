// the other half of key-modules.js
export const get = (o, k) => o[k];
export const has = (o, k) => k in o;
export const set = (o, k, v) => { o[k] = v; };
export const label = o => o.label;
export const kind = x => x.constructor;
export class Table extends Map { label = 'table'; first() { return this.keys().next().value; } }
export const base = { get source() { return 'from the base'; } };
export const names = [ 'name', 'length', 'source', 'constructor', 'label' ];
export const change = (p, k, v) => {
  if (v === undefined) delete p[k];
    else Object.defineProperty(p, k, { value: v, configurable: true, writable: true });
};
