import { describe, expect, it } from 'vitest';
import { encode } from '@msgpack/msgpack';
import { encodeHashToBase64, type Record as HcRecord } from '@holochain/client';
import { toAllocationRec, toScoreRec, toVersioned } from './records';
import type { Round } from './types';

const hash = (n: number) => new Uint8Array(39).fill(n);
const b64 = (n: number) => encodeHashToBase64(hash(n));

/** A Create record as the conductor returns it. `micros` is the action timestamp. */
function record(entry: unknown, actionHash: number, author: number, micros: number): HcRecord {
  return {
    signed_action: {
      hashed: {
        hash: hash(actionHash),
        content: { header: { author: hash(author), timestamp: micros }, data: { type: 'Create' } },
      },
      signature: new Uint8Array(64),
    },
    entry: { Present: { entry_type: 'App', entry: encode(entry) } },
  } as unknown as HcRecord;
}

describe('toScoreRec', () => {
  it('returns base64 hashes, a millisecond timestamp and the entry fields', () => {
    const entry = {
      round_hash: hash(1),
      item_hash: hash(2),
      frame_hash: hash(3),
      value: 4,
      reason: 'because',
      pass: 2,
    };
    expect(toScoreRec(record(entry, 10, 20, 1_700_000_000_123_456))).toEqual({
      hash: b64(10),
      author: b64(20),
      timestamp: 1_700_000_000_123,
      itemHash: b64(2),
      frameHash: b64(3),
      value: 4,
      reason: 'because',
      pass: 2,
    });
  });
});

describe('toAllocationRec', () => {
  it('turns the points list into a map keyed by the base64 frame hash', () => {
    const entry = {
      round_hash: hash(1),
      points: [
        { frame_hash: hash(3), points: 60 },
        { frame_hash: hash(4), points: 40 },
      ],
    };
    expect(toAllocationRec(record(entry, 11, 20, 5_000_999))).toEqual({
      author: b64(20),
      timestamp: 5_000,
      points: { [b64(3)]: 60, [b64(4)]: 40 },
    });
  });
});

describe('toVersioned', () => {
  it('keeps the original hash and reads the latest hash, author and entry from the record', () => {
    const entry: Round = {
      title: 'Next quarter',
      description: '',
      stage: 'score',
      members_add_items: true,
      members_add_frames: false,
      trashed: false,
    };
    expect(toVersioned<Round>({ original_hash: hash(1), record: record(entry, 2, 20, 1) })).toEqual({
      originalHash: b64(1),
      latestHash: b64(2),
      author: b64(20),
      entry,
      timestamp: 0,
    });
  });

  it('throws when the record carries no entry', () => {
    const noEntry = { ...record({}, 2, 20, 1), entry: { NotStored: undefined } } as unknown as HcRecord;
    expect(() => toVersioned({ original_hash: hash(1), record: noEntry })).toThrow();
  });
});
