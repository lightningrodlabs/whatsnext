import type { ActionHashB64, AgentPubKeyB64 } from '@holochain/client';
import { STAGES, type AllocationRec, type Alignment, type CellStats, type Progress, type ScoreRec, type Stage, type Weights } from './types';

const ALIGNED_MAX_SD = 0.7;
const MIXED_MAX_SD = 1.2;

const cellKey = (r: ScoreRec) => `${r.author}|${r.itemHash}|${r.frameHash}`;

/** Keeps the latest record per author, item, frame and pass. */
export function latestScores(scores: ScoreRec[]): ScoreRec[] {
  const latest = new Map<string, ScoreRec>();
  for (const r of scores) {
    const key = `${cellKey(r)}|${r.pass}`;
    const prev = latest.get(key);
    if (!prev || r.timestamp >= prev.timestamp) latest.set(key, r);
  }
  return [...latest.values()];
}

/** collect: none. score: my pass 1. reveal and rescore: all pass 1 plus my pass 2. final: all. */
export function visibleScores(scores: ScoreRec[], stage: Stage, me: AgentPubKeyB64): ScoreRec[] {
  switch (stage) {
    case 'collect':
      return [];
    case 'score':
      return scores.filter((r) => r.pass === 1 && r.author === me);
    case 'reveal':
    case 'rescore':
      return scores.filter((r) => r.pass === 1 || r.author === me);
    case 'final':
      return scores;
  }
}

/** Per author, item and frame: the pass-2 record when present, else the pass-1 record. */
export function effectiveScores(scores: ScoreRec[]): ScoreRec[] {
  const eff = new Map<string, ScoreRec>();
  for (const r of scores) {
    const key = cellKey(r);
    const prev = eff.get(key);
    if (!prev || r.pass >= prev.pass) eff.set(key, r);
  }
  return [...eff.values()];
}

/** score -> 1, rescore -> 2, any other stage -> null (scoring is closed). */
export function passForStage(stage: Stage): 1 | 2 | null {
  if (stage === 'score') return 1;
  if (stage === 'rescore') return 2;
  return null;
}

export function cellStats(values: number[]): CellStats {
  const n = values.length;
  if (n === 0) return { n, mean: null, sd: null, alignment: 'none' };
  const mean = values.reduce((a, v) => a + v, 0) / n;
  if (n === 1) return { n, mean, sd: null, alignment: 'none' };
  const sd = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / n);
  const alignment: Alignment = sd <= ALIGNED_MAX_SD ? 'aligned' : sd <= MIXED_MAX_SD ? 'mixed' : 'split';
  return { n, mean, sd, alignment };
}

/** Rows are items, columns are frames. Scores for hashes not in the lists are ignored. */
export function grid(
  scores: ScoreRec[],
  itemHashes: ActionHashB64[],
  frameHashes: ActionHashB64[],
): Record<ActionHashB64, Record<ActionHashB64, CellStats>> {
  const values: Record<ActionHashB64, Record<ActionHashB64, number[]>> = {};
  for (const i of itemHashes) {
    values[i] = {};
    for (const f of frameHashes) values[i][f] = [];
  }
  for (const r of scores) values[r.itemHash]?.[r.frameHash]?.push(r.value);
  const g: Record<ActionHashB64, Record<ActionHashB64, CellStats>> = {};
  for (const i of itemHashes) {
    g[i] = {};
    for (const f of frameHashes) g[i][f] = cellStats(values[i][f]);
  }
  return g;
}

/** Latest allocation per author, mean points per live frame, scaled to sum 100. No usable points: equal weights. */
export function groupWeights(allocs: AllocationRec[], frameHashes: ActionHashB64[]): Weights {
  const latest = new Map<AgentPubKeyB64, AllocationRec>();
  for (const a of allocs) {
    const prev = latest.get(a.author);
    if (!prev || a.timestamp >= prev.timestamp) latest.set(a.author, a);
  }
  // The mean divides every frame by the same author count, so scaling the sums gives the same result.
  const sums: Weights = {};
  let total = 0;
  for (const f of frameHashes) {
    let sum = 0;
    for (const a of latest.values()) {
      const p = a.points[f];
      if (Number.isFinite(p) && p > 0) sum += p;
    }
    sums[f] = sum;
    total += sum;
  }
  const weights: Weights = {};
  for (const f of frameHashes) weights[f] = total > 0 ? (sums[f] * 100) / total : 100 / frameHashes.length;
  return weights;
}

