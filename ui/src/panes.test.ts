import { describe, expect, it } from 'vitest';
import {
  allocationState,
  pointsFromSliders,
  slidersFromPoints,
  headings,
  shareColor,
  canAddFrame,
  canAddItem,
  canEdit,
  frameCountText,
  frameReady,
  framesByGroup,
  itemReady,
  myAllocation,
  myFrameCounts,
  reasonShown,
  reasonState,
  rescoreHint,
  scoreRows,
  collectHint,
} from './panes';
import type { AllocationRec, Frame, Round, ScoreRec, Stage, Versioned } from './types';

const round = (stage: Stage, members_add_items: boolean, members_add_frames: boolean): Round => ({
  title: 'Q1',
  description: '',
  stage,
  members_add_items,
  members_add_frames,
  trashed: false,
});

function s(author: string, item: string, frame: string, value: number, pass: 1 | 2 = 1, reason = ''): ScoreRec {
  return { hash: `${author}-${item}-${frame}-${pass}`, author, timestamp: 0, itemHash: item, frameHash: frame, value, reason, pass };
}

describe('canAddItem and canAddFrame', () => {
  const stages: Stage[] = ['collect', 'score', 'reveal', 'rescore', 'final'];

  it('lets a steward add in every stage, with the switches off', () => {
    for (const stage of stages) {
      expect(canAddItem(round(stage, false, false), true)).toBe(true);
      expect(canAddFrame(round(stage, false, false), true)).toBe(true);
    }
  });

  it('lets a member add only in collect with the matching switch on', () => {
    expect(canAddItem(round('collect', true, false), false)).toBe(true);
    expect(canAddFrame(round('collect', true, false), false)).toBe(false);
    expect(canAddItem(round('collect', false, true), false)).toBe(false);
    expect(canAddFrame(round('collect', false, true), false)).toBe(true);
    for (const stage of stages.slice(1)) {
      expect(canAddItem(round(stage, true, true), false)).toBe(false);
      expect(canAddFrame(round(stage, true, true), false)).toBe(false);
    }
  });
});

describe('canEdit', () => {
  it('lets only a steward edit and trash', () => {
    expect(canEdit(true)).toBe(true);
    expect(canEdit(false)).toBe(false);
  });
});

describe('itemReady and frameReady', () => {
  it('needs an item title', () => {
    expect(itemReady('  ')).toBe(false);
    expect(itemReady('Search')).toBe(true);
  });

  it('needs a frame name and question', () => {
    expect(frameReady({ group: '', name: 'Pain', question: ' ' })).toBe(false);
    expect(frameReady({ group: '', name: ' ', question: 'How much?' })).toBe(false);
    expect(frameReady({ group: '', name: 'Pain', question: 'How much?' })).toBe(true);
  });
});

describe('framesByGroup', () => {
  const v = (hash: string, group: string, trashed = false): Versioned<Frame> => ({
    originalHash: hash,
    latestHash: hash,
    author: 'a',
    entry: { round_hash: new Uint8Array(), group, name: hash, question: 'q', trashed },
  });

  it('groups live frames in first-seen order', () => {
    const groups = framesByGroup([v('f1', 'Users'), v('f2', 'Pain'), v('f3', 'Users'), v('f4', 'Pain', true)]);
    expect(groups.map((g) => [g.group, g.frames.map((f) => f.originalHash)])).toEqual([
      ['Users', ['f1', 'f3']],
      ['Pain', ['f2']],
    ]);
  });
});

describe('myFrameCounts', () => {
  const mine = [s('me', 'i1', 'f1', 3), s('me', 'i2', 'f1', 4), s('me', 'i1', 'f1', 2, 2), s('me', 'gone', 'f1', 5), s('me', 'i1', 'f2', 1, 2)];

  it('counts live items scored per live frame in the pass', () => {
    expect(myFrameCounts(mine, ['i1', 'i2', 'i3'], ['f1', 'f2'], 1)).toEqual({
      f1: { scored: 2, total: 3 },
      f2: { scored: 0, total: 3 },
    });
    expect(myFrameCounts(mine, ['i1', 'i2', 'i3'], ['f1', 'f2'], 2)).toEqual({
      f1: { scored: 1, total: 3 },
      f2: { scored: 1, total: 3 },
    });
  });

  it('counts an item once over both passes when the pass is null', () => {
    expect(myFrameCounts(mine, ['i1', 'i2'], ['f1'], null)).toEqual({ f1: { scored: 2, total: 2 } });
  });

  it('says it in words', () => {
    expect(frameCountText({ scored: 2, total: 3 })).toBe('2 of 3 scored');
  });
});

