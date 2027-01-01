// The collector takes every word on the stack for an address, numbers as well. A number that hits a node which has
// left a queue keeps every node after it, so usual numbers must not be the addresses of blocks.
const room = 100000, rounds = 3000000;
let head = null, tail = null, length = 0;
const push = value => {
  const node = { value, next: null };
  if (tail === null) head = node;
    else tail.next = node;
  tail = node;
  length++;
};
const shift = () => {
  const first = head;
  head = first.next;
  // the first rounds take slow paths, which may leave real pointers behind on the stack. Those are another matter
  if (first.value < 1000) first.next = null;
  length--;
  return first.value;
};

let used = 0, sum = 0;
for (let i = 0; i < rounds; i++) {
  push(i);
  if (length > room) sum += shift();
  if (i % 250000 === 0) used = Math.max(used, process.memoryUsage().heapTotal);
}
while (length > 0) sum += shift();

if (sum !== rounds * (rounds - 1) / 2) throw new Error('the queue lost something: ' + sum);
// 3 MB are in use at a time, everything that went through takes 90 MB. Node collects later
if (used > 60 * 1024 * 1024 && !process.argv[0].endsWith('/node')) throw new Error('a queue of 3 MB used ' + Math.round(used / 1048576) + ' MB');
