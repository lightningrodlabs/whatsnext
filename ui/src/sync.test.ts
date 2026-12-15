import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coalesce, mergeRequests, roundsToSync, SIGNAL_GAP_MS, type SyncRequest } from './sync';
import type { Round, Stage, Versioned } from './types';

const round = (hash: string, stage: Stage = 'score', trashed = false, latestHash = hash): Versioned<Round> => ({
  originalHash: hash,
  latestHash,
  author: 'alice',
  entry: { title: hash, description: '', stage, members_add_items: true, members_add_frames: false, trashed },
});

const ALL: SyncRequest = { all: true, rounds: [] };
const NONE: SyncRequest = { all: false, rounds: [] };
const only = (...rounds: string[]): SyncRequest => ({ all: false, rounds });

describe('mergeRequests', () => {
  it('joins the rounds and keeps `all` when either has it', () => {
    expect(mergeRequests(only('a'), only('b'))).toEqual(only('a', 'b'));
    expect(mergeRequests(only('a'), only('a'))).toEqual(only('a'));
    expect(mergeRequests(only('a'), ALL)).toEqual({ all: true, rounds: ['a'] });
    expect(mergeRequests(NONE, NONE)).toEqual(NONE);
  });
});

describe('roundsToSync, in the round list', () => {
  const rounds = [round('a'), round('b')];

  it('takes every round on a full sync', () => {
    expect(roundsToSync(rounds, new Map(), undefined, ALL)).toEqual(['a', 'b']);
  });

  it('takes only the named round, and each round not held yet', () => {
    const held = new Map([['a', 'a'], ['b', 'b']]);
    expect(roundsToSync(rounds, held, undefined, only('b'))).toEqual(['b']);
    expect(roundsToSync(rounds, held, undefined, NONE)).toEqual([]);
    expect(roundsToSync(rounds, new Map([['a', 'a']]), undefined, NONE)).toEqual(['b']);
  });

  it('never takes a trashed round', () => {
    const withTrashed = [round('a'), round('b', 'score', true)];
    expect(roundsToSync(withTrashed, new Map(), undefined, ALL)).toEqual(['a']);
    expect(roundsToSync(withTrashed, new Map([['a', 'a']]), undefined, only('b'))).toEqual([]);
  });

  it('does not take a final round that is already held', () => {
    const final = [round('a', 'final'), round('b')];
    const held = new Map([['a', 'a'], ['b', 'b']]);
    expect(roundsToSync(final, held, undefined, ALL)).toEqual(['b']);
    expect(roundsToSync(final, held, undefined, only('a'))).toEqual([]);
  });

  it('takes a final round once when it is not held', () => {
    expect(roundsToSync([round('a', 'final')], new Map(), undefined, NONE)).toEqual(['a']);
  });

  it('takes a final round again when it was held as an earlier version', () => {
    // Held while in rescore (version v1). It is final as version v2.
    const final = [round('a', 'final', false, 'v2')];
    expect(roundsToSync(final, new Map([['a', 'v1']]), undefined, ALL)).toEqual(['a']);
    expect(roundsToSync(final, new Map([['a', 'v2']]), undefined, ALL)).toEqual([]);
  });
});

describe('roundsToSync, with a round open', () => {
  const rounds = [round('a'), round('b')];
  const held = new Map([['a', 'a']]);

  it('takes only the open round', () => {
    expect(roundsToSync(rounds, new Map(), 'a', ALL)).toEqual(['a']);
    expect(roundsToSync(rounds, held, 'a', only('a'))).toEqual(['a']);
  });

  it('takes nothing for a change of another round or of the round list', () => {
    expect(roundsToSync(rounds, held, 'a', only('b'))).toEqual([]);
    expect(roundsToSync(rounds, held, 'a', NONE)).toEqual([]);
  });

  it('takes the open round when the list does not have it yet', () => {
    expect(roundsToSync([], new Map(), 'a', ALL)).toEqual(['a']);
  });

  it('does not take the open round when it is trashed', () => {
    expect(roundsToSync([round('a', 'score', true)], new Map(), 'a', ALL)).toEqual([]);
  });

  it('keeps taking an open final round: a late score can still arrive', () => {
    expect(roundsToSync([round('a', 'final')], held, 'a', ALL)).toEqual(['a']);
  });
});

