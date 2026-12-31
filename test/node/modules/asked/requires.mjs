// requires for others
import { createRequire } from 'node:module';
export const ask = createRequire(import.meta.url), tools = { ask }, give = () => ask;
export let replaced = ask;
export const replace = () => { replaced = x => 'replaced ' + x; };
export const nameOf = (ask, file) => ask(file).name;
