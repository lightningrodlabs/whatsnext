import { describe, expect, it } from 'vitest';
import { isSteward, memberSwitchNote, membersOf, showMemberSwitches } from './steward';

const h = 'group-a';
const h2 = 'group-b';

describe('isSteward', () => {
  it('is false for a member-only role', () => {
    expect(isSteward([[h, [{ role: { name: 'Member' } }]]])).toBe(false);
  });

  it('is true for a Steward role', () => {
    expect(isSteward([[h, [{ role: { name: 'Steward' } }]]])).toBe(true);
  });

  it('is true for a Progenitor role in any group', () => {
    expect(isSteward([[h, []], [h2, [{ role: { name: 'Progenitor' } }]]])).toBe(true);
  });

  it('is false with no groups', () => {
    expect(isSteward([])).toBe(false);
  });
});

describe('membersOf', () => {
  it('is none outside Moss', () => {
    expect(membersOf(null)).toBe('none');
    expect(showMemberSwitches('none')).toBe(false);
  });

  it('is unknown for a Progenitor, the role of every member of an open group', () => {
    expect(membersOf([[h, [{ role: { name: 'Progenitor' } }]]])).toBe('unknown');
    expect(showMemberSwitches('unknown')).toBe(true);
    expect(memberSwitchNote('unknown')).not.toBe('');
  });

  it('is some for a Steward or a Member', () => {
    expect(membersOf([[h, [{ role: { name: 'Steward' } }]]])).toBe('some');
    expect(membersOf([[h, [{ role: { name: 'Member' } }]]])).toBe('some');
    expect(membersOf([])).toBe('some');
    expect(memberSwitchNote('some')).toBe('');
  });
});
