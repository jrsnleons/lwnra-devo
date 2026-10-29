import { describe, expect, it } from 'vitest';
import { createStatBuffer } from './statBuffer';

describe('createStatBuffer', () => {
  it('holds counts until the interval has passed, then writes them together', async () => {
    let t = 0;
    const writes: Map<string, number>[] = [];
    const add = createStatBuffer(async c => void writes.push(c), 1000, () => t);

    await add('read');
    t = 500;
    await add('read');
    await add('listen');
    expect(writes).toHaveLength(0);

    t = 1000;
    await add('read');
    expect(writes).toHaveLength(1);
    expect(Object.fromEntries(writes[0])).toEqual({ read: 3, listen: 1 });
  });

  it('does not flush on the first call after a cold start', async () => {
    const writes: unknown[] = [];
    const add = createStatBuffer(async c => void writes.push(c), 1000, () => 5000);
    await add('read');
    expect(writes).toHaveLength(0);
  });

  it('keeps the counts when a write fails and retries them on the next flush', async () => {
    let t = 0;
    let fail = true;
    const writes: Map<string, number>[] = [];
    const add = createStatBuffer(
      async c => {
        if (fail) throw new Error('db down');
        writes.push(c);
      },
      1000,
      () => t,
    );

    t = 1000;
    await expect(add('read')).rejects.toThrow('db down');
    fail = false;
    t = 2000;
    await add('read');
    expect(Object.fromEntries(writes[0])).toEqual({ read: 2 });
  });
});
