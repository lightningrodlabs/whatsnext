import { describe, expect, it } from 'vitest';
import { searchRounds, snippet, type Searchable } from './moss-search';

const r = (hash: string, title: string, lastModified: number, items: [string, string][] = [], description = ''): Searchable => ({
  hash,
  title,
  description,
  lastModified,
  items: items.map(([title, description]) => ({ title, description })),
});
const opts = { limit: 10, maxMatchesPerHit: 3 };

describe('snippet', () => {
  it('keeps the case of the text and cuts long text around the match', () => {
    const s = snippet(`${'a'.repeat(60)} Offline Invites ${'b'.repeat(60)}`, 'offline');
    expect(s?.match).toBe('Offline');
    expect(s?.before.startsWith('…')).toBe(true);
    expect(s?.after.endsWith('…')).toBe(true);
  });

  it('is undefined without a match', () => {
    expect(snippet('abc', 'x')).toBeUndefined();
  });
});

describe('searchRounds', () => {
  it('finds a prioritization by its title, with no matches listed', () => {
    const found = searchRounds([r('a', 'Moss MVP features', 1), r('b', 'Q1 posts', 2)], 'mvp', opts);
    expect(found).toEqual([{ hash: 'a', title: 'Moss MVP features', lastModified: 1, matches: [], matchCount: 0 }]);
  });

  it('finds a prioritization by an item title or description, one result per prioritization', () => {
    const found = searchRounds(
      [r('a', 'MVP', 1, [['Offline invites', 'Join with no network'], ['Chat', 'offline queue']])],
      'offline',
      opts,
    );
    expect(found).toHaveLength(1);
    expect(found[0].matchCount).toBe(2);
    expect(found[0].matches.map((m) => m.label)).toEqual(['Item', 'Item: Chat']);
    expect(found[0].matches[0].snippet).toEqual({ before: '', match: 'Offline', after: ' invites' });
  });

  it('finds the description of the prioritization', () => {
    expect(searchRounds([r('a', 'MVP', 1, [], 'What we build first')], 'build', opts)[0].matches[0].label).toBe('Description');
  });

  it('puts the most recent first and keeps to the limits', () => {
    const rounds = [r('a', 'x one', 1), r('b', 'x two', 3), r('c', 'x three', 2, [['x', 'x'], ['x', 'x']])];
    const found = searchRounds(rounds, 'x', { limit: 2, maxMatchesPerHit: 1 });
    expect(found.map((f) => f.hash)).toEqual(['b', 'c']);
    expect(found[1].matches).toHaveLength(1);
    expect(found[1].matchCount).toBe(4);
  });

  it('returns nothing for a blank query', () => {
    expect(searchRounds([r('a', 'x', 1)], '  ', opts)).toEqual([]);
  });
});
