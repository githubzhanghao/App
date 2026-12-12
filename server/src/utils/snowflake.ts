/** Simple Twitter-style snowflake (BIGINT as string in JS). */
let seq = 0;
let lastMs = 0n;
const EPOCH = 1_700_000_000_000n;
const WORKER = 1n;

export function snowflakeId(): string {
  let now = BigInt(Date.now());
  if (now === lastMs) {
    seq = (seq + 1) & 0xfff;
    if (seq === 0) {
      while (BigInt(Date.now()) <= now) {
        /* wait next ms */
      }
      now = BigInt(Date.now());
    }
  } else {
    seq = 0;
    lastMs = now;
  }
  const id = ((now - EPOCH) << 22n) | (WORKER << 12n) | BigInt(seq);
  return id.toString();
}
