import { describe, expect, it } from 'vitest';
import { frameBarText, processView } from './process';
import type { Progress, Round, Stage } from './types';

const round = (stage: Stage, membersAddItems = true, membersAddFrames = false): Round => ({
  title: 'Q1',
  description: '',
  stage,
  members_add_items: membersAddItems,
  members_add_frames: membersAddFrames,
  trashed: false,
});

const progress = (stage: Stage, changes: Partial<Progress> = {}): Progress => ({
  stage,
  step: 2,
  participants: 20,
  items: 7,
  frames: 3,
  scorers: 12,
  allocators: 9,
  perFrame: {},
  mine: { scored: 14, total: 20 },
  cells: { aligned: 32, mixed: 5, split: 3, none: 0 },
  changed: 4,
  ...changes,
});

describe('processView', () => {
  it('describes the score stage for a steward', () => {
    const v = processView(round('score'), progress('score'), true);
    expect(v.label).toBe('Step 2 of 5: Score');
    expect(v.groupLine).toBe('12 of 20 people scored. 9 split their points');
    expect(v.personalLine).toBe('You scored 14 of 20');
    expect(v.bar).toBe(0.6);
    expect(v).toMatchObject({
      back: 'collect',
      next: 'reveal',
      nextQuestion: '12 of 20 people scored. 9 split their points. Reveal now?',
    });
  });

  it('gives a member no back, next or question', () => {
    const v = processView(round('score'), progress('score'), false);
    expect(v).toMatchObject({ back: null, next: null, nextQuestion: null });
  });

  it('has no back in collect and no next in final', () => {
    expect(processView(round('collect'), progress('collect'), true).back).toBeNull();
    const final = processView(round('final'), progress('final'), true);
    expect(final.next).toBeNull();
    expect(final.nextQuestion).toBeNull();
    expect(final.back).toBe('rescore');
  });

  it('describes collect', () => {
    const v = processView(round('collect'), progress('collect'), true);
    expect(v.label).toBe('Step 1 of 5: Collect');
    expect(v.groupLine).toBe('7 items, 3 frames');
    expect(v.bar).toBeNull();
    expect(v.personalLine).toBe('Add items and frames');
    expect(v.nextQuestion).toBe('7 items, 3 frames. Start scoring?');
  });

  it('gives a member no personal line in collect with both round switches off', () => {
    expect(processView(round('collect', false, false), progress('collect'), false).personalLine).toBeNull();
    expect(processView(round('collect', false, true), progress('collect'), false).personalLine).toBe(
      'Add items and frames',
    );
  });

  it('prompts a steward in collect with both round switches off', () => {
    expect(processView(round('collect', false, false), progress('collect'), true).personalLine).toBe(
      'Add items and frames',
    );
  });

  it('counts cells in reveal', () => {
    const v = processView(round('reveal'), progress('reveal', { cells: { split: 3, mixed: 5, aligned: 32, none: 0 } }), true);
    expect(v.label).toBe('Step 3 of 5: Reveal');
    expect(v.groupLine).toBe('3 cells split, 5 mixed, 32 aligned');
    expect(v.bar).toBeNull();
    expect(v.personalLine).toBe('Read the split cells first');
    expect(v.nextQuestion).toBe('3 cells split, 5 mixed, 32 aligned. Start the re-score?');
  });

  it('counts re-scorers, point splits and changes in rescore', () => {
    const v = processView(round('rescore'), progress('rescore', { scorers: 5 }), true);
    expect(v.label).toBe('Step 4 of 5: Re-score');
    expect(v.groupLine).toBe('5 of 20 people re-scored. 9 split their points. 4 scores changed');
    expect(v.bar).toBe(0.25);
    expect(v.personalLine).toBe('Change a score only where the discussion moved you');
    expect(v.nextQuestion).toBe('5 of 20 people re-scored. 9 split their points. 4 scores changed. Close the prioritization?');
  });

  it('counts cells in final with no personal line', () => {
    const v = processView(round('final'), progress('final'), true);
    expect(v.label).toBe('Step 5 of 5: Final');
    expect(v.groupLine).toBe('3 cells split, 5 mixed, 32 aligned');
    expect(v.bar).toBeNull();
    expect(v.personalLine).toBeNull();
  });

  it('gives one bar per frame in score and marks a frame nobody scored', () => {
    const p = progress('score', {
      participants: 4,
      perFrame: { f1: { scorers: 2, complete: 1 }, f2: { scorers: 0, complete: 0 } },
    });
    expect(processView(round('score'), p, true).frameBars).toEqual([
      { frameHash: 'f1', complete: 1, of: 4, unscored: false },
      { frameHash: 'f2', complete: 0, of: 4, unscored: true },
    ]);
    expect(processView(round('rescore'), { ...p, stage: 'rescore' }, true).frameBars).toHaveLength(2);
  });

  it('gives no frame bars outside score and rescore', () => {
    const perFrame = { f1: { scorers: 2, complete: 1 } };
    expect(processView(round('reveal'), progress('reveal', { perFrame }), true).frameBars).toEqual([]);
    expect(processView(round('collect'), progress('collect', { perFrame }), true).frameBars).toEqual([]);
  });

  it('asks a person to pick a frame before any score', () => {
    const v = processView(round('score'), progress('score', { mine: { scored: 0, total: 0 } }), true);
    expect(v.personalLine).toBe('Pick a frame to start');
  });

  it('gives a zero bar with no participants', () => {
    expect(processView(round('score'), progress('score', { participants: 0, scorers: 0 }), true).bar).toBe(0);
  });
});

describe('frameBarText', () => {
  it('names the frame and its numbers', () => {
    expect(frameBarText('Pain', { frameHash: 'f1', complete: 1, of: 4, unscored: false })).toBe(
      'Pain: 1 of 4 people scored every item',
    );
  });

  it('says when nobody scored the frame', () => {
    expect(frameBarText('Pain', { frameHash: 'f1', complete: 0, of: 4, unscored: true })).toBe(
      'Pain: 0 of 4 people scored every item. Nobody has scored it yet',
    );
  });
});

describe('tabsFor', () => {
  it('shows only the items and frames in collect', async () => {
    const { tabsFor } = await import('./process');
    expect(tabsFor('collect')).toEqual({ tabs: ['items'], active: 'items' });
  });

  it('opens the score tab in the scoring stages and the results tab after', async () => {
    const { tabsFor } = await import('./process');
    expect(tabsFor('score').active).toBe('score');
    expect(tabsFor('rescore').active).toBe('score');
    expect(tabsFor('reveal').active).toBe('results');
    expect(tabsFor('final').active).toBe('results');
    expect(tabsFor('final').tabs).toEqual(['items', 'score', 'results']);
  });
});