describe('allocationState', () => {
  it('sums the live frames and allows up to 100', () => {
    expect(allocationState({ f1: 60, f2: 30, gone: 50 }, ['f1', 'f2'])).toEqual({ sum: 90, remaining: 10, canSave: true });
    expect(allocationState({ f1: 60, f2: 40 }, ['f1', 'f2'])).toEqual({ sum: 100, remaining: 0, canSave: true });
    expect(allocationState({}, ['f1'])).toEqual({ sum: 0, remaining: 100, canSave: true });
  });

  it('refuses above 100', () => {
    expect(allocationState({ f1: 60, f2: 41 }, ['f1', 'f2'])).toEqual({ sum: 101, remaining: -1, canSave: false });
  });

  it('refuses a negative or non-integer value', () => {
    expect(allocationState({ f1: -5, f2: 10 }, ['f1', 'f2']).canSave).toBe(false);
    expect(allocationState({ f1: 2.5 }, ['f1']).canSave).toBe(false);
    expect(allocationState({ f1: NaN }, ['f1']).canSave).toBe(false);
  });
});

describe('myAllocation', () => {
  const a = (author: string, timestamp: number, points: Record<string, number>): AllocationRec => ({ author, timestamp, points });

  it('takes my latest allocation, with 0 for frames it lacks', () => {
    const allocs = [a('me', 1, { f1: 10 }), a('me', 2, { f1: 70 }), a('other', 3, { f1: 1, f2: 99 })];
    expect(myAllocation(allocs, 'me', ['f1', 'f2'])).toEqual({ f1: 70, f2: 0 });
  });

  it('gives zeros with no allocation', () => {
    expect(myAllocation([], 'me', ['f1'])).toEqual({ f1: 0 });
  });
});

describe('scoreRows', () => {
  const scores = [
    s('me', 'i1', 'f1', 4, 1, 'mine'),
    s('other', 'i1', 'f1', 2, 1, 'theirs'),
    s('other', 'i2', 'f1', 5, 1),
    s('me', 'i1', 'f1', 5, 2, 'moved'),
    s('other', 'i1', 'f1', 1, 2, 'theirs 2'),
    s('me', 'i1', 'f2', 3, 1),
  ];

  it('shows only my own pass-1 values in score, and no other person in any form', () => {
    const rows = scoreRows(scores, 'score', 'me', 'f1', ['i1', 'i2']);
    expect(rows).toEqual([
      { itemHash: 'i1', value: 4, reason: 'mine', pass1: null, pass1Mean: null },
      { itemHash: 'i2', value: null, reason: '', pass1: null, pass1Mean: null },
    ]);
  });

  it('shows my pass-2 value, my pass-1 value and the pass-1 mean in rescore', () => {
    const rows = scoreRows(scores, 'rescore', 'me', 'f1', ['i1', 'i2']);
    expect(rows).toEqual([
      { itemHash: 'i1', value: 5, reason: 'moved', pass1: 4, pass1Mean: 3 },
      { itemHash: 'i2', value: null, reason: '', pass1: null, pass1Mean: 5 },
    ]);
  });

  it('shows my effective value in a closed stage', () => {
    expect(scoreRows(scores, 'final', 'me', 'f1', ['i1'])[0]).toMatchObject({ value: 5, reason: 'moved', pass1: null, pass1Mean: null });
    expect(scoreRows(scores, 'collect', 'me', 'f1', ['i1'])[0]).toMatchObject({ value: null });
  });

  it('describes the pass-1 context of a rescore row', () => {
    expect(rescoreHint({ itemHash: 'i1', value: 5, reason: '', pass1: 4, pass1Mean: 3.25 })).toBe(
      'Your first score: 4. Group mean: 3.3',
    );
    expect(rescoreHint({ itemHash: 'i1', value: null, reason: '', pass1: null, pass1Mean: 5 })).toBe(
      'Your first score: none. Group mean: 5.0',
    );
    expect(rescoreHint({ itemHash: 'i1', value: null, reason: '', pass1: null, pass1Mean: null })).toBe(
      'Your first score: none. Group mean: none',
    );
  });
});

