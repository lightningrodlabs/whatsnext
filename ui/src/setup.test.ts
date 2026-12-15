import { describe, expect, it } from 'vitest';
import { applyTemplate, canCreate, forCreate, titleReady } from './setup';
import { templates } from './templates';

const frame = { group: 'Users', name: 'Families', question: 'How much?' };

describe('canCreate', () => {
  it('is true with a title and one complete frame', () => {
    expect(canCreate('Q1', [frame])).toBe(true);
  });

  it('is false with a blank title', () => {
    expect(canCreate('   ', [frame])).toBe(false);
  });

  it('is false with no frames', () => {
    expect(canCreate('Q1', [])).toBe(false);
  });

  it('is false when no frame has both a name and a question', () => {
    expect(canCreate('Q1', [{ ...frame, name: ' ' }, { ...frame, question: '' }])).toBe(false);
  });

  it('is true when one of several frames is complete', () => {
    expect(canCreate('Q1', [{ ...frame, name: '' }, frame])).toBe(true);
  });

  it('does not need a group', () => {
    expect(canCreate('Q1', [{ ...frame, group: '' }])).toBe(true);
  });
});

describe('applyTemplate', () => {
  it("returns the template's frames", () => {
    expect(applyTemplate(templates[0])).toEqual(templates[0].frames);
  });

  it('returns copies, so editing them leaves the template alone', () => {
    const frames = applyTemplate(templates[0]);
    frames[0].name = 'changed';
    expect(templates[0].frames[0].name).not.toBe('changed');
  });

  it('returns an empty list for Blank', () => {
    expect(applyTemplate(null)).toEqual([]);
  });
});

describe('forCreate', () => {
  it('drops items without a title and frames without a name or question, and trims the rest', () => {
    const items = [
      { title: ' Offline invites ', description: ' d ' },
      { title: '  ', description: 'no title' },
    ];
    const frames = [{ group: ' Users ', name: ' Families ', question: ' How much? ' }, { ...frame, question: ' ' }];
    expect(forCreate(items, frames)).toEqual({
      items: [{ title: 'Offline invites', description: 'd' }],
      frames: [{ group: 'Users', name: 'Families', question: 'How much?' }],
    });
  });
});

describe('titleReady', () => {
  it('needs a character that is not a space', () => {
    expect(titleReady('Q1')).toBe(true);
    expect(titleReady('')).toBe(false);
    expect(titleReady('   ')).toBe(false);
  });
});
