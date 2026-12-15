import { describe, expect, it } from 'vitest';
import {
  cellStats,
  combined,
  effectiveScores,
  grid,
  groupWeights,
  latestScores,
  passForStage,
  progress,
  rank,
  visibleScores,
} from './aggregate';
import type { AllocationRec, ScoreRec } from './types';

function s(author: string, item: string, frame: string, value: number, pass: 1 | 2 = 1, timestamp = 0): ScoreRec {
  return {
    hash: `${author}-${item}-${frame}-${pass}-${timestamp}`,
    author,
    timestamp,
    itemHash: item,
    frameHash: frame,
    value,
    reason: '',
    pass,
  };
}

function alloc(author: string, points: Record<string, number>, timestamp = 0): AllocationRec {
  return { author, timestamp, points };
}

describe('cellStats', () => {
  it('computes n, mean, population sd and alignment', () => {
    expect(cellStats([5, 5, 5])).toEqual({ n: 3, mean: 5, sd: 0, alignment: 'aligned' });
    expect(cellStats([1, 5])).toMatchObject({ mean: 3, sd: 2, alignment: 'split' });
    expect(cellStats([3, 4, 5]).alignment).toBe('mixed');
    expect(cellStats([4])).toEqual({ n: 1, mean: 4, sd: null, alignment: 'none' });
    expect(cellStats([])).toEqual({ n: 0, mean: null, sd: null, alignment: 'none' });
  });
});

describe('latestScores', () => {
  it('keeps the latest record per author, item, frame and pass', () => {
    const older = s('a', 'i', 'f', 2, 1, 1);
    const newer = s('a', 'i', 'f', 3, 1, 2);
    expect(latestScores([newer, older])).toEqual([newer]);
    expect(latestScores([older, newer])).toEqual([newer]);
  });

  it('keeps separate records for different passes', () => {
    const p1 = s('a', 'i', 'f', 2, 1, 1);
    const p2 = s('a', 'i', 'f', 3, 2, 2);
    expect(latestScores([p1, p2])).toEqual([p1, p2]);
  });
});

describe('visibleScores', () => {
  const mine1 = s('me', 'i', 'f', 3);
  const bob1 = s('bob', 'i', 'f', 5);
  const mine2 = s('me', 'i', 'f', 4, 2);
  const bob2 = s('bob', 'i', 'f', 2, 2);
  const all = [mine1, bob1, mine2, bob2];

  it('shows nothing in collect', () => {
    expect(visibleScores(all, 'collect', 'me')).toEqual([]);
  });
  it('shows only my pass 1 in score', () => {
    expect(visibleScores(all, 'score', 'me')).toEqual([mine1]);
  });
  it('shows all pass 1 plus my pass 2 in reveal and rescore', () => {
    expect(visibleScores(all, 'reveal', 'me')).toEqual([mine1, bob1, mine2]);
    expect(visibleScores(all, 'rescore', 'me')).toEqual([mine1, bob1, mine2]);
  });
  it('shows everything in final', () => {
    expect(visibleScores(all, 'final', 'me')).toEqual(all);
  });

  it('effectiveScores prefers pass 2 per author, item and frame', () => {
    const eff = effectiveScores(all);
    expect(eff).toHaveLength(2);
    expect(eff.find((r) => r.author === 'me')!.value).toBe(4);
    expect(eff.find((r) => r.author === 'bob')!.value).toBe(2);
  });

  it('effectiveScores falls back to pass 1', () => {
    expect(effectiveScores([mine1, bob1, mine2]).find((r) => r.author === 'bob')!.value).toBe(5);
  });
});

describe('passForStage', () => {
  it('maps stages to open passes', () => {
    expect(passForStage('score')).toBe(1);
    expect(passForStage('rescore')).toBe(2);
    expect(passForStage('collect')).toBeNull();
    expect(passForStage('reveal')).toBeNull();
    expect(passForStage('final')).toBeNull();
  });
});

describe('grid', () => {
  it('ignores unlisted hashes and fills every listed cell', () => {
    const g = grid([s('a', 'i1', 'f1', 4), s('a', 'gone', 'f1', 1)], ['i1', 'i2'], ['f1', 'f2']);
    expect(g.i1.f1.mean).toBe(4);
    expect(g.i2.f2.n).toBe(0);
    expect(g.gone).toBeUndefined();
  });
});

describe('combined', () => {
  it('weights cell means over frames with scores and weight', () => {
    expect(combined({ A: cellStats([4]), B: cellStats([2]) }, { A: 75, B: 25 })).toBe(3.5);
    expect(combined({ A: cellStats([4]), B: cellStats([]) }, { A: 75, B: 25 })).toBe(4);
    expect(combined({ A: cellStats([]), B: cellStats([]) }, { A: 50, B: 50 })).toBeNull();
    expect(combined({ A: cellStats([4]) }, { A: 0 })).toBeNull();
  });
});

describe('groupWeights', () => {
  it('averages allocations and scales to 100', () => {
    expect(groupWeights([alloc('p1', { A: 60, B: 40 }), alloc('p2', { A: 20, B: 80 })], ['A', 'B'])).toEqual({ A: 40, B: 60 });
  });
  it('uses equal weights without usable points', () => {
    expect(groupWeights([], ['A', 'B'])).toEqual({ A: 50, B: 50 });
    expect(groupWeights([alloc('p1', { A: 0, B: 0 })], ['A', 'B'])).toEqual({ A: 50, B: 50 });
  });
  it('ignores points on trashed frames', () => {
    expect(groupWeights([alloc('p1', { A: 50, C: 50 })], ['A', 'B'])).toEqual({ A: 100, B: 0 });
  });
  it('scales allocations that sum below 100', () => {
    expect(groupWeights([alloc('p1', { A: 30, B: 30 })], ['A', 'B'])).toEqual({ A: 50, B: 50 });
  });
  it('uses the latest allocation per author', () => {
    const first = alloc('p1', { A: 100, B: 0 }, 1);
    const second = alloc('p1', { A: 25, B: 75 }, 2);
    expect(groupWeights([second, first], ['A', 'B'])).toEqual({ A: 25, B: 75 });
    expect(groupWeights([first, second], ['A', 'B'])).toEqual({ A: 25, B: 75 });
  });
});

