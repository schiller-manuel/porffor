'use strict';
module.exports = {
  tax: 0.5,
  digits: 1,
  round(x) { return Number(x.toFixed(this.digits)); }
};
