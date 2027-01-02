// like changed-methods.js with a single symbol on RegExp.prototype, which keeps it from being a dictionary
const proto = RegExp.prototype;
const re = /b/g;
const all = () => 'abcb'.replace(re, 'x') + ' ' + re.test('a') + ' ' + 'abcb'.replace(re, m => m + m);
const same = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + got + ', want ' + want);
};

const normal = 'axcx false abbcbb', none = 'abcb false abcb';
for (let round = 0; round < 3; round++) {
  same(all(), normal, 'before');

  const exec = proto.exec;
  proto.exec = () => null;
  same(all(), none, 'exec assigned');
  proto.exec = exec;
  same(all(), normal, 'exec assigned back');

  proto['added' + round] = 1;
  same(all(), normal, 'another property');
  proto.exec = function (s) { return exec.call(this, s); };
  same(all(), normal, 'exec wrapped');
  proto.exec = exec;

  const replace = proto[Symbol.replace];
  proto[Symbol.replace] = () => 'own';
  same(all(), 'own false own', 'replace assigned');
  proto[Symbol.replace] = replace;
  same(all(), normal, 'replace assigned back');

  if (round === 1) {
    Object.defineProperty(proto, 'exec', { configurable: true, get: () => () => null });
    same(all(), none, 'exec getter');
    Object.defineProperty(proto, 'exec', { configurable: true, writable: true, value: exec });
    same(all(), normal, 'exec defined back');
    delete proto[Symbol.replace];
    same('abcb'.replace(re, 'x'), 'abcb', 'replace deleted');
    proto[Symbol.replace] = replace;
    same(all(), normal, 'replace added back');
  }
}
