'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.made = exports.Item = void 0;
const settings = require('./settings.cjs');
class Item {
  constructor(price) { this.price = price; exports.made++; }
  full() { return settings.round(this.price * (1 + settings.tax)); }
}
exports.Item = Item;
exports.made = 0;
