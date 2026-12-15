import {
  SignalType,
  type ActionHash,
  type AgentPubKey,
  type AppClient,
  type Record as HcRecord,
} from '@holochain/client';
import { toPlain } from './plain';
import { ROLE_NAME, ZOME_NAME, type Frame, type Item, type Round } from './types';

/**
 * The records a write made, sent inside the signal. The receiver shows them at once
 * and does not wait for gossip to bring them.
 */
export interface Changes {
  rounds?: VersionedRecord[];
  items?: VersionedRecord[];
  frames?: VersionedRecord[];
  scores?: HcRecord[];
  allocations?: HcRecord[];
}

export type WhatsnextSignal =
  | { type: 'RoundsChanged'; changes?: Changes }
  | { type: 'RoundChanged'; round: ActionHash; changes?: Changes };

/** What `get_rounds`, `get_items` and `get_frames` return per entry: the latest record of one original. */
export interface VersionedRecord {
  original_hash: ActionHash;
  record: HcRecord;
}

export interface UpdateInput<T> {
  original_hash: ActionHash;
  previous_hash: ActionHash;
  entry: T;
}

/** `known` lists the hashes the caller already holds. The zome leaves them out of the result. */
export interface GetNewInput {
  round_hash: ActionHash;
  known: ActionHash[];
}

export interface ScoreInput {
  round_hash: ActionHash;
  item_hash: ActionHash;
  frame_hash: ActionHash;
  value: number;
  reason: string;
  pass: number;
}

export interface AllocationInput {
  round_hash: ActionHash;
  points: { frame_hash: ActionHash; points: number }[];
}

/**
 * The only place in the UI that knows zome function names.
 * Payload field names are snake_case, the same as in the zome.
 */
export class WhatsnextClient {
  constructor(
    public client: AppClient,
    public roleName: string = ROLE_NAME,
  ) {}

  private call<T>(fn_name: string, payload: unknown): Promise<T> {
    return this.client.callZome({
      role_name: this.roleName,
      zome_name: ZOME_NAME,
      fn_name,
      // Stripped of reactive proxies here, once, so no caller can pass store or
      // component state that the Moss iframe bridge cannot clone.
      payload: toPlain(payload),
    }) as Promise<T>;
  }

  /** Calls `cb` for each signal of this zome. Returns the unsubscribe function. */
  onSignal(cb: (signal: WhatsnextSignal) => void): () => void {
    return this.client.on('signal', (signal) => {
      if (signal.type !== SignalType.App) return;
      if (signal.value.zome_name !== ZOME_NAME) return;
      const payload = signal.value.payload as WhatsnextSignal;
      if (payload && typeof payload === 'object' && 'type' in payload) cb(payload);
    });
  }

  createRound(round: Round): Promise<HcRecord> {
    return this.call('create_round', round);
  }

  updateRound(input: UpdateInput<Round>): Promise<HcRecord> {
    return this.call('update_round', input);
  }

  getRounds(): Promise<VersionedRecord[]> {
    return this.call('get_rounds', null);
  }

  createItem(item: Item): Promise<HcRecord> {
    return this.call('create_item', item);
  }

  updateItem(input: UpdateInput<Item>): Promise<HcRecord> {
    return this.call('update_item', input);
  }

  /** Every item of the round, trashed ones included. `roundHash` is the round's original hash. */
  getItems(roundHash: ActionHash): Promise<VersionedRecord[]> {
    return this.call('get_items', roundHash);
  }

  createFrame(frame: Frame): Promise<HcRecord> {
    return this.call('create_frame', frame);
  }

  updateFrame(input: UpdateInput<Frame>): Promise<HcRecord> {
    return this.call('update_frame', input);
  }

  /** Every frame of the round, trashed ones included. `roundHash` is the round's original hash. */
  getFrames(roundHash: ActionHash): Promise<VersionedRecord[]> {
    return this.call('get_frames', roundHash);
  }

  createScore(score: ScoreInput): Promise<HcRecord> {
    return this.call('create_score', score);
  }

  getScores(input: GetNewInput): Promise<HcRecord[]> {
    return this.call('get_scores', input);
  }

  setAllocation(allocation: AllocationInput): Promise<HcRecord> {
    return this.call('set_allocation', allocation);
  }

  getAllocations(input: GetNewInput): Promise<HcRecord[]> {
    return this.call('get_allocations', input);
  }

  notifyPeers(peers: AgentPubKey[], signal: WhatsnextSignal): Promise<null> {
    return this.call('notify_peers', { peers, signal });
  }
}
