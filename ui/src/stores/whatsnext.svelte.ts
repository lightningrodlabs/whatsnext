import {
  decodeHashFromBase64,
  encodeHashToBase64,
  type ActionHashB64,
  type AgentPubKey,
  type AgentPubKeyB64,
} from '@holochain/client';
import { latestScores } from '../aggregate';
import { toAllocationRec, toScoreRec, toVersioned } from '../records';
import { coalesce, mergeRequests, roundsToSync, SIGNAL_GAP_MS, type SyncRequest } from '../sync';
import type { TemplateFrame } from '../templates';
import type { AllocationRec, Frame, Item, Round, ScoreRec, Versioned } from '../types';
import type { WhatsnextClient, WhatsnextSignal } from '../whatsnext-client';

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
  /** Each round fetched so far, with the version (latest hash) it had at that fetch. */
  private held = new Map<ActionHashB64, ActionHashB64>();
  /** The other people in the tool instance, as of the last sync. */
  private peers: AgentPubKey[] = [];

  constructor(
    private client: WhatsnextClient,
    readonly amSteward: boolean,
    private getPeers: () => Promise<AgentPubKey[]>,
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
    this.rounds = present(decoded(rounds, (v) => toVersioned<Round>(v), 'a round'));
  }

  private async fetchRound(roundHash: ActionHashB64): Promise<void> {
    const round_hash = decodeHashFromBase64(roundHash);
    const version = this.rounds.find((r) => r.originalHash === roundHash)?.latestHash ?? '';
    let fetched = this.fetched.get(roundHash);
    if (!fetched) {
      fetched = { scores: new Map(), allocations: new Map() };
      this.fetched.set(roundHash, fetched);
    }
    const known = (held: Map<ActionHashB64, unknown>) => [...held.keys()].map(decodeHashFromBase64);
    const [items, frames, scores, allocations] = await Promise.all([
      this.client.getItems(round_hash),
      this.client.getFrames(round_hash),
      this.client.getScores({ round_hash, known: known(fetched.scores) }),
      this.client.getAllocations({ round_hash, known: known(fetched.allocations) }),
    ]);
    const hashOf = (record: (typeof scores)[number]) => encodeHashToBase64(record.signed_action.hashed.hash);
    decoded(scores, toScoreRec, 'a score').forEach((score, i) => fetched.scores.set(hashOf(scores[i]), score));
    decoded(allocations, toAllocationRec, 'an allocation').forEach((allocation, i) =>
      fetched.allocations.set(hashOf(allocations[i]), allocation),
    );
    this.data = {
      ...this.data,
      [roundHash]: {
        items: present(decoded(items, (v) => toVersioned<Item>(v), 'an item')),
        frames: present(decoded(frames, (v) => toVersioned<Frame>(v), 'a frame')),
        scores: latestScores(present([...fetched.scores.values()])),
        allocations: present([...fetched.allocations.values()]),
      },
    };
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
    const unsubscribe = this.client.onSignal((signal) => {
      const rounds = signal.type === 'RoundChanged' ? [encodeHashToBase64(signal.round)] : [];
      queue.request({ all: false, rounds }, true);
    });
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') queue.request({ all: true, rounds: [] }, false);
    }, REFETCH_INTERVAL_MS);
    queue.request({ all: true, rounds: [] }, false);
    return () => {
      queue.stop();
      unsubscribe();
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
    for (const item of items) await this.client.createItem({ round_hash, ...item, trashed: false });
    for (const frame of frames) await this.client.createFrame({ round_hash, ...frame, trashed: false });
    await this.syncAfterWrite(this.syncRounds());
    await this.notify({ type: 'RoundsChanged' });
    return encodeHashToBase64(round_hash);
  }

  async updateRound(v: Versioned<Round>, changes: Partial<Round>): Promise<void> {
    await this.client.updateRound(updateInput(v, changes));
    await this.syncAfterWrite(this.syncRounds());
    await this.notifyRound(v.originalHash);
  }

  /** The round goes out of every member's list. It stays on the DHT. */
  removeRound(v: Versioned<Round>): Promise<void> {
    return this.updateRound(v, { trashed: true });
  }

  async addItem(roundHash: ActionHashB64, title: string, description: string): Promise<void> {
    const round_hash = decodeHashFromBase64(roundHash);
    await this.client.createItem({ round_hash, title, description, trashed: false });
    await this.wrote(roundHash);
  }

  async updateItem(v: Versioned<Item>, changes: Partial<Item>): Promise<void> {
    await this.client.updateItem(updateInput(v, changes));
    await this.wrote(encodeHashToBase64(v.entry.round_hash));
  }

  async addFrame(roundHash: ActionHashB64, frame: TemplateFrame): Promise<void> {
    const round_hash = decodeHashFromBase64(roundHash);
    await this.client.createFrame({ round_hash, ...frame, trashed: false });
    await this.wrote(roundHash);
  }

  async updateFrame(v: Versioned<Frame>, changes: Partial<Frame>): Promise<void> {
    await this.client.updateFrame(updateInput(v, changes));
    await this.wrote(encodeHashToBase64(v.entry.round_hash));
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
    await this.client.createScore({
      round_hash: decodeHashFromBase64(roundHash),
      item_hash: decodeHashFromBase64(itemHash),
      frame_hash: decodeHashFromBase64(frameHash),
      value,
      reason,
      pass,
    });
    await this.wrote(roundHash);
  }

  async setAllocation(roundHash: ActionHashB64, points: Record<ActionHashB64, number>): Promise<void> {
    await this.client.setAllocation({
      round_hash: decodeHashFromBase64(roundHash),
      points: Object.entries(points).map(([frameHash, p]) => ({
        frame_hash: decodeHashFromBase64(frameHash),
        points: p,
      })),
    });
    await this.wrote(roundHash);
  }

  /** After a write inside a round: fetch the round again, then tell the peers. */
  private async wrote(roundHash: ActionHashB64): Promise<void> {
    await this.syncAfterWrite(this.syncRound(roundHash));
    await this.notifyRound(roundHash);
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

  private notifyRound(roundHash: ActionHashB64): Promise<void> {
    return this.notify({ type: 'RoundChanged', round: decodeHashFromBase64(roundHash) });
  }

  /**
   * Never throws. The write is already stored when this runs,
   * and a peer that gets no signal refetches within 15 seconds.
   */
  private async notify(signal: WhatsnextSignal): Promise<void> {
    if (this.peers.length === 0) return;
    try {
      await this.client.notifyPeers(this.peers, signal);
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

function updateInput<T>(v: Versioned<T>, changes: Partial<T>) {
  return {
    original_hash: decodeHashFromBase64(v.originalHash),
    previous_hash: decodeHashFromBase64(v.latestHash),
    entry: { ...v.entry, ...changes },
  };
}
