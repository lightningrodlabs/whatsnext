import { describe, expect, it } from 'vitest';
import { applyTemplate, applyTemplateText, hasBlank, itemPlaceholder, titleHelp, canCreate, forCreate, titleReady } from './setup';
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

describe('applyTemplateText', () => {
  const [a, b] = templates;

  it('fills a blank title and description from the template', () => {
    expect(applyTemplateText(a, null, '', ' ')).toEqual({ title: a.title, description: a.description });
  });

  it('keeps text the steward typed', () => {
    expect(applyTemplateText(a, null, 'Q1 features', 'mine')).toEqual({ title: 'Q1 features', description: 'mine' });
  });

  it('replaces the text of the template picked before', () => {
    expect(applyTemplateText(b, a, a.title, a.description)).toEqual({ title: b.title, description: b.description });
  });

  it('clears the text of the template picked before for Blank', () => {
    expect(applyTemplateText(null, a, a.title, 'mine')).toEqual({ title: '', description: 'mine' });
  });
});

describe('template blanks', () => {
  const a = templates[0];

  it('a title with a [blank] cannot be created', () => {
    expect(hasBlank(a.title)).toBe(true);
    expect(canCreate(a.title, [frame])).toBe(false);
    expect(canCreate(a.titleExample, [frame])).toBe(true);
  });

  it('the help says what to replace, with the example of the template', () => {
    expect(titleHelp(a, a.title)).toContain('Replace the part in [brackets]');
    expect(titleHelp(a, a.title)).toContain(a.titleExample);
    expect(titleHelp(a, 'Moss MVP')).toBe('');
    expect(titleHelp(null, '')).toBe('');
  });

  it('every template title has a blank and an example without one', () => {
    for (const t of templates) {
      expect(hasBlank(t.title)).toBe(true);
      expect(hasBlank(t.titleExample)).toBe(false);
    }
  });

  it('the item placeholder uses the item term and example', () => {
    expect(itemPlaceholder(a)).toBe('Title of a feature, for example "Offline invites"');
    expect(itemPlaceholder(null)).toBe('Title');
  });
});
