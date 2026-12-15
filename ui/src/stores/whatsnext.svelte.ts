import {
  decodeHashFromBase64,
  encodeHashToBase64,
  type ActionHashB64,
  type AgentPubKey,
  type AgentPubKeyB64,
} from '@holochain/client';
import { latestScores } from '../aggregate';
import { mergeByHash, mergeVersioned, putVersioned, type Provisional } from '../overlay';
import { hashOf, roundHashOf, toAllocationRec, toScoreRec, toVersioned } from '../records';
import { coalesce, mergeRequests, roundsToSync, SIGNAL_GAP_MS, type SyncRequest } from '../sync';
import { signalTargets, type Statuses } from '../presence';
import type { Members } from '../steward';
import type { WindowChannel } from '../windows';
import type { TemplateFrame } from '../templates';
import type { AllocationRec, Frame, Item, Round, ScoreRec, Versioned } from '../types';
import type { Changes, VersionedRecord, WhatsnextClient, WhatsnextSignal } from '../whatsnext-client';

/** The fallback for a missed signal. */
export const REFETCH_INTERVAL_MS = 15_000;

export interface RoundData {
  items: Versioned<Item>[];
  frames: Versioned<Frame>[];
  scores: ScoreRec[];
  allocations: AllocationRec[];
}

const EMPTY: RoundData = { items: [], frames: [], scores: [], allocations: [] };

/**
 * Every score and allocation fetched so far for one round, by action hash.
 * A record that did not decode is held as `null`, so the zome does not send it again.
 */
interface Fetched {
  scores: Map<ActionHashB64, ScoreRec | null>;
  allocations: Map<ActionHashB64, AllocationRec | null>;
}

/** A record that does not decode is skipped with a warning. It never fails the sync. */
function decoded<R, T>(records: R[], decode: (record: R) => T, what: string): (T | null)[] {
  return records.map((record) => {
    try {
      return decode(record);
    } catch (e) {
      console.warn(`whatsnext: skipped ${what} that does not decode`, e);
      return null;
    }
  });
}

/** The items and frames of one round as the local store gave them at the last fetch. */
interface LocalRound {
  items: Versioned<Item>[];
  frames: Versioned<Frame>[];
}

/** The records of one round that came inside peer signals and are not in the local store yet. */
interface ProvisionalRound {
  items: Map<ActionHashB64, Provisional<Versioned<Item>>>;
  frames: Map<ActionHashB64, Provisional<Versioned<Frame>>>;
  scores: Map<ActionHashB64, Provisional<ScoreRec>>;
  allocations: Map<ActionHashB64, Provisional<AllocationRec>>;
}

const present = <T>(list: (T | null)[]): T[] => list.filter((v): v is T => v !== null);

/**
 * All state the screens read, and every write.
 *
 * The state is `$state.raw`: a sync replaces a value, it does not change it in place.
 */
export class WhatsnextStore {
  readonly myPubKeyB64: AgentPubKeyB64;
  rounds: Versioned<Round>[] = $state.raw([]);
  /** People in the tool instance, the own key included. Never below 1. */
  participants: number = $state(1);

  private data: Record<ActionHashB64, RoundData> = $state.raw({});
  private fetched = new Map<ActionHashB64, Fetched>();
  /** The round list and the items and frames, as the local store gave them. */
  private localRounds: Versioned<Round>[] = [];
  private local = new Map<ActionHashB64, LocalRound>();
  /** Records from peer signals, laid over the local ones until the local store holds them. */
  private provisionalRounds = new Map<ActionHashB64, Provisional<Versioned<Round>>>();
  private provisional = new Map<ActionHashB64, ProvisionalRound>();
  /** Each round fetched so far, with the version (latest hash) it had at that fetch. */
  private held = new Map<ActionHashB64, ActionHashB64>();
  /** The other people in the tool instance, as of the last sync. */
  private peers: AgentPubKey[] = [];

  constructor(
    private client: WhatsnextClient,
    readonly amSteward: boolean,
    private getPeers: () => Promise<AgentPubKey[]>,
    /** The Moss presence list, when there is one. */
    private getStatuses: () => Statuses | undefined = () => undefined,
    /** Whether the group has people who are not stewards. */
    readonly members: Members = 'some',
    /** The channel to the other windows of this person, when the browser has one. */
    private windows?: WindowChannel<WhatsnextSignal>,
  ) {
    this.myPubKeyB64 = encodeHashToBase64(client.client.myPubKey);
  }

