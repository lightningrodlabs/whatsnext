import { describe, expect, it, vi } from 'vitest';
import type { AppClient } from '@holochain/client';
import { WhatsnextClient } from './whatsnext-client';

describe('WhatsnextClient', () => {
  it('sends a plain copy of a proxied payload, with each hash still a Uint8Array', async () => {
    const callZome = vi.fn(async (_request: { payload: any }) => null);
    const client = new WhatsnextClient({ callZome } as unknown as AppClient);

    const hash = new Uint8Array(39).fill(7);
    // What a Svelte `$state` object looks like to the bridge: proxies at every level.
    const proxied = <T extends object>(target: T) => new Proxy(target, {});
    const known = proxied([new Uint8Array(39).fill(8)]);
    const payload = proxied({ round_hash: hash, known });
    expect(() => structuredClone(payload)).toThrow();

    await client.getScores(payload);

    const sent = callZome.mock.calls[0][0].payload;
    expect(sent).not.toBe(payload);
    expect(sent.known).not.toBe(known);
    expect(() => structuredClone(sent)).not.toThrow();
    expect(sent.round_hash).toBeInstanceOf(Uint8Array);
    expect(sent.round_hash).toEqual(hash);
    expect(sent.known).toEqual([new Uint8Array(39).fill(8)]);
    expect(sent.known[0]).toBeInstanceOf(Uint8Array);
  });
});
