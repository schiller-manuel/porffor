import { Shape } from './shapes.mjs';

export const early = (o, k) => o.area(k);
export const late = o => o.area(o.id) + o.twice(o.id);
export const local = new Shape(9);
// not a method of the classes, but of the same name
export const other = { area: k => 'other' + k, twice: k => 'twice' + k, id: 0 };