  /** Items and frames include trashed ones. Scores are the latest per author, item, frame and pass, of every stage. */
  roundData(roundHash: ActionHashB64): RoundData {
    return this.data[roundHash] ?? EMPTY;
  }

  /** Fetches the round list and the peers. */
  async syncRounds(): Promise<void> {
    await Promise.all([this.fetchRounds(), this.refreshPeers()]);
  }

  /** Fetches the items and frames again, the scores and allocations that are not held yet, and the peers. */
  async syncRound(roundHash: ActionHashB64): Promise<void> {
    await Promise.all([this.fetchRound(roundHash), this.refreshPeers()]);
  }

  /** Trashed rounds stay in `rounds`. The round list filters them. */
  private async fetchRounds(): Promise<void> {
    const rounds = await this.client.getRounds();
    this.localRounds = present(decoded(rounds, (v) => toVersioned<Round>(v), 'a round'));
    this.publishRounds();
  }

  private publishRounds(): void {
    this.rounds = mergeVersioned(this.localRounds, this.provisionalRounds, Date.now());
  }

  private fetchedOf(roundHash: ActionHashB64): Fetched {
    let fetched = this.fetched.get(roundHash);
    if (!fetched) {
      fetched = { scores: new Map(), allocations: new Map() };
      this.fetched.set(roundHash, fetched);
    }
    return fetched;
  }

  private provisionalOf(roundHash: ActionHashB64): ProvisionalRound {
    let p = this.provisional.get(roundHash);
    if (!p) {
      p = { items: new Map(), frames: new Map(), scores: new Map(), allocations: new Map() };
      this.provisional.set(roundHash, p);
    }
    return p;
  }

  /** The local records of a round with the provisional ones laid over them. */
  private publishRound(roundHash: ActionHashB64): void {
    const local = this.local.get(roundHash) ?? { items: [], frames: [] };
    const fetched = this.fetchedOf(roundHash);
    const p = this.provisionalOf(roundHash);
    const now = Date.now();
    this.data = {
      ...this.data,
      [roundHash]: {
        items: mergeVersioned(local.items, p.items, now),
        frames: mergeVersioned(local.frames, p.frames, now),
        scores: latestScores(mergeByHash(fetched.scores, p.scores, now)),
        allocations: mergeByHash(fetched.allocations, p.allocations, now),
      },
    };
  }

  /**
   * Takes the records that a peer signal carries and shows them at once.
   * The fetch that follows confirms them from the local store when gossip brings them.
   */
  private receive(changes: Changes | undefined): void {
    if (!changes) return;
    const now = Date.now();
    const touched = new Set<ActionHashB64>();
    const versioned = <T>(list: VersionedRecord[] | undefined, what: string, inRound: boolean) =>
      (list ?? []).flatMap((v) => {
        try {
          return [{ value: toVersioned<T>(v), round: inRound ? roundHashOf(v.record) : '' }];
        } catch (e) {
          console.warn(`whatsnext: skipped ${what} in a signal that does not decode`, e);
          return [];
        }
      });
    const rounds = versioned<Round>(changes.rounds, 'a round', false);
    for (const r of rounds) putVersioned(this.provisionalRounds, r.value, now);
    for (const i of versioned<Item>(changes.items, 'an item', true)) {
      putVersioned(this.provisionalOf(i.round).items, i.value, now);
      touched.add(i.round);
    }
    for (const f of versioned<Frame>(changes.frames, 'a frame', true)) {
      putVersioned(this.provisionalOf(f.round).frames, f.value, now);
      touched.add(f.round);
    }
    for (const record of changes.scores ?? []) {
      try {
        const round = roundHashOf(record);
        this.provisionalOf(round).scores.set(hashOf(record), { value: toScoreRec(record), receivedAt: now });
        touched.add(round);
      } catch (e) {
        console.warn('whatsnext: skipped a score in a signal that does not decode', e);
      }
    }
    for (const record of changes.allocations ?? []) {
      try {
        const round = roundHashOf(record);
        this.provisionalOf(round).allocations.set(hashOf(record), { value: toAllocationRec(record), receivedAt: now });
        touched.add(round);
      } catch (e) {
        console.warn('whatsnext: skipped an allocation in a signal that does not decode', e);
      }
    }
    if (rounds.length > 0) this.publishRounds();
    for (const round of touched) this.publishRound(round);
  }

