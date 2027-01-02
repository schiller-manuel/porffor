import { Config as Other } from './flat-b.mjs';
const thrown = fn => {
  try { return fn(); } catch (e) { return e.name; }
};
export const early = [ thrown(() => Hidden.a), typeof Other.missing ];
export const Config = { name: 'a', count: 0, next() { return ++Config.count; } };
export const levels = { LOW: 1 };
levels.HIGH = levels.LOW + 1;
export function Counter() { this.n = Counter.step * ++Counter.made; }
Counter.made = 0;
Counter.step = 1;
const Hidden = { a: 1, text: 'a', f() { return Hidden.text; } };
var Var = { a: Hidden.f() };
export const Later = {};
export const setLater = () => { Later.f = () => 'later'; };
export const texts = [ Var.a, typeof Hidden.f, typeof Var.b ];
