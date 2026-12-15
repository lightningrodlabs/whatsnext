import {
  decodeHashFromBase64,
  encodeHashToBase64,
  type ActionHashB64,
  type AgentPubKey,
  type AgentPubKeyB64,
} from '@holochain/client';
import { latestScores } from '../aggregate';
import { toAllocationRec, toScoreRec, toVersioned } from '../records';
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

/** Every score and allocation fetched so far for one round, by action hash. */
interface Fetched {
  scores: Map<ActionHashB64, ScoreRec>;
  allocations: Map<ActionHashB64, AllocationRec>;
}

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

  async syncRounds(): Promise<void> {
    const [rounds] = await Promise.all([this.client.getRounds(), this.refreshPeers()]);
    this.rounds = rounds.map((v) => toVersioned<Round>(v));
  }

  /** Fetches the items and frames again, and the scores and allocations that are not held yet. */
  async syncRound(roundHash: ActionHashB64): Promise<void> {
    const round_hash = decodeHashFromBase64(roundHash);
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
      this.refreshPeers(),
    ]);
    for (const record of scores) {
      const score = toScoreRec(record);
      fetched.scores.set(score.hash, score);
    }
    for (const record of allocations) {
      fetched.allocations.set(encodeHashToBase64(record.signed_action.hashed.hash), toAllocationRec(record));
    }
    this.data = {
      ...this.data,
      [roundHash]: {
        items: items.map((v) => toVersioned<Item>(v)),
        frames: frames.map((v) => toVersioned<Frame>(v)),
        scores: latestScores([...fetched.scores.values()]),
        allocations: [...fetched.allocations.values()],
      },
    };
  }

  /**
   * Syncs at once, then on each peer signal and every 15 seconds while the document is visible.
   * `roundHash` is the round that is open, if any. Returns the stop function.
   */
  start(roundHash?: ActionHashB64): () => void {
    const sync = async (withRound: boolean) => {
      try {
        await Promise.all([this.syncRounds(), withRound && roundHash ? this.syncRound(roundHash) : undefined]);
      } catch (e) {
        console.warn('whatsnext: could not refetch', e);
      }
    };
    const unsubscribe = this.client.onSignal((signal) => {
      const forOpenRound = signal.type === 'RoundChanged' && encodeHashToBase64(signal.round) === roundHash;
      void sync(forOpenRound);
    });
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void sync(true);
    }, REFETCH_INTERVAL_MS);
    void sync(true);
    return () => {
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
