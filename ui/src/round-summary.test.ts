import { describe, expect, it } from 'vitest';
import { INTRO, INTRO_SUMMARY, emptyRoundsText, listedRounds, roundProgress, roundSummary } from './round-summary';
import type { RoundData } from './stores/whatsnext.svelte';
import type { Progress, Round, ScoreRec, Stage, Versioned } from './types';

const round = (stage: Stage): Round => ({
  title: 'Q1',
  description: '',
  stage,
  members_add_items: true,
  members_add_frames: false,
  trashed: false,
});

const progress = (stage: Stage): Progress => ({
  stage,
  step: 1,
  participants: 20,
  items: 7,
  frames: 3,
  scorers: 12,
  allocators: 4,
  perFrame: {},
  mine: { scored: 0, total: 0 },
  cells: { aligned: 5, mixed: 2, split: 3, none: 1 },
  changed: 0,
});

describe('roundSummary', () => {
  it('counts frames in collect', () => {
    expect(roundSummary(round('collect'), progress('collect'))).toEqual({
      step: 'Step 1 of 5: Collect',
      completion: '3 frames',
    });
  });

  it('counts scorers in score', () => {
    expect(roundSummary(round('score'), progress('score'))).toEqual({
      step: 'Step 2 of 5: Score',
      completion: '12 of 20 scored',
    });
  });

  it('counts cells in reveal', () => {
    expect(roundSummary(round('reveal'), progress('reveal'))).toEqual({
      step: 'Step 3 of 5: Reveal',
      completion: '3 split, 2 mixed, 5 aligned',
    });
  });

  it('counts scorers in rescore', () => {
    expect(roundSummary(round('rescore'), progress('rescore'))).toEqual({
      step: 'Step 4 of 5: Re-score',
      completion: '12 of 20 scored',
    });
  });

  it('counts cells in final', () => {
    expect(roundSummary(round('final'), progress('final'))).toEqual({
      step: 'Step 5 of 5: Final',
      completion: '3 split, 2 mixed, 5 aligned',
    });
  });
});

describe('roundProgress', () => {
  const v = <T>(hash: string, entry: T): Versioned<T> => ({ originalHash: hash, latestHash: hash, author: 'a', entry });
  const item = (trashed: boolean) => ({ round_hash: new Uint8Array(), title: 't', description: '', trashed });
  const frame = (trashed: boolean) => ({ ...item(trashed), group: '', name: 'n', question: 'q' });
  const score = (author: string, itemHash: string, frameHash: string): ScoreRec => ({
    hash: `${author}${itemHash}${frameHash}`,
    author,
    timestamp: 1,
    itemHash,
    frameHash,
    value: 3,
    reason: '',
    pass: 1,
  });

  it('counts live items and frames only, and scores on them', () => {
    const data: RoundData = {
      items: [v('i1', item(false)), v('i2', item(true))],
      frames: [v('f1', frame(false)), v('f2', frame(true))],
      scores: [score('a', 'i1', 'f1'), score('b', 'i2', 'f1'), score('c', 'i1', 'f2')],
      allocations: [],
    };
    const p = roundProgress(round('score'), data, 'a', 5);
    expect(p).toMatchObject({ stage: 'score', items: 1, frames: 1, scorers: 1, participants: 5 });
  });
});

describe('emptyRoundsText', () => {
  it('tells a member that a steward starts rounds', () => {
    expect(emptyRoundsText(false)).toContain('A steward of this group can start one');
  });

  it('tells a steward there are none yet', () => {
    expect(emptyRoundsText(true)).toContain('Start the first prioritization');
  });
});

describe('listedRounds', () => {
  const versioned = (hash: string, trashed: boolean): Versioned<Round> => ({
    originalHash: hash,
    latestHash: hash,
    author: 'alice',
    entry: { ...round('score'), trashed },
  });

  it('leaves out the trashed rounds and keeps the order', () => {
    const rounds = [versioned('a', false), versioned('b', true), versioned('c', false)];
    expect(listedRounds(rounds).map((r) => r.originalHash)).toEqual(['a', 'c']);
  });
});

describe('INTRO', () => {
  it('describes the five stages in order', () => {
    expect(INTRO.steps.map((s) => s.name)).toEqual(['Collect', 'Score', 'Reveal', 'Re-score', 'Final']);
  });
});

describe('INTRO_SUMMARY', () => {
  it('names the five steps on one line', () => {
    expect(INTRO_SUMMARY).toBe('Decide together what comes next: Collect → Score → Reveal → Re-score → Final');
  });
});
