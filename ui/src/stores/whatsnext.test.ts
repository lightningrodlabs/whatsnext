import { afterEach, describe, expect, it, vi } from 'vitest';
import { encode } from '@msgpack/msgpack';
import { encodeHashToBase64, type Record as HcRecord } from '@holochain/client';
import { WhatsnextStore } from './whatsnext.svelte';
import type { WhatsnextClient, WhatsnextSignal } from '../whatsnext-client';
import type { Round } from '../types';

const hash = (n: number) => new Uint8Array(39).fill(n);
const b64 = (n: number) => encodeHashToBase64(hash(n));

const ALICE = 100;
const BOB = 101;
const ROUND = 1;
const OTHER_ROUND = 2;
const ITEM = 3;
const FRAME = 4;

function record(entry: unknown, actionHash: number, author = ALICE, micros = 1_000_000): HcRecord {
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

const round = (partial: Partial<Round> = {}): Round => ({
  title: 'Next quarter',
  description: '',
  stage: 'score',
  members_add_items: true,
  members_add_frames: true,
  ...partial,
});

const scoreRecord = (actionHash: number, author = ALICE, value = 3, micros = 1_000_000) =>
  record(
    { round_hash: hash(ROUND), item_hash: hash(ITEM), frame_hash: hash(FRAME), value, reason: '', pass: 1 },
    actionHash,
    author,
    micros,
  );

const allocationRecord = (actionHash: number, author = ALICE) =>
  record({ round_hash: hash(ROUND), points: [{ frame_hash: hash(FRAME), points: 60 }] }, actionHash, author);

/**
 * A client whose reads return whatever `data` holds at the time of the call.
 * `calls` lists the zome functions in call order.
 */
function fakeClient() {
  const calls: string[] = [];
  const data = {
    rounds: [] as { original_hash: Uint8Array; record: HcRecord }[],
    scores: [] as HcRecord[],
    allocations: [] as HcRecord[],
  };
  let listener: ((signal: WhatsnextSignal) => void) | undefined;
  const unsubscribe = vi.fn(() => {
    listener = undefined;
  });
  const fn = <T>(name: string, result: () => T) =>
    vi.fn(async (..._args: any[]) => {
      calls.push(name);
      return result();
    });
  let created = 50;
  const client = {
    client: { myPubKey: hash(ALICE) },
    createRound: fn('create_round', () => record(round(), ROUND)),
    updateRound: fn('update_round', () => record(round(), ++created)),
    getRounds: fn('get_rounds', () => data.rounds),
    createItem: fn('create_item', () => record({}, ++created)),
    updateItem: fn('update_item', () => record({}, ++created)),
    getItems: fn('get_items', () => []),
    createFrame: fn('create_frame', () => record({}, ++created)),
    updateFrame: fn('update_frame', () => record({}, ++created)),
    getFrames: fn('get_frames', () => []),
    createScore: fn('create_score', () => scoreRecord(++created)),
    getScores: fn('get_scores', () => data.scores),
    setAllocation: fn('set_allocation', () => allocationRecord(++created)),
    getAllocations: fn('get_allocations', () => data.allocations),
    notifyPeers: fn('notify_peers', () => null),
    onSignal: vi.fn((cb: (signal: WhatsnextSignal) => void) => {
      listener = cb;
      return unsubscribe;
    }),
  };
  return {
    client,
    calls,
    data,
    unsubscribe,
    emit: (signal: WhatsnextSignal) => listener?.(signal),
    asClient: client as unknown as WhatsnextClient,
  };
}

const peers = async () => [hash(ALICE), hash(BOB)];
/** Lets the promise chains started by a signal or a timer tick finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('WhatsnextStore', () => {
  it('exposes the own key and the steward flag', () => {
    const store = new WhatsnextStore(fakeClient().asClient, true, peers);
    expect(store.myPubKeyB64).toEqual(b64(ALICE));
    expect(store.amSteward).toBe(true);
  });

  it('setScore creates the score, then fetches scores, then notifies the peers without the own key', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    await store.setScore(b64(ROUND), b64(ITEM), b64(FRAME), 4, 'why', 1);

    expect(fake.client.createScore).toHaveBeenCalledTimes(1);
    expect(fake.client.createScore).toHaveBeenCalledWith({
      round_hash: hash(ROUND),
      item_hash: hash(ITEM),
      frame_hash: hash(FRAME),
      value: 4,
      reason: 'why',
      pass: 1,
    });
    const order = fake.calls.filter((c) => ['create_score', 'get_scores', 'notify_peers'].includes(c));
    expect(order).toEqual(['create_score', 'get_scores', 'notify_peers']);
    expect(fake.client.notifyPeers).toHaveBeenCalledWith([hash(BOB)], {
      type: 'RoundChanged',
      round: hash(ROUND),
    });
  });

  it('a rejected notify_peers does not reject the write', async () => {
    const fake = fakeClient();
    fake.client.notifyPeers.mockRejectedValue(new Error('peer offline'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = new WhatsnextStore(fake.asClient, false, peers);
    await expect(store.setScore(b64(ROUND), b64(ITEM), b64(FRAME), 4, '', 1)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a failed sync after a stored write is logged; the write resolves and the peers are notified', async () => {
    const fake = fakeClient();
    fake.client.getScores.mockRejectedValue(new Error('conductor busy'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = new WhatsnextStore(fake.asClient, false, peers);
    await expect(store.setScore(b64(ROUND), b64(ITEM), b64(FRAME), 4, '', 1)).resolves.toBeUndefined();
    expect(fake.client.createScore).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(fake.client.notifyPeers).toHaveBeenCalledWith([hash(BOB)], {
      type: 'RoundChanged',
      round: hash(ROUND),
    });
  });

  it('a failed create_score rejects the write and notifies nobody', async () => {
    const fake = fakeClient();
    fake.client.createScore.mockRejectedValue(new Error('invalid'));
    const store = new WhatsnextStore(fake.asClient, false, peers);
    await expect(store.setScore(b64(ROUND), b64(ITEM), b64(FRAME), 9, '', 1)).rejects.toThrow('invalid');
    expect(fake.client.notifyPeers).not.toHaveBeenCalled();
  });

  it('does not call notify_peers when there is no other peer', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, async () => [hash(ALICE)]);
    await store.setScore(b64(ROUND), b64(ITEM), b64(FRAME), 4, '', 1);
    expect(fake.client.notifyPeers).not.toHaveBeenCalled();
  });

  it('a second syncRound sends the hashes of the first result as known', async () => {
    const fake = fakeClient();
    fake.data.scores = [scoreRecord(10), scoreRecord(11, BOB)];
    fake.data.allocations = [allocationRecord(20)];
    const store = new WhatsnextStore(fake.asClient, false, peers);

    await store.syncRound(b64(ROUND));
    expect(fake.client.getScores).toHaveBeenLastCalledWith({ round_hash: hash(ROUND), known: [] });
    expect(fake.client.getAllocations).toHaveBeenLastCalledWith({ round_hash: hash(ROUND), known: [] });

    fake.data.scores = [];
    fake.data.allocations = [];
    await store.syncRound(b64(ROUND));
    expect(fake.client.getScores).toHaveBeenLastCalledWith({
      round_hash: hash(ROUND),
      known: [hash(10), hash(11)],
    });
    expect(fake.client.getAllocations).toHaveBeenLastCalledWith({
      round_hash: hash(ROUND),
      known: [hash(20)],
    });
    // The second, empty result adds to the first; it does not replace it.
    expect(store.roundData(b64(ROUND)).scores).toHaveLength(2);
    expect(store.roundData(b64(ROUND)).allocations).toHaveLength(1);
  });

  it('roundData keeps only the latest score per author, item, frame and pass', async () => {
    const fake = fakeClient();
    fake.data.scores = [scoreRecord(10, ALICE, 2, 1_000_000), scoreRecord(11, ALICE, 5, 2_000_000)];
    const store = new WhatsnextStore(fake.asClient, false, peers);
    await store.syncRound(b64(ROUND));
    expect(store.roundData(b64(ROUND)).scores.map((s) => s.value)).toEqual([5]);
  });

  it('roundData of a round that was never synced is empty', () => {
    const store = new WhatsnextStore(fakeClient().asClient, false, peers);
    expect(store.roundData(b64(ROUND))).toEqual({ items: [], frames: [], scores: [], allocations: [] });
  });

  it('start syncs at once: the rounds, and the open round when one is given', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    const stop = store.start(b64(ROUND));
    await settle();
    expect(fake.client.getRounds).toHaveBeenCalledTimes(1);
    expect(fake.client.getScores).toHaveBeenCalledTimes(1);
    expect(fake.client.getScores).toHaveBeenCalledWith({ round_hash: hash(ROUND), known: [] });
    stop();
  });

  it('start without a round syncs the rounds only', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    const stop = store.start();
    await settle();
    expect(fake.client.getRounds).toHaveBeenCalledTimes(1);
    expect(fake.client.getScores).not.toHaveBeenCalled();
    stop();
  });

  it('a failed first sync is logged and does not stop the listener or the timer', async () => {
    vi.useFakeTimers();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fake = fakeClient();
    fake.client.getRounds.mockRejectedValueOnce(new Error('conductor busy'));
    const store = new WhatsnextStore(fake.asClient, false, peers);
    const stop = store.start(b64(ROUND));
    await vi.advanceTimersByTimeAsync(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(fake.client.getRounds).toHaveBeenCalledTimes(1);

    fake.emit({ type: 'RoundsChanged' });
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.client.getRounds).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(15_000);
    expect(fake.client.getRounds).toHaveBeenCalledTimes(3);
    stop();
  });

  it('a RoundChanged signal for the open round fetches its scores; one for another round does not', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    const stop = store.start(b64(ROUND));
    await settle();
    vi.clearAllMocks();

    fake.emit({ type: 'RoundChanged', round: hash(OTHER_ROUND) });
    await settle();
    expect(fake.client.getRounds).toHaveBeenCalledTimes(1);
    expect(fake.client.getScores).not.toHaveBeenCalled();

    fake.emit({ type: 'RoundChanged', round: hash(ROUND) });
    await settle();
    expect(fake.client.getRounds).toHaveBeenCalledTimes(2);
    expect(fake.client.getScores).toHaveBeenCalledTimes(1);
    stop();
  });

  it('a RoundsChanged signal fetches the rounds only', async () => {
    const fake = fakeClient();
    fake.data.rounds = [{ original_hash: hash(ROUND), record: record(round(), ROUND) }];
    const store = new WhatsnextStore(fake.asClient, false, peers);
    const stop = store.start(b64(ROUND));
    await settle();
    vi.clearAllMocks();
    fake.emit({ type: 'RoundsChanged' });
    await settle();
    expect(store.rounds.map((r) => r.originalHash)).toEqual([b64(ROUND)]);
    expect(fake.client.getScores).not.toHaveBeenCalled();
    stop();
  });

  it('getPeers returning nobody gives one participant', async () => {
    const store = new WhatsnextStore(fakeClient().asClient, false, async () => []);
    await store.syncRounds();
    expect(store.participants).toBe(1);
  });

  it('participants is the number of peers, the own key included', async () => {
    const store = new WhatsnextStore(fakeClient().asClient, false, peers);
    await store.syncRounds();
    expect(store.participants).toBe(2);
  });

  it('polls both syncs every 15 seconds while the document is visible, until stopped', async () => {
    vi.useFakeTimers();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    const stop = store.start(b64(ROUND));

    // The first sync runs at once; the counts below include it.
    await vi.advanceTimersByTimeAsync(14_999);
    expect(fake.client.getRounds).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.client.getRounds).toHaveBeenCalledTimes(2);
    expect(fake.client.getScores).toHaveBeenCalledTimes(2);

    visibility.mockReturnValue('hidden');
    await vi.advanceTimersByTimeAsync(15_000);
    expect(fake.client.getRounds).toHaveBeenCalledTimes(2);

    visibility.mockReturnValue('visible');
    stop();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(fake.client.getRounds).toHaveBeenCalledTimes(2);
    expect(fake.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('createRound creates the round, its items and frames, and sends RoundsChanged', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    const created = await store.createRound(
      round(),
      [{ title: 'Item A', description: 'a' }],
      [{ group: 'Value', name: 'Reach', question: 'How many?' }],
    );
    expect(created).toEqual(b64(ROUND));
    expect(fake.client.createItem).toHaveBeenCalledWith({
      round_hash: hash(ROUND),
      title: 'Item A',
      description: 'a',
      trashed: false,
    });
    expect(fake.client.createFrame).toHaveBeenCalledWith({
      round_hash: hash(ROUND),
      group: 'Value',
      name: 'Reach',
      question: 'How many?',
      trashed: false,
    });
    expect(fake.calls.indexOf('get_rounds')).toBeGreaterThan(fake.calls.indexOf('create_frame'));
    expect(fake.client.notifyPeers).toHaveBeenCalledWith([hash(BOB)], { type: 'RoundsChanged' });
  });

  it('updateRound sends the latest hash as previous_hash and the merged entry', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    await store.updateRound(
      { originalHash: b64(ROUND), latestHash: b64(9), author: b64(ALICE), entry: round() },
      { stage: 'reveal' },
    );
    expect(fake.client.updateRound).toHaveBeenCalledWith({
      original_hash: hash(ROUND),
      previous_hash: hash(9),
      entry: round({ stage: 'reveal' }),
    });
    expect(fake.client.notifyPeers).toHaveBeenCalledWith([hash(BOB)], {
      type: 'RoundChanged',
      round: hash(ROUND),
    });
  });

  it('updateItem sends the latest hash as previous_hash and notifies with the round of the item', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    const entry = { round_hash: hash(ROUND), title: 'Item A', description: '', trashed: false };
    await store.updateItem(
      { originalHash: b64(ITEM), latestHash: b64(9), author: b64(ALICE), entry },
      { trashed: true },
    );
    expect(fake.client.updateItem).toHaveBeenCalledWith({
      original_hash: hash(ITEM),
      previous_hash: hash(9),
      entry: { ...entry, trashed: true },
    });
    expect(fake.client.getItems).toHaveBeenCalledWith(hash(ROUND));
    expect(fake.client.notifyPeers).toHaveBeenCalledWith([hash(BOB)], {
      type: 'RoundChanged',
      round: hash(ROUND),
    });
  });

  it('setAllocation sends the points as a list of frame hashes', async () => {
    const fake = fakeClient();
    const store = new WhatsnextStore(fake.asClient, false, peers);
    await store.setAllocation(b64(ROUND), { [b64(FRAME)]: 60 });
    expect(fake.client.setAllocation).toHaveBeenCalledWith({
      round_hash: hash(ROUND),
      points: [{ frame_hash: hash(FRAME), points: 60 }],
    });
    expect(fake.calls.indexOf('get_allocations')).toBeGreaterThan(fake.calls.indexOf('set_allocation'));
  });
});
