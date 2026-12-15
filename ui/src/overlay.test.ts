import { describe, expect, it } from 'vitest';
import { mergeByHash, mergeVersioned, PROVISIONAL_MS, putVersioned, type Provisional } from './overlay';
import type { Versioned } from './types';

const v = (originalHash: string, latestHash: string, timestamp: number, entry = latestHash): Versioned<string> => ({
  originalHash,
  latestHash,
  author: 'a',
  entry,
  timestamp,
});
const prov = (...list: Versioned<string>[]) => {
  const m = new Map<string, Provisional<Versioned<string>>>();
  for (const x of list) putVersioned(m, x, 1000);
  return m;
};

describe('mergeVersioned', () => {
  it('shows a provisional record the local store does not hold yet', () => {
    const p = prov(v('o1', 'h1', 10));
    expect(mergeVersioned([], p, 1000).map((x) => x.latestHash)).toEqual(['h1']);
    expect(p.size).toBe(1);
  });

  it('lays a newer provisional version over the local one', () => {
    const p = prov(v('o1', 'h2', 20));
    expect(mergeVersioned([v('o1', 'h1', 10)], p, 1000).map((x) => x.latestHash)).toEqual(['h2']);
  });

  it('drops a provisional record once the local store holds it', () => {
    const p = prov(v('o1', 'h2', 20));
    expect(mergeVersioned([v('o1', 'h2', 20)], p, 1000)).toHaveLength(1);
    expect(p.size).toBe(0);
  });

  it('drops a provisional record that the local store passed', () => {
    const p = prov(v('o1', 'h2', 20));
    expect(mergeVersioned([v('o1', 'h3', 30)], p, 1000).map((x) => x.latestHash)).toEqual(['h3']);
    expect(p.size).toBe(0);
  });

  it('drops a provisional record that was never confirmed in time', () => {
    const p = prov(v('o1', 'h1', 10));
    expect(mergeVersioned([], p, 1000 + PROVISIONAL_MS + 1)).toEqual([]);
    expect(p.size).toBe(0);
  });
});

describe('putVersioned', () => {
  it('keeps the newer of two versions of one original', () => {
    const p = prov(v('o1', 'h2', 20), v('o1', 'h1', 10));
    expect(p.get('o1')?.value.latestHash).toBe('h2');
  });
});

describe('mergeByHash', () => {
  it('adds provisional records that are not fetched, and drops fetched and old ones', () => {
    const fetched = new Map<string, string | null>([['a', 'A'], ['bad', null]]);
    const p = new Map<string, Provisional<string>>([
      ['a', { value: 'A', receivedAt: 1000 }],
      ['b', { value: 'B', receivedAt: 1000 }],
      ['old', { value: 'OLD', receivedAt: 0 }],
    ]);
    expect(mergeByHash(fetched, p, PROVISIONAL_MS + 500)).toEqual(['A', 'B']);
    expect([...p.keys()]).toEqual(['b']);
  });
});