/** Weighted mean of cell means over frames with n >= 1 and weight > 0. No such frame: null. */
export function combined(row: Record<ActionHashB64, CellStats>, weights: Weights): number | null {
  let weighted = 0;
  let weightSum = 0;
  for (const [f, cell] of Object.entries(row)) {
    const w = weights[f] ?? 0;
    if (cell.n >= 1 && cell.mean !== null && w > 0) {
      weighted += w * cell.mean;
      weightSum += w;
    }
  }
  return weightSum > 0 ? weighted / weightSum : null;
}

/** Item hashes sorted by combined score, highest first, null last, ties in input order. */
export function rank(
  g: ReturnType<typeof grid>,
  itemHashes: ActionHashB64[],
  weights: Weights,
): { itemHash: ActionHashB64; score: number | null }[] {
  const rows = itemHashes.map((itemHash) => ({ itemHash, score: g[itemHash] ? combined(g[itemHash], weights) : null }));
  // Array.prototype.sort is stable, so ties keep input order.
  return rows.sort((a, b) => {
    if (a.score === null) return b.score === null ? 0 : 1;
    if (b.score === null) return -1;
    return b.score - a.score;
  });
}

/** Counts for the process view. `allScores` is the unfiltered output of `latestScores`. */
export function progress(
  allScores: ScoreRec[],
  allocs: AllocationRec[],
  itemHashes: ActionHashB64[],
  frameHashes: ActionHashB64[],
  stage: Stage,
  me: AgentPubKeyB64,
  participants: number,
): Progress {
  const items = new Set(itemHashes);
  const frames = new Set(frameHashes);
  const live = allScores.filter((r) => items.has(r.itemHash) && frames.has(r.frameHash));
  const pass: 1 | 2 = stage === 'rescore' || stage === 'final' ? 2 : 1;
  const current = live.filter((r) => r.pass === pass);

  const scorers = new Set(current.map((r) => r.author)).size;

  const perFrame: Progress['perFrame'] = {};
  for (const f of frameHashes) {
    const itemsByAuthor = new Map<AgentPubKeyB64, Set<ActionHashB64>>();
    for (const r of current) {
      if (r.frameHash !== f) continue;
      if (!itemsByAuthor.has(r.author)) itemsByAuthor.set(r.author, new Set());
      itemsByAuthor.get(r.author)!.add(r.itemHash);
    }
    let complete = 0;
    for (const scored of itemsByAuthor.values()) if (scored.size === itemHashes.length) complete++;
    perFrame[f] = { scorers: itemsByAuthor.size, complete };
  }

  const myCurrent = current.filter((r) => r.author === me);
  const myFrames = new Set(myCurrent.map((r) => r.frameHash));
  const mine = { scored: myCurrent.length, total: itemHashes.length * myFrames.size };

  const cells = { aligned: 0, mixed: 0, split: 0, none: 0 };
  if (stage !== 'collect' && stage !== 'score') {
    const basis = stage === 'final' ? effectiveScores(live) : live.filter((r) => r.pass === 1);
    const g = grid(basis, itemHashes, frameHashes);
    for (const i of itemHashes) for (const f of frameHashes) cells[g[i][f].alignment]++;
  }

  const pass1 = new Map<string, number>();
  for (const r of live) if (r.pass === 1) pass1.set(cellKey(r), r.value);
  let changed = 0;
  for (const r of live) {
    if (r.pass !== 2) continue;
    const before = pass1.get(cellKey(r));
    if (before !== undefined && before !== r.value) changed++;
  }

  return {
    stage,
    step: STAGES.indexOf(stage) + 1,
    participants: Math.max(participants, new Set(live.map((r) => r.author)).size),
    items: itemHashes.length,
    frames: frameHashes.length,
    scorers,
    allocators: new Set(allocs.map((a) => a.author)).size,
    perFrame,
    mine,
    cells,
    changed,
  };
}
