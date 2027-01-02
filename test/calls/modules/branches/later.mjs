const no = Math.min(0, 1);
if (no) var skipped = { a: 1 };
export { skipped };
export const read = () => [ typeof skipped, skipped?.a, skipped === undefined ].join();
