import { describe, expect, it } from 'vitest';
import { cellStats, groupWeights } from './aggregate';
import {
  cellDetailRows,
  cellLabel,
  cellMarker,
  cellRows,
  cellText,
  cellTitle,
  meanColor,
  myScoreCount,
  myScoreText,
  rankText,
  resultsVisible,
  shownScores,
  weightsFor,
} from './results';
import type { AllocationRec, ScoreRec, Stage } from './types';

function s(author: string, item: string, frame: string, value: number, pass: 1 | 2 = 1, reason = ''): ScoreRec {
  return { hash: `${author}-${item}-${frame}-${pass}`, author, timestamp: 0, itemHash: item, frameHash: frame, value, reason, pass };
}

const alloc = (author: string, points: Record<string, number>, timestamp = 0): AllocationRec => ({ author, timestamp, points });

describe('resultsVisible', () => {
  it('hides results until the reveal', () => {
    const expected: Record<Stage, boolean> = { collect: false, score: false, reveal: true, rescore: true, final: true };
    for (const [stage, visible] of Object.entries(expected)) expect(resultsVisible(stage as Stage)).toBe(visible);
  });
});

describe('shownScores', () => {
  const scores = [s('me', 'i', 'f', 3), s('me', 'i', 'f', 4, 2), s('bob', 'i', 'f', 1), s('bob', 'i', 'f', 5, 2)];

  it('shows no value of another person before the reveal', () => {
    expect(shownScores(scores, 'collect', 'me')).toEqual([]);
    expect(shownScores(scores, 'score', 'me').map((r) => r.author)).toEqual(['me']);
  });

  it('in rescore uses my pass 2 and the others pass 1', () => {
    const shown = shownScores(scores, 'rescore', 'me');
    expect(shown.find((r) => r.author === 'me')?.value).toBe(4);
    expect(shown.find((r) => r.author === 'bob')?.value).toBe(1);
  });

  it('in final uses each person pass 2 when present', () => {
    expect(shownScores(scores, 'final', 'me').map((r) => r.value).sort()).toEqual([4, 5]);
  });
});

describe('myScoreCount', () => {
  it('counts my visible scores on live items and frames only', () => {
    const scores = [s('me', 'i', 'f', 3), s('me', 'gone', 'f', 3), s('me', 'i', 'g', 2), s('bob', 'i', 'f', 1)];
    expect(myScoreCount(scores, 'score', 'me', ['i'], ['f', 'g'])).toBe(2);
    expect(myScoreCount(scores, 'collect', 'me', ['i'], ['f', 'g'])).toBe(0);
  });
});

describe('myScoreText', () => {
  it('counts the scores in words', () => {
    expect(myScoreText(0)).toBe('You have 0 scores so far.');
    expect(myScoreText(1)).toBe('You have 1 score so far.');
    expect(myScoreText(14)).toBe('You have 14 scores so far.');
  });
});

describe('cell text, marker and title', () => {
  it('shows the mean to one decimal, or a dash without scores', () => {
    expect(cellText(cellStats([5, 1]))).toBe('3.0');
    expect(cellText(cellStats([4, 5, 5]))).toBe('4.7');
    expect(cellText(cellStats([]))).toBe('–');
  });

  it('marks mixed with one dot and split with two, aligned and none with nothing', () => {
    expect(cellMarker(cellStats([4, 4]))).toBe('');
    expect(cellMarker(cellStats([4]))).toBe('');
    expect(cellMarker(cellStats([]))).toBe('');
    expect(cellMarker(cellStats([2, 4]))).toBe('•');
    expect(cellMarker(cellStats([1, 5]))).toBe('••');
  });

  it('says n, mean and standard deviation in words', () => {
    expect(cellTitle(cellStats([5, 1]))).toBe('2 scores, mean 3.0, standard deviation 2.0');
    expect(cellTitle(cellStats([4]))).toBe('1 score, mean 4.0, no standard deviation');
    expect(cellTitle(cellStats([]))).toBe('No scores');
  });

  it('labels a cell with item, frame, mean and alignment', () => {
    expect(cellLabel('Docs', 'Impact', cellStats([5, 1]))).toBe('Docs, Impact: mean 3.0, split');
    expect(cellLabel('Docs', 'Impact', cellStats([4, 4]))).toBe('Docs, Impact: mean 4.0, aligned');
    expect(cellLabel('Docs', 'Impact', cellStats([4]))).toBe('Docs, Impact: mean 4.0, one score');
    expect(cellLabel('Docs', 'Impact', cellStats([]))).toBe('Docs, Impact: no scores');
  });
});

