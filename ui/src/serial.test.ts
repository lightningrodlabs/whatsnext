import { describe, expect, it } from 'vitest';
import { serialByKey } from './serial';

/** A task that ends only when `finish` is called. */
function task(log: string[], name: string) {
  let finish!: () => void;
  const done = new Promise<void>((resolve) => (finish = resolve));
  const run = async () => {
    log.push(`${name} start`);
    await done;
    log.push(`${name} end`);
  };
  return { run, finish };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('serialByKey', () => {
  it('starts the second task of a key only after the first one ends, and drops neither', async () => {
    const log: string[] = [];
    const run = serialByKey();
    const first = task(log, 'first');
    const second = task(log, 'second');
    void run('row', first.run);
    const queued = run('row', second.run);
    await tick();
    expect(log).toEqual(['first start']);
    first.finish();
    await tick();
    expect(log).toEqual(['first start', 'first end', 'second start']);
    second.finish();
    await queued;
    expect(log).toEqual(['first start', 'first end', 'second start', 'second end']);
  });

  it('runs tasks of different keys at the same time', async () => {
    const log: string[] = [];
    const run = serialByKey();
    const a = task(log, 'a');
    const b = task(log, 'b');
    void run('row a', a.run);
    void run('row b', b.run);
    await tick();
    expect(log).toEqual(['a start', 'b start']);
    a.finish();
    b.finish();
  });

  it('runs the next task after one that failed, and reports the failure to its caller', async () => {
    const log: string[] = [];
    const run = serialByKey();
    const failed = run('row', async () => {
      throw new Error('chain head moved');
    });
    const next = run('row', async () => {
      log.push('next ran');
    });
    await expect(failed).rejects.toThrow('chain head moved');
    await next;
    expect(log).toEqual(['next ran']);
  });
});
