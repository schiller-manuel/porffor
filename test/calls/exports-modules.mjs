// CommonJS files of their own whose exports become variables
import { Item, total, settings } from './modules/exports/index.cjs';
import shapes from './modules/exports/index.cjs';
import { average } from './modules/exports/totals.cjs';
import * as items from './modules/exports/item.cjs';
import left, { late } from './modules/exports/left.cjs';

const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got} instead of ${want}`); };

const list = [ new Item(1), new Item(2) ];
same('total', total(list), 4.5);
same('average', average(list), 2.25);
same('one class', [ shapes.default === Item, items.Item === Item, Item.name ].join(), 'true,true,Item');
settings.tax = 1;
same('settings of all', [ total(list), shapes.settings.tax, settings === shapes.settings ].join(), '6,1,true');
settings.digits = 0;
same('its own this', list[0].full.call({ price: 1.26 }), 3);
same('names', Object.keys(shapes).join(), 'Item,total,settings,default');
same('circle', [ late, left.now() ].join(' '), 'left,undefined,undefined left,left,undefined,undefined');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
