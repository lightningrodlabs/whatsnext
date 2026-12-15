import { describe, expect, it } from 'vitest';
import { CHOICES } from './about';

describe('CHOICES', () => {
  it('gives every choice a what, a why and at least one source', () => {
    for (const c of CHOICES) {
      expect(c.what.trim()).not.toBe('');
      expect(c.why.trim()).not.toBe('');
      expect(c.sources.length).toBeGreaterThan(0);
    }
  });

  it('uses https for every link', () => {
    for (const s of CHOICES.flatMap((c) => c.sources)) if (s.url) expect(s.url).toMatch(/^https:\/\//);
  });
});
