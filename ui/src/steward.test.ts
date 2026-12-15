import { describe, expect, it } from 'vitest';
import { isSteward } from './steward';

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