describe('reasonState', () => {
  it('allows 2000 bytes', () => {
    expect(reasonState('a'.repeat(2000))).toEqual({ bytes: 2000, tooLong: false });
  });

  it('refuses 2001 bytes', () => {
    expect(reasonState('a'.repeat(2001))).toEqual({ bytes: 2001, tooLong: true });
  });

  it('counts UTF-8 bytes of a multi-byte character at the edge', () => {
    expect(reasonState('a'.repeat(1998) + 'é')).toEqual({ bytes: 2000, tooLong: false });
    expect(reasonState('a'.repeat(1999) + 'é')).toEqual({ bytes: 2001, tooLong: true });
  });
});

describe('reasonShown', () => {
  it('shows the draft when one exists', () => {
    expect(reasonShown({ reason: 'saved' }, 'typed')).toBe('typed');
    expect(reasonShown(null, 'typed')).toBe('typed');
    expect(reasonShown({ reason: 'saved' }, '')).toBe('');
  });

  it('shows the saved reason without a draft', () => {
    expect(reasonShown({ reason: 'saved' }, null)).toBe('saved');
    expect(reasonShown(null, null)).toBe('');
  });
});

describe('collectHint', () => {
  const r = (on: boolean, stage = 'collect') =>
    ({ title: 't', description: '', stage, members_add_items: on, members_add_frames: on, trashed: false }) as any;

  it('tells a steward why the tools show while members cannot add', () => {
    expect(collectHint('frame', r(false), true)).toContain(
      'Members cannot add frames here. As a steward, you can add, edit and remove them.',
    );
  });

  it('tells a member that only stewards add', () => {
    expect(collectHint('frame', r(false), false)).toContain('Only stewards add frames here.');
  });

  it('tells a member they can add with the switch on', () => {
    expect(collectHint('item', r(true), false)).toContain('You can add items.');
  });

  it('treats the switch as off after collect', () => {
    expect(collectHint('item', r(true, 'score'), false)).toContain('Only stewards add items');
  });

  it('says what the list is', () => {
    expect(collectHint('item', r(true), true)).toContain('Items are the options the group ranks.');
    expect(collectHint('frame', r(true), true)).toContain('Frames are the points of view.');
  });
});

describe('pointsFromSliders', () => {
  it('keeps the ratios and sums to 100', () => {
    expect(pointsFromSliders({ a: 5, b: 10, c: 5 }, ['a', 'b', 'c'])).toEqual({ a: 25, b: 50, c: 25 });
  });

  it('sums to 100 with every slider at the top', () => {
    const p = pointsFromSliders({ a: 10, b: 10, c: 10 }, ['a', 'b', 'c']);
    expect(Object.values(p).reduce((x, y) => x + y, 0)).toBe(100);
    expect(p).toEqual({ a: 34, b: 33, c: 33 });
  });

  it('gives all zeros for all sliders at 0, and skips frames that are not live', () => {
    expect(pointsFromSliders({ a: 0, gone: 9 }, ['a', 'b'])).toEqual({ a: 0, b: 0 });
  });
});

describe('slidersFromPoints', () => {
  it('puts the largest at the top and keeps the ratios', () => {
    expect(slidersFromPoints({ a: 25, b: 50, c: 25 }, ['a', 'b', 'c'])).toEqual({ a: 5, b: 10, c: 5 });
  });

  it('is all zeros with no points', () => {
    expect(slidersFromPoints({}, ['a', 'b'])).toEqual({ a: 0, b: 0 });
  });

  it('gives back the sliders that made the points', () => {
    const sliders = { a: 3, b: 10, c: 7, d: 0 };
    const frames = ['a', 'b', 'c', 'd'];
    expect(slidersFromPoints(pointsFromSliders(sliders, frames), frames)).toEqual(sliders);
  });
});

describe('shareColor', () => {
  it('gives each frame its own hue', () => {
    const colors = [0, 1, 2, 3].map((i) => shareColor(i, 4));
    expect(new Set(colors).size).toBe(4);
    expect(colors[1]).toBe('hsl(90 55% 50%)');
  });
});

describe('headings', () => {
  it('lists each heading once, trimmed, in order, without blanks', () => {
    expect(headings(['Users', ' Delivery ', '', 'Users', '  '])).toEqual(['Users', 'Delivery']);
  });
});

describe('collectHint with no known members', () => {
  const r = { title: 't', description: '', stage: 'collect', members_add_items: false, members_add_frames: false, trashed: false } as any;

  it('says nothing about members to a steward', () => {
    for (const m of ['none', 'unknown'] as const) {
      expect(collectHint('frame', r, true, m)).not.toMatch(/[Mm]ember|steward/);
      expect(collectHint('frame', r, true, m)).toContain('Frames are the points of view.');
    }
  });
});
