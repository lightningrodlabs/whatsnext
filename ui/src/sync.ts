import type { ActionHashB64 } from '@holochain/client';
import type { Round, Versioned } from './types';

/** Syncs that peer signals start are at least this far apart. */
export const SIGNAL_GAP_MS = 1000;

/** What one sync fetches besides the round list: every round, or the named rounds. */
export interface SyncRequest {
  all: boolean;
  rounds: ActionHashB64[];
}

export function mergeRequests(a: SyncRequest, b: SyncRequest): SyncRequest {
  return { all: a.all || b.all, rounds: [...new Set([...a.rounds, ...b.rounds])] };
}

/**
 * The rounds whose items, frames, scores and allocations one sync fetches.
 *
 * `held` maps each round fetched so far to the version (latest hash) it had at that fetch.
 * `open` is the round on screen. Without one, the round list is on screen.
 *
 * - A trashed round is never fetched.
 * - A round is fetched when the request asks for it, or when it is not held yet.
 * - In the round list, a final round that is held in its current version is not fetched again.
 */
export function roundsToSync(
  rounds: Versioned<Round>[],
  held: ReadonlyMap<ActionHashB64, ActionHashB64>,
  open: ActionHashB64 | undefined,
  request: SyncRequest,
): ActionHashB64[] {
  const asked = (hash: ActionHashB64) => request.all || request.rounds.includes(hash) || !held.has(hash);
  if (open !== undefined) {
    const round = rounds.find((r) => r.originalHash === open);
    return !round?.entry.trashed && asked(open) ? [open] : [];
  }
  return rounds
    .filter((r) => !r.entry.trashed && asked(r.originalHash))
    .filter((r) => !(r.entry.stage === 'final' && held.get(r.originalHash) === r.latestHash))
    .map((r) => r.originalHash);
}

/**
 * Runs `run` for requests, with at most one run in flight and at most one waiting.
 * A request made while a run is in flight or waiting merges into the one waiting run.
 * A `spaced` request does not start sooner than `gapMs` after the start of the last spaced run.
 * A request that is not spaced starts as soon as no run is in flight.
 */
export function coalesce<R>(
  run: (request: R) => Promise<void>,
  merge: (a: R, b: R) => R,
  gapMs: number,
  onError: (e: unknown) => void = () => {},
): { request: (request: R, spaced: boolean) => void; stop: () => void } {
  let inFlight = false;
  let stopped = false;
  let waiting: { request: R; spaced: boolean } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastSpacedStart = -Infinity;

  const pump = () => {
    if (stopped || inFlight || !waiting) return;
    const wait = waiting.spaced ? lastSpacedStart + gapMs - Date.now() : 0;
    if (wait > 0) {
      timer ??= setTimeout(() => {
        timer = undefined;
        pump();
      }, wait);
      return;
    }
    clearTimeout(timer);
    timer = undefined;
    const { request, spaced } = waiting;
    waiting = undefined;
    if (spaced) lastSpacedStart = Date.now();
    inFlight = true;
    run(request)
      .catch(onError)
      .finally(() => {
        inFlight = false;
        pump();
      });
  };

  return {
    request(request, spaced) {
      if (stopped) return;
      waiting = waiting
        ? { request: merge(waiting.request, request), spaced: waiting.spaced && spaced }
        : { request, spaced };
      pump();
    },
    stop() {
      stopped = true;
      waiting = undefined;
      clearTimeout(timer);
    },
  };
}
