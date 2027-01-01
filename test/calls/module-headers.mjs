// CommonJS modules find out how they're loaded in many ways
import factory from './modules/headers/factory.cjs';
import given from './modules/headers/given.cjs';
import parameter from './modules/headers/parameter.cjs';
import kept from './modules/headers/kept.cjs';
import bundle from './modules/headers/bundle.cjs';
import asked from './modules/headers/asked.cjs';
import own from './modules/headers/own.cjs';

const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got} instead of ${want}`); };
const [ x ] = JSON.parse('[ 20 ]');

same('a factory with what it requires', factory.next(x), 41);
same('a factory given the exports', given.next(x), 42);
same('a module as a parameter', parameter(x).next(), 60);
same('a module in a variable', [ kept.next(x), kept.same, kept._ === kept ].join(), '24,true,true');
same('a bundle with modules of its own', [ bundle.next(x), bundle.id, bundle.self, bundle.hot ].join(), '25,0,true,undefined');
same('conditions', JSON.stringify(asked), '{"kinds":"object,function,object,undefined","and":1,"either":true}');
same('require in a condition', asked.next(x), 46);
same('a variable named module', [ own.next(x), own.kind, own.inner ].join(), '27,object,stringundefined');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
