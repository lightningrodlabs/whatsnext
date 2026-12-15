import { describe, expect, it } from 'vitest';
import { agentName } from './name';

const KEY = 'uhCAkQ3x9aBqRstUvWxYz0123456789abcdefghijklmnopqrs';

describe('agentName', () => {
  it('is the nickname when the profile has one', () => {
    expect(agentName({ nickname: 'Alice', fields: {} }, KEY)).toBe('Alice');
  });

  it('trims the nickname', () => {
    expect(agentName({ nickname: '  Alice ', fields: {} }, KEY)).toBe('Alice');
  });

  it('is a short part of the agent key when there is no profile, as outside Moss', () => {
    expect(agentName(undefined, KEY)).toBe('Q3x9aBqR…');
    expect(agentName(null, KEY)).toBe('Q3x9aBqR…');
  });

  it('is a short part of the agent key when the nickname is missing or blank', () => {
    expect(agentName({ fields: {} }, KEY)).toBe('Q3x9aBqR…');
    expect(agentName({ nickname: '   ', fields: {} }, KEY)).toBe('Q3x9aBqR…');
  });

  it('skips the prefix that every agent key shares, so two people get different texts', () => {
    const other = 'uhCAkZZZZZZZZstUvWxYz0123456789abcdefghijklmnopqrs';
    expect(agentName(undefined, other)).toBe('ZZZZZZZZ…');
    expect(agentName(undefined, other)).not.toBe(agentName(undefined, KEY));
  });

  it('takes the start of a key that has no such prefix', () => {
    expect(agentName(undefined, 'abcdefghijkl')).toBe('abcdefgh…');
  });
});
