// nothing but reads on arrays here, so only they can notice when their prototypes change
const tag = o => o.$$tag;
const bare = [ 1 ], own = [ 1 ];
own.more = 1;
const check = (want, step) => {
  for (let i = 0; i < 3; i++) if (tag(bare) !== want || tag(own) !== want) throw new Error(step);
};

check(undefined, 'absent');
Object.prototype.$$tag = 1;
check(1, 'on Object.prototype');
Array.prototype.$$tag = 2;
check(2, 'on Array.prototype');
Array.prototype.$$tag = 3;
check(3, 'another value');
for (const key of 'abcdefghijklmnopqrstuvwxyz') Array.prototype[key] = key;
Array.prototype.$$tag = 4;
check(4, 'moved by other keys');
delete Array.prototype.$$tag;
check(1, 'gone from Array.prototype');
Object.setPrototypeOf(Array.prototype, null);
check(undefined, 'without Object.prototype');
Object.setPrototypeOf(Array.prototype, Object.prototype);
check(1, 'with it again');
delete Object.prototype.$$tag;
check(undefined, 'gone from Object.prototype');
Object.defineProperty(Array.prototype, '$$tag', { get() { return this.length; } });
check(1, 'a getter');
console.log('ok');
