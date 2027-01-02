import { Late, Shape } from './shapes.mjs';

export const replaceArea = f => { Shape.prototype.area = f; };
export const replaceLate = f => { Late.prototype.area = f; };
export const removeLate = () => delete Late.prototype.area;
export const area = Shape.prototype.area;
