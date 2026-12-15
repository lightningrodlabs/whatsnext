import { describe, expect, it } from 'vitest';
import { templates } from './index';

describe('templates', () => {
  it('lists the three templates in order', () => {
    expect(templates.map((t) => t.id)).toEqual(['users', 'pain', 'content']);
  });

  it('gives every template a name, description, item term and at least 2 frames', () => {
    for (const t of templates) {
      expect(t.name).not.toBe('');
      expect(t.description).not.toBe('');
      expect(t.itemTerm).not.toBe('');
      expect(t.frames.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('gives every frame a non-empty group, name and question', () => {
    for (const t of templates) {
      for (const f of t.frames) {
        expect(f.group).not.toBe('');
        expect(f.name).not.toBe('');
        expect(f.question).not.toBe('');
      }
    }
  });

  it('uses the specified frames and questions', () => {
    const byId = Object.fromEntries(templates.map((t) => [t.id, t]));
    expect(byId.users.itemTerm).toBe('feature');
    expect(byId.users.frames.map((f) => `${f.group}/${f.name}`)).toEqual([
      'Users/Families',
      'Users/Businesses',
      'Users/Mutual-aid networks',
      'Users/Disaster relief',
      'Delivery/Cost',
    ]);
    expect(byId.users.frames[0].question).toBe('How much does this matter for families?');
    expect(byId.pain.itemTerm).toBe('feature');
    expect(byId.pain.frames.map((f) => `${f.group}/${f.name}`)).toEqual([
      'Pain/Freedom',
      'Pain/Independence',
      'Pain/Secrecy',
      'Pain/Collaboration',
      'Pain/Control',
      'Pain/Support',
      'Delivery/Cost',
    ]);
    expect(byId.pain.frames[0].question).toBe('How much does this ease the need for freedom?');
    expect(byId.content.itemTerm).toBe('piece');
    expect(byId.content.frames.map((f) => `${f.group}/${f.name}`)).toEqual([
      'Audience/New users',
      'Audience/Current users',
      'Audience/Developers',
      'Delivery/Effort',
      'Delivery/Timeliness',
    ]);
    expect(byId.content.frames[3].question).toBe('How cheap is this to do? 5 is very cheap.');
    expect(byId.content.frames[4].question).toBe('How much does this gain from being done soon?');
  });
});