describe('rank', () => {
  it('sorts by combined score, highest first, null last', () => {
    const items = ['i1', 'i2', 'i3'];
    const g = grid([s('a', 'i1', 'f1', 4), s('a', 'i3', 'f1', 5)], items, ['f1']);
    expect(rank(g, items, { f1: 100 })).toEqual([
      { itemHash: 'i3', score: 5 },
      { itemHash: 'i1', score: 4 },
      { itemHash: 'i2', score: null },
    ]);
  });
  it('keeps input order for ties', () => {
    const items = ['i1', 'i2', 'i3'];
    const g = grid([s('a', 'i1', 'f1', 3), s('a', 'i3', 'f1', 3)], items, ['f1']);
    expect(rank(g, items, { f1: 100 }).map((r) => r.itemHash)).toEqual(['i1', 'i3', 'i2']);
  });
});

describe('progress', () => {
  const items = ['i1', 'i2'];
  const frames = ['f1', 'f2'];
  const scores = [s('a', 'i1', 'f1', 4), s('a', 'i2', 'f1', 4), s('b', 'i1', 'f1', 1), s('a', 'i1', 'f2', 5)];
  const allocs = [alloc('a', { f1: 100 })];

  it('counts pass-1 progress in score and hides cells', () => {
    const p = progress(scores, allocs, items, frames, 'score', 'b', 4);
    expect(p).toMatchObject({ stage: 'score', step: 2, participants: 4, items: 2, frames: 2, scorers: 2, allocators: 1, changed: 0 });
    expect(p.perFrame.f1).toEqual({ scorers: 2, complete: 1 });
    expect(p.perFrame.f2).toEqual({ scorers: 1, complete: 0 });
    expect(p.mine).toEqual({ scored: 1, total: 2 });
    expect(p.cells).toEqual({ aligned: 0, mixed: 0, split: 0, none: 0 });
  });

  it('hides cells in collect', () => {
    const p = progress(scores, allocs, items, frames, 'collect', 'b', 4);
    expect(p.step).toBe(1);
    expect(p.cells).toEqual({ aligned: 0, mixed: 0, split: 0, none: 0 });
  });

  it('counts pass-1 alignment in reveal', () => {
    const p = progress(scores, allocs, items, frames, 'reveal', 'b', 4);
    expect(p.step).toBe(3);
    expect(p.cells).toEqual({ aligned: 0, mixed: 0, split: 1, none: 3 });
  });

  it('counts pass 2 in rescore', () => {
    const withRescore = [...scores, s('b', 'i1', 'f1', 4, 2)];
    const p = progress(withRescore, allocs, items, frames, 'rescore', 'b', 4);
    expect(p.step).toBe(4);
    expect(p.scorers).toBe(1);
    expect(p.changed).toBe(1);
    expect(p.mine).toEqual({ scored: 1, total: 2 });
    expect(p.perFrame.f1).toEqual({ scorers: 1, complete: 0 });
    expect(p.perFrame.f2).toEqual({ scorers: 0, complete: 0 });
    // rescore still shows pass-1 alignment: i1/f1 is 4 and 1
    expect(p.cells).toEqual({ aligned: 0, mixed: 0, split: 1, none: 3 });
  });

  it('counts effective alignment in final', () => {
    const withRescore = [...scores, s('b', 'i1', 'f1', 4, 2)];
    const p = progress(withRescore, allocs, items, frames, 'final', 'b', 4);
    expect(p.step).toBe(5);
    // effective i1/f1 is 4 and 4
    expect(p.cells).toEqual({ aligned: 1, mixed: 0, split: 0, none: 3 });
  });

  it('never reports fewer participants than scorers', () => {
    expect(progress(scores, allocs, items, frames, 'score', 'b', 1).participants).toBe(2);
  });

  it('counts scorers of every pass toward participants', () => {
    const fourScored = [
      s('a', 'i1', 'f1', 4),
      s('b', 'i1', 'f1', 1),
      s('c', 'i1', 'f1', 3),
      s('d', 'i1', 'f1', 2),
      s('b', 'i1', 'f1', 4, 2),
    ];
    const p = progress(fourScored, allocs, items, frames, 'rescore', 'b', 1);
    expect(p.participants).toBe(4);
    expect(p.scorers).toBe(1);
  });

  it('ignores scores on trashed items and frames', () => {
    const withTrashed = [...scores, s('c', 'gone', 'f1', 3), s('c', 'i1', 'gf', 3), s('b', 'gone', 'f2', 2)];
    const p = progress(withTrashed, allocs, items, frames, 'reveal', 'b', 4);
    expect(p.scorers).toBe(2);
    expect(p.perFrame.f1).toEqual({ scorers: 2, complete: 1 });
    expect(p.perFrame.f2).toEqual({ scorers: 1, complete: 0 });
    expect(p.perFrame.gf).toBeUndefined();
    expect(p.mine).toEqual({ scored: 1, total: 2 });
    expect(p.cells).toEqual({ aligned: 0, mixed: 0, split: 1, none: 3 });
  });
});
