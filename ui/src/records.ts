import { decode } from '@msgpack/msgpack';
import { encodeHashToBase64, type ActionHash, type Record as HcRecord } from '@holochain/client';
import type { AllocationRec, ScoreRec, Versioned } from './types';

const MICROS_PER_MILLI = 1000;

/** The app entry of the record, decoded. Field names and hashes stay as they are on the wire. */
function entryOf<T>(record: HcRecord): T {
  const entry = 'Present' in record.entry ? record.entry.Present : undefined;
  if (!entry || entry.entry_type !== 'App') throw new Error('The record has no app entry');
  return decode(entry.entry) as T;
}

const authorOf = (record: HcRecord) => encodeHashToBase64(record.signed_action.hashed.content.header.author);

/** A Holochain action timestamp is in microseconds. */
const millisOf = (record: HcRecord) =>
  Math.floor(Number(record.signed_action.hashed.content.header.timestamp) / MICROS_PER_MILLI);

/** `author` is the author of the latest record, which is the only record the zome returns. */
export function toVersioned<T>(v: { original_hash: ActionHash; record: HcRecord }): Versioned<T> {
  return {
    originalHash: encodeHashToBase64(v.original_hash),
    latestHash: encodeHashToBase64(v.record.signed_action.hashed.hash),
    author: authorOf(v.record),
    entry: entryOf<T>(v.record),
    timestamp: millisOf(v.record),
  };
}

export function toScoreRec(record: HcRecord): ScoreRec {
  const entry = entryOf<{
    item_hash: ActionHash;
    frame_hash: ActionHash;
    value: number;
    reason: string;
    pass: 1 | 2;
  }>(record);
  return {
    hash: encodeHashToBase64(record.signed_action.hashed.hash),
    author: authorOf(record),
    timestamp: millisOf(record),
    itemHash: encodeHashToBase64(entry.item_hash),
    frameHash: encodeHashToBase64(entry.frame_hash),
    value: entry.value,
    reason: entry.reason,
    pass: entry.pass,
  };
}

export function toAllocationRec(record: HcRecord): AllocationRec {
  const entry = entryOf<{ points: { frame_hash: ActionHash; points: number }[] }>(record);
  const points: AllocationRec['points'] = {};
  for (const p of entry.points) points[encodeHashToBase64(p.frame_hash)] = p.points;
  return { author: authorOf(record), timestamp: millisOf(record), points };
}

/** The hash of a record's action. */
export const hashOf = (record: HcRecord) => encodeHashToBase64(record.signed_action.hashed.hash);

/** The round that an item, a frame, a score or an allocation belongs to. */
export function roundHashOf(record: HcRecord): string {
  return encodeHashToBase64(entryOf<{ round_hash: ActionHash }>(record).round_hash);
}