  private async fetchRound(roundHash: ActionHashB64): Promise<void> {
    const round_hash = decodeHashFromBase64(roundHash);
    const version = this.localRounds.find((r) => r.originalHash === roundHash)?.latestHash ?? '';
    const fetched = this.fetchedOf(roundHash);
    const known = (held: Map<ActionHashB64, unknown>) => [...held.keys()].map(decodeHashFromBase64);
    const [items, frames, scores, allocations] = await Promise.all([
      this.client.getItems(round_hash),
      this.client.getFrames(round_hash),
      this.client.getScores({ round_hash, known: known(fetched.scores) }),
      this.client.getAllocations({ round_hash, known: known(fetched.allocations) }),
    ]);
    decoded(scores, toScoreRec, 'a score').forEach((score, i) => fetched.scores.set(hashOf(scores[i]), score));
    decoded(allocations, toAllocationRec, 'an allocation').forEach((allocation, i) =>
      fetched.allocations.set(hashOf(allocations[i]), allocation),
    );
    this.local.set(roundHash, {
      items: present(decoded(items, (v) => toVersioned<Item>(v), 'an item')),
      frames: present(decoded(frames, (v) => toVersioned<Frame>(v), 'a frame')),
    });
    this.publishRound(roundHash);
    this.held.set(roundHash, version);
  }

  /**
   * One sync of the loop: the peers once, the round list, then the rounds that `roundsToSync` picks.
   * A round that fails does not stop the others.
   */
  private async syncLoop(open: ActionHashB64 | undefined, request: SyncRequest): Promise<void> {
    const peers = this.refreshPeers();
    try {
      await this.fetchRounds();
    } finally {
      // The open round is fetched even when the round list failed.
      await Promise.all([
        peers,
        ...roundsToSync(this.rounds, this.held, open, request).map((hash) =>
          this.fetchRound(hash).catch((e) => console.warn('whatsnext: could not fetch a round', e)),
        ),
      ]);
    }
  }

