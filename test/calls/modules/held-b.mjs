import { old, declared, isEven } from './held-a.mjs';
const mine = () => 'b';
export default () => mine();
export const isOdd = n => n === 0 ? false : isEven(n - 1);
const tried = f => { try { return f(); } catch (e) { return e.constructor.name; } };
export const early = [ tried(() => old(1, 2)), tried(() => declared()) ];
