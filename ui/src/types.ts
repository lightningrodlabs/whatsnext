import type { ActionHash, ActionHashB64, AgentPubKeyB64 } from '@holochain/client';

export const ROLE_NAME = 'whatsnext';
export const ZOME_NAME = 'whatsnext';

export type Stage = 'collect' | 'score' | 'reveal' | 'rescore' | 'final';
export const STAGES: Stage[] = ['collect', 'score', 'reveal', 'rescore', 'final'];
export const STAGE_NAMES: Record<Stage, string> = {
  collect: 'Collect',
  score: 'Score',
  reveal: 'Reveal',
  rescore: 'Re-score',
  final: 'Final',
};

export interface Round {
  title: string;
  description: string;
  stage: Stage;
  members_add_items: boolean;
  members_add_frames: boolean;
  /** A removed round. The round list hides it. */
  trashed: boolean;
}

export interface Item {
  round_hash: ActionHash;
  title: string;
  description: string;
  trashed: boolean;
}

export interface Frame {
  round_hash: ActionHash;
  group: string;
  name: string;
  question: string;
  trashed: boolean;
}

export interface Versioned<T> {
  originalHash: ActionHashB64;
  latestHash: ActionHashB64;
  author: AgentPubKeyB64;
  entry: T;
  /** When the latest record was written, in milliseconds. */
  timestamp?: number;
}

export interface ScoreRec {
  hash: ActionHashB64;
  author: AgentPubKeyB64;
  timestamp: number;
  itemHash: ActionHashB64;
  frameHash: ActionHashB64;
  value: number;
  reason: string;
  pass: 1 | 2;
}

export interface AllocationRec {
  author: AgentPubKeyB64;
  timestamp: number;
  points: Record<ActionHashB64, number>;
}

export type Alignment = 'none' | 'aligned' | 'mixed' | 'split';

export interface CellStats {
  n: number;
  mean: number | null;
  sd: number | null;
  alignment: Alignment;
}

export type Weights = Record<ActionHashB64, number>;

export interface Progress {
  stage: Stage;
  /** 1 to 5 */
  step: number;
  /** People in the tool instance, never below `scorers`. */
  participants: number;
  /** Live counts. */
  items: number;
  frames: number;
  /** People with at least one score in the current pass. */
  scorers: number;
  /** People with an allocation. */
  allocators: number;
  perFrame: Record<ActionHashB64, { scorers: number; complete: number }>;
  mine: { scored: number; total: number };
  cells: { aligned: number; mixed: number; split: number; none: number };
  /** Pass-2 scores whose value differs from the same person's pass-1 value. */
  changed: number;
}
