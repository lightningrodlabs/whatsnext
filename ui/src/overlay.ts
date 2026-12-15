import type { Versioned } from './types';

/**
 * Records that arrived inside a peer signal, shown at once.
 *
 * A signal is faster than gossip, so the record it carries is not in the local store yet.
 * A signal is also not validated. So such a record is provisional: it shows until the local
 * store holds it (or something newer), and it is dropped when that does not happen in time.
 */
export const PROVISIONAL_MS = 5 * 60_000;

export interface Provisional<T> {
  value: T;
  /** When the signal arrived, in milliseconds. */
  receivedAt: number;
}

const fresh = (p: Provisional<unknown>, now: number) => now - p.receivedAt <= PROVISIONAL_MS;

/**
 * The local list with the provisional versions laid over it, by original hash.
 * Removes from `provisional` each entry that the local store confirmed or passed, and each one too old.
 */
export function mergeVersioned<T>(
  local: Versioned<T>[],
  provisional: Map<string, Provisional<Versioned<T>>>,
  now: number,
): Versioned<T>[] {
  const merged = [...local];
  for (const [original, p] of [...provisional]) {
    const at = merged.findIndex((v) => v.originalHash === original);
    const held = at >= 0 ? merged[at] : undefined;
    const confirmed = held !== undefined && (held.latestHash === p.value.latestHash || (held.timestamp ?? 0) >= (p.value.timestamp ?? 0));
    if (confirmed || !fresh(p, now)) {
      provisional.delete(original);
      continue;
    }
    if (at >= 0) merged[at] = p.value;
    else merged.push(p.value);
  }
  return merged;
}

/** Keeps the newer of two provisional versions of one original. */
export function putVersioned<T>(provisional: Map<string, Provisional<Versioned<T>>>, value: Versioned<T>, now: number): void {
  const held = provisional.get(value.originalHash);
  if (held && (held.value.timestamp ?? 0) > (value.timestamp ?? 0)) return;
  provisional.set(value.originalHash, { value, receivedAt: now });
}

/**
 * The fetched records plus the provisional ones that are not fetched yet, by action hash.
 * A fetched record that did not decode is `null` and is left out.
 * Removes from `provisional` each entry that is fetched now, and each one too old.
 */
export function mergeByHash<T>(fetched: Map<string, T | null>, provisional: Map<string, Provisional<T>>, now: number): T[] {
  const out: T[] = [];
  for (const v of fetched.values()) if (v !== null) out.push(v);
  for (const [hash, p] of [...provisional]) {
    if (fetched.has(hash) || !fresh(p, now)) provisional.delete(hash);
    else out.push(p.value);
  }
  return out;
}