describe('coalesce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** A run that stays in flight until `finish` is called. */
  function slowRun() {
    const started: SyncRequest[] = [];
    const finishers: (() => void)[] = [];
    const run = (req: SyncRequest) => {
      started.push(req);
      return new Promise<void>((resolve) => finishers.push(resolve));
    };
    const finish = async () => {
      finishers.shift()!();
      await vi.advanceTimersByTimeAsync(0);
    };
    return { started, run, finish };
  }

  it('runs the first request at once', () => {
    const { started, run } = slowRun();
    coalesce(run, mergeRequests, SIGNAL_GAP_MS).request(ALL, false);
    expect(started).toEqual([ALL]);
  });

  it('has one run in flight and merges all later requests into one trailing run', async () => {
    const { started, run, finish } = slowRun();
    const queue = coalesce(run, mergeRequests, SIGNAL_GAP_MS);
    queue.request(ALL, false);
    queue.request(only('a'), false);
    queue.request(only('b'), false);
    queue.request(only('a'), false);
    expect(started).toHaveLength(1);

    await finish();
    expect(started).toEqual([ALL, only('a', 'b')]);
    await finish();
    expect(started).toHaveLength(2);
  });

  it('starts spaced runs at least one second apart', async () => {
    const { started, run, finish } = slowRun();
    const queue = coalesce(run, mergeRequests, SIGNAL_GAP_MS);
    queue.request(only('a'), true);
    expect(started).toHaveLength(1);
    await finish();

    // Twenty signals in 200 ms, after the first run ended.
    for (let i = 0; i < 20; i++) {
      queue.request(only('a'), true);
      await vi.advanceTimersByTimeAsync(10);
    }
    expect(started).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(SIGNAL_GAP_MS - 200 - 1);
    expect(started).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(started).toEqual([only('a'), only('a')]);
  });

  it('waits for the run in flight even after the gap has passed', async () => {
    const { started, run, finish } = slowRun();
    const queue = coalesce(run, mergeRequests, SIGNAL_GAP_MS);
    queue.request(only('a'), true);
    queue.request(only('b'), true);
    await vi.advanceTimersByTimeAsync(5 * SIGNAL_GAP_MS);
    expect(started).toHaveLength(1);
    await finish();
    expect(started).toEqual([only('a'), only('b')]);
  });

  it('runs a request that is not spaced as soon as nothing is in flight, with the spaced ones merged in', async () => {
    const { started, run, finish } = slowRun();
    const queue = coalesce(run, mergeRequests, SIGNAL_GAP_MS);
    queue.request(only('a'), true);
    await finish();
    queue.request(only('b'), true);
    queue.request(ALL, false);
    expect(started).toEqual([only('a'), { all: true, rounds: ['b'] }]);
    await finish();
    await vi.advanceTimersByTimeAsync(5 * SIGNAL_GAP_MS);
    expect(started).toHaveLength(2);
  });

  it('goes on after a run that failed', async () => {
    const errors: unknown[] = [];
    let calls = 0;
    const run = async () => {
      calls++;
      if (calls === 1) throw new Error('conductor busy');
    };
    const queue = coalesce(run, mergeRequests, SIGNAL_GAP_MS, (e) => errors.push(e));
    queue.request(ALL, false);
    await vi.advanceTimersByTimeAsync(0);
    queue.request(ALL, false);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(2);
    expect(errors).toHaveLength(1);
  });

  it('starts nothing after stop', async () => {
    const { started, run, finish } = slowRun();
    const queue = coalesce(run, mergeRequests, SIGNAL_GAP_MS);
    queue.request(only('a'), true);
    queue.request(only('b'), true);
    queue.stop();
    await finish();
    await vi.advanceTimersByTimeAsync(5 * SIGNAL_GAP_MS);
    queue.request(ALL, false);
    expect(started).toHaveLength(1);
  });
});