describe('cellRows', () => {
  it('has one row per person, highest effective value first', () => {
    const rows = cellRows([s('a', 'i', 'f', 2, 1, 'meh'), s('b', 'i', 'f', 5, 1, 'great'), s('c', 'i', 'f', 3, 1, 'ok')]);
    expect(rows.map((r) => [r.author, r.value, r.reason])).toEqual([
      ['b', 5, 'great'],
      ['c', 3, 'ok'],
      ['a', 2, 'meh'],
    ]);
    expect(rows.every((r) => r.change === null)).toBe(true);
  });

  it('uses the pass-2 value and reason and shows the change when a person has both passes', () => {
    const rows = cellRows([s('a', 'i', 'f', 5, 1, 'first'), s('b', 'i', 'f', 1, 1, 'before'), s('b', 'i', 'f', 4, 2, 'after')]);
    expect(rows).toEqual([
      { author: 'a', value: 5, reason: 'first', change: null },
      { author: 'b', value: 4, reason: 'after', change: '1 → 4' },
    ]);
  });

  it('shows the change even when the value stayed the same', () => {
    expect(cellRows([s('a', 'i', 'f', 3, 1), s('a', 'i', 'f', 3, 2)])[0].change).toBe('3 → 3');
  });

  it('shows the pass-1 reason when the pass-2 reason is empty', () => {
    const rows = cellRows([s('a', 'i', 'f', 1, 1, 'too slow'), s('a', 'i', 'f', 4, 2, '')]);
    expect(rows).toEqual([{ author: 'a', value: 4, reason: 'too slow', change: '1 → 4' }]);
  });

  it('treats a pass-2 reason of only spaces as empty', () => {
    expect(cellRows([s('a', 'i', 'f', 1, 1, 'too slow'), s('a', 'i', 'f', 4, 2, '  ')])[0].reason).toBe('too slow');
  });
});

describe('cellDetailRows', () => {
  const scores = [
    s('me', 'i', 'f', 2, 1, 'my first'),
    s('me', 'i', 'f', 5, 2, 'my second'),
    s('bob', 'i', 'f', 4, 1, 'bob first'),
    s('bob', 'i', 'f', 1, 2, 'bob second'),
    s('bob', 'j', 'f', 3, 1, 'another item'),
    s('bob', 'i', 'g', 3, 1, 'another frame'),
  ];

  it('in rescore shows my pass 2 and leaves out the pass 2 of other people', () => {
    expect(cellDetailRows(scores, 'rescore', 'me', 'i', 'f')).toEqual([
      { author: 'me', value: 5, reason: 'my second', change: '2 → 5' },
      { author: 'bob', value: 4, reason: 'bob first', change: null },
    ]);
  });

  it('in reveal is the same as in rescore', () => {
    expect(cellDetailRows(scores, 'reveal', 'me', 'i', 'f')).toEqual(cellDetailRows(scores, 'rescore', 'me', 'i', 'f'));
  });

  it('in score has no row of another person', () => {
    expect(cellDetailRows(scores, 'score', 'me', 'i', 'f')).toEqual([
      { author: 'me', value: 2, reason: 'my first', change: null },
    ]);
    expect(cellDetailRows(scores, 'score', 'carol', 'i', 'f')).toEqual([]);
  });

  it('in collect is empty', () => {
    expect(cellDetailRows(scores, 'collect', 'me', 'i', 'f')).toEqual([]);
  });

  it('in final shows both passes of every person', () => {
    expect(cellDetailRows(scores, 'final', 'me', 'i', 'f')).toEqual([
      { author: 'me', value: 5, reason: 'my second', change: '2 → 5' },
      { author: 'bob', value: 1, reason: 'bob second', change: '4 → 1' },
    ]);
  });

  it('takes only the scores of the open cell', () => {
    expect(cellDetailRows(scores, 'final', 'me', 'j', 'f').map((r) => r.reason)).toEqual(['another item']);
    expect(cellDetailRows(scores, 'final', 'me', 'i', 'g').map((r) => r.reason)).toEqual(['another frame']);
  });
});

describe('weightsFor', () => {
  const frames = ['f', 'g'];
  const allocs = [alloc('me', { f: 100, g: 0 }), alloc('bob', { f: 0, g: 100 })];

  it('Group is the group weights of all allocations', () => {
    expect(weightsFor('group', allocs, 'me', frames, {})).toEqual(groupWeights(allocs, frames));
    expect(weightsFor('group', allocs, 'me', frames, {})).toEqual({ f: 50, g: 50 });
  });

  it('Mine uses only my allocation', () => {
    expect(weightsFor('mine', allocs, 'me', frames, {})).toEqual({ f: 100, g: 0 });
    expect(weightsFor('mine', allocs, 'carol', frames, {})).toEqual({ f: 50, g: 50 });
  });

  it('What-if uses the slider values and the group weights for a frame without one', () => {
    expect(weightsFor('whatif', allocs, 'me', frames, { f: 0 })).toEqual({ f: 0, g: 50 });
    expect(weightsFor('whatif', allocs, 'me', frames, {})).toEqual({ f: 50, g: 50 });
  });

  it('gives a weight only to live frames', () => {
    expect(Object.keys(weightsFor('whatif', allocs, 'me', ['g'], { f: 30, g: 10 }))).toEqual(['g']);
  });
});

describe('rankText', () => {
  it('shows the combined score to one decimal or no scores', () => {
    expect(rankText(3.25)).toBe('3.3');
    expect(rankText(null)).toBe('no scores');
  });
});

describe('meanColor', () => {
  const luminance = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lin = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const contrast = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };

  it('gets darker as the mean rises from 1 to 5', () => {
    const ls = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((m) => luminance(meanColor(m)!.fill));
    for (let i = 1; i < ls.length; i++) expect(ls[i]).toBeLessThan(ls[i - 1]);
  });

  it('clamps outside 1 to 5 and has no fill without a mean', () => {
    expect(meanColor(0)).toEqual(meanColor(1));
    expect(meanColor(9)).toEqual(meanColor(5));
    expect(meanColor(null)).toBeNull();
  });

  it('picks a text ink that is readable on the fill', () => {
    for (let m = 1; m <= 5; m += 0.1) {
      const c = meanColor(m)!;
      expect(contrast(c.fill, c.ink)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