  /**
   * Syncs at once, then on each peer signal and every 15 seconds while the document is visible.
   * `roundHash` is the round that is open, if any. Without one, the loop serves the round list
   * and fetches every listed round. Returns the stop function.
   *
   * At most one sync is in flight and one waits. Syncs that signals start are at least
   * one second apart.
   */
  start(roundHash?: ActionHashB64): () => void {
    const queue = coalesce(
      (request: SyncRequest) => this.syncLoop(roundHash, request),
      mergeRequests,
      SIGNAL_GAP_MS,
      (e) => console.warn('whatsnext: could not refetch', e),
    );
    const onSignal = (signal: WhatsnextSignal) => {
      // The records in the signal show now. The fetch below confirms them later.
      this.receive(signal.changes);
      const rounds = signal.type === 'RoundChanged' ? [encodeHashToBase64(signal.round)] : [];
      queue.request({ all: false, rounds }, true);
    };
    const unsubscribe = this.client.onSignal(onSignal);
    // A write in another window of this person arrives here, in the same form as a peer signal.
    const unlisten = this.windows?.listen(onSignal);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') queue.request({ all: true, rounds: [] }, false);
    }, REFETCH_INTERVAL_MS);
    queue.request({ all: true, rounds: [] }, false);
    return () => {
      queue.stop();
      unsubscribe();
      unlisten?.();
      clearInterval(timer);
    };
  }

  async createRound(
    round: Round,
    items: { title: string; description: string }[],
    frames: TemplateFrame[],
  ): Promise<ActionHashB64> {
    const record = await this.client.createRound(round);
    const round_hash = record.signed_action.hashed.hash;
    const made = { rounds: [created(record)], items: [] as VersionedRecord[], frames: [] as VersionedRecord[] };
    for (const item of items) made.items.push(created(await this.client.createItem({ round_hash, ...item, trashed: false })));
    for (const frame of frames) made.frames.push(created(await this.client.createFrame({ round_hash, ...frame, trashed: false })));
    await this.syncAfterWrite(this.syncRounds());
    await this.notify({ type: 'RoundsChanged', changes: made });
    return encodeHashToBase64(round_hash);
  }

  async updateRound(v: Versioned<Round>, changes: Partial<Round>): Promise<void> {
    const record = await this.client.updateRound(updateInput(v, changes));
    await this.syncAfterWrite(this.syncRounds());
    await this.notifyRound(v.originalHash, { rounds: [updated(v, record)] });
  }

  /** The round goes out of every member's list. It stays on the DHT. */
  removeRound(v: Versioned<Round>): Promise<void> {
    return this.updateRound(v, { trashed: true });
  }

  async addItem(roundHash: ActionHashB64, title: string, description: string): Promise<void> {
    const round_hash = decodeHashFromBase64(roundHash);
    const record = await this.client.createItem({ round_hash, title, description, trashed: false });
    await this.wrote(roundHash, { items: [created(record)] });
  }

  async updateItem(v: Versioned<Item>, changes: Partial<Item>): Promise<void> {
    const record = await this.client.updateItem(updateInput(v, changes));
    await this.wrote(encodeHashToBase64(v.entry.round_hash), { items: [updated(v, record)] });
  }

  async addFrame(roundHash: ActionHashB64, frame: TemplateFrame): Promise<void> {
    const round_hash = decodeHashFromBase64(roundHash);
    const record = await this.client.createFrame({ round_hash, ...frame, trashed: false });
    await this.wrote(roundHash, { frames: [created(record)] });
  }

  async updateFrame(v: Versioned<Frame>, changes: Partial<Frame>): Promise<void> {
    const record = await this.client.updateFrame(updateInput(v, changes));
    await this.wrote(encodeHashToBase64(v.entry.round_hash), { frames: [updated(v, record)] });
  }

  /** A person changes a score by setting a new one. */
  async setScore(
    roundHash: ActionHashB64,
    itemHash: ActionHashB64,
    frameHash: ActionHashB64,
    value: number,
    reason: string,
    pass: 1 | 2,
  ): Promise<void> {
    const record = await this.client.createScore({
      round_hash: decodeHashFromBase64(roundHash),
      item_hash: decodeHashFromBase64(itemHash),
      frame_hash: decodeHashFromBase64(frameHash),
      value,
      reason,
      pass,
    });
    await this.wrote(roundHash, { scores: [record] });
  }

  async setAllocation(roundHash: ActionHashB64, points: Record<ActionHashB64, number>): Promise<void> {
    const record = await this.client.setAllocation({
      round_hash: decodeHashFromBase64(roundHash),
      points: Object.entries(points).map(([frameHash, p]) => ({
        frame_hash: decodeHashFromBase64(frameHash),
        points: p,
      })),
    });
    await this.wrote(roundHash, { allocations: [record] });
  }

  /** After a write inside a round: fetch the round again, then tell the peers. */
  private async wrote(roundHash: ActionHashB64, changes: Changes): Promise<void> {
    await this.syncAfterWrite(this.syncRound(roundHash));
    await this.notifyRound(roundHash, changes);
  }

  /**
   * Never throws. The write is already stored when this runs, so a failed sync must not
   * report a failed write. The next signal or timer tick fetches the data.
   */
  private async syncAfterWrite(sync: Promise<void>): Promise<void> {
    try {
      await sync;
    } catch (e) {
      console.warn('whatsnext: could not refetch after a write', e);
    }
  }

  private notifyRound(roundHash: ActionHashB64, changes: Changes): Promise<void> {
    return this.notify({ type: 'RoundChanged', round: decodeHashFromBase64(roundHash), changes });
  }

  /**
   * Never throws. The write is already stored when this runs,
   * and a peer that gets no signal refetches within 15 seconds.
   */
  private async notify(signal: WhatsnextSignal): Promise<void> {
    // The other windows of this person first: they need no peer to be online.
    this.windows?.post(signal);
    const targets = signalTargets(this.peers, encodeHashToBase64, this.getStatuses());
    if (targets.length === 0) return;
    try {
      await this.client.notifyPeers(targets, signal);
    } catch (e) {
      console.warn('whatsnext: could not notify peers; they refetch on the timer', e);
    }
  }

  /** A failure keeps the last known peers, so it cannot fail the sync that asked. */
  private async refreshPeers(): Promise<void> {
    try {
      const all = await this.getPeers();
      this.participants = Math.max(1, all.length);
      this.peers = all.filter((peer) => encodeHashToBase64(peer) !== this.myPubKeyB64);
    } catch (e) {
      console.warn('whatsnext: could not read the peers', e);
    }
  }
}

/** A record that a create just made: it is its own original. */
function created(record: VersionedRecord['record']): VersionedRecord {
  return { original_hash: record.signed_action.hashed.hash, record };
}

/** A record that an update of `v` just made. */
function updated(v: Versioned<unknown>, record: VersionedRecord['record']): VersionedRecord {
  return { original_hash: decodeHashFromBase64(v.originalHash), record };
}

function updateInput<T>(v: Versioned<T>, changes: Partial<T>) {
  return {
    original_hash: decodeHashFromBase64(v.originalHash),
    previous_hash: decodeHashFromBase64(v.latestHash),
    entry: { ...v.entry, ...changes },
  };
}
