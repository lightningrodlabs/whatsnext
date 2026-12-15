import { describe, expect, it } from 'vitest';
import { canEditRound, canSaveRound, removeRoundQuestion, roundChanges, roundDraft } from './round-edit';
import type { Round } from './types';

const round = (partial: Partial<Round> = {}): Round => ({
  title: 'Q1',
  description: 'What we build',
  stage: 'score',
  members_add_items: true,
  members_add_frames: false,
  trashed: false,
  ...partial,
});

describe('canEditRound', () => {
  it('is for stewards only', () => {
    expect(canEditRound(true)).toBe(true);
    expect(canEditRound(false)).toBe(false);
  });
});

describe('roundDraft', () => {
  it('starts from the title, the description and the two switches of the round', () => {
    expect(roundDraft(round())).toEqual({
      title: 'Q1',
      description: 'What we build',
      membersAddItems: true,
      membersAddFrames: false,
    });
  });
});

describe('roundChanges', () => {
  it('is empty when the draft equals the round', () => {
    expect(roundChanges(round(), roundDraft(round()))).toEqual({});
  });

  it('holds only the fields that changed, trimmed', () => {
    const draft = { ...roundDraft(round()), title: '  Q2 ', membersAddFrames: true };
    expect(roundChanges(round(), draft)).toEqual({ title: 'Q2', members_add_frames: true });
  });

  it('does not count added spaces as a change', () => {
    const draft = { ...roundDraft(round()), title: ' Q1 ', description: 'What we build  ' };
    expect(roundChanges(round(), draft)).toEqual({});
  });

  it('never holds the stage or the trashed field', () => {
    const draft = { title: 'New', description: 'New', membersAddItems: false, membersAddFrames: true };
    expect(Object.keys(roundChanges(round(), draft)).sort()).toEqual([
      'description',
      'members_add_frames',
      'members_add_items',
      'title',
    ]);
  });
});

describe('canSaveRound', () => {
  it('is false when nothing changed', () => {
    expect(canSaveRound(round(), roundDraft(round()))).toBe(false);
  });

  it('is true when a field changed and the title is filled', () => {
    expect(canSaveRound(round(), { ...roundDraft(round()), description: 'New' })).toBe(true);
    expect(canSaveRound(round(), { ...roundDraft(round()), membersAddItems: false })).toBe(true);
  });

  it('is false with a blank title, the same rule as in the setup form', () => {
    expect(canSaveRound(round(), { ...roundDraft(round()), title: '   ' })).toBe(false);
    expect(canSaveRound(round(), { ...roundDraft(round()), title: '' })).toBe(false);
  });
});

describe('removeRoundQuestion', () => {
  it('names the round', () => {
    expect(removeRoundQuestion('Q1')).toBe(
      'Remove the prioritization "Q1"? It goes away for everyone. You cannot bring it back.',
    );
  });
});
