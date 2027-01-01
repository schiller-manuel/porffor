// CommonJS modules using more of their module object than its exports
import taken from './modules/taken.cjs';
import headers from '../calls/modules/headers/factory.cjs';
import kept from '../calls/modules/headers/kept.cjs';

const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got} instead of ${want}`); };

for (const name of [ 'parameter', 'arguments', 'rest', 'made', 'called', 'assigned', 'returned', 'either', 'comma', 'thrown', 'method', 'tag', 'key' ]) same(name, taken[name], 'taken.cjs');
same('pattern', taken.pattern, 'string');
same('default', taken.default, 'string');
same('kinds', taken.kinds, 'object,function,function');
same('modules beside it', [ headers.next(20), kept.next(20), kept.same ].join(), '41,24,true');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
