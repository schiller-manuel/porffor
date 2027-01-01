// CommonJS modules run where they're required first, and only if they are
import './modules/order/start.mjs';
import { done, a, b, mode } from './modules/order/main.cjs';
import { name } from './modules/order/after.mjs';

const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got} instead of ${want}`); };
same('order', globalThis.ran.join('; '), 'start.mjs; main; first.cjs; first is first; two.cjs; two is two; three.cjs; a.cjs; between; b.cjs; c.cjs; c; d.cjs; c,c,d; before late; late.cjs; latelate; early.cjs; early is early; true; throws.cjs; caught no such luck; throws.cjs; 2throws; 3throws; loop.cjs; 1loop; 2loop; mode; outer.cjs; shared.cjs; inner.cjs with shared; outer has only before; outer ends; outer has before,inner,shared; end; after.mjs with shared');
same('exports', [ done, a, b, typeof mode, name ].join(), 'end,a,b,string,after');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
