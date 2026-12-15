import type { ActionHashB64, AgentPubKeyB64 } from '@holochain/client';
import { effectiveScores, groupWeights, visibleScores } from './aggregate';
import type { AllocationRec, CellStats, ScoreRec, Stage, Weights } from './types';

/** Results show from the reveal on. */
export function resultsVisible(stage: Stage): boolean {
  return stage === 'reveal' || stage === 'rescore' || stage === 'final';
}

/** One score per person, item and frame: what the person may see in this stage. */
export function shownScores(scores: ScoreRec[], stage: Stage, me: AgentPubKeyB64): ScoreRec[] {
  return effectiveScores(visibleScores(scores, stage, me));
}

/** My shown scores on live items and frames. */
export function myScoreCount(
  scores: ScoreRec[],
  stage: Stage,
  me: AgentPubKeyB64,
  liveItemHashes: ActionHashB64[],
  liveFrameHashes: ActionHashB64[],
): number {
  const items = new Set(liveItemHashes);
  const frames = new Set(liveFrameHashes);
  return shownScores(scores, stage, me).filter(
    (r) => r.author === me && items.has(r.itemHash) && frames.has(r.frameHash),
  ).length;
}

export function myScoreText(n: number): string {
  return `You have ${n} ${n === 1 ? 'score' : 'scores'} so far.`;
}

const oneDecimal = (v: number) => v.toFixed(1);

export function cellText(stats: CellStats): string {
  return stats.n === 0 || stats.mean === null ? '–' : oneDecimal(stats.mean);
}

/** A text marker, so alignment reads without color. */
export function cellMarker(stats: CellStats): string {
  if (stats.alignment === 'mixed') return '•';
  if (stats.alignment === 'split') return '••';
  return '';
}

export function cellTitle(stats: CellStats): string {
  if (stats.n === 0 || stats.mean === null) return 'No scores';
  const count = stats.n === 1 ? '1 score' : `${stats.n} scores`;
  const sd = stats.sd === null ? 'no standard deviation' : `standard deviation ${oneDecimal(stats.sd)}`;
  return `${count}, mean ${oneDecimal(stats.mean)}, ${sd}`;
}

/** The accessible name of a grid cell. */
export function cellLabel(itemTitle: string, frameName: string, stats: CellStats): string {
  if (stats.n === 0 || stats.mean === null) return `${itemTitle}, ${frameName}: no scores`;
  const alignment = stats.alignment === 'none' ? 'one score' : stats.alignment;
  return `${itemTitle}, ${frameName}: mean ${oneDecimal(stats.mean)}, ${alignment}`;
}

export interface CellRow {
  author: AgentPubKeyB64;
  /** The effective value: pass 2 when present, else pass 1. */
  value: number;
  reason: string;
  /** "3 → 4" when the person has both passes, else null. */
  change: string | null;
}

/**
 * One row per person of a cell, highest value first. Takes the visible scores of that cell, both passes.
 * A pass-2 score with an empty reason shows the person's pass-1 reason.
 */
export function cellRows(scoresOfCell: ScoreRec[]): CellRow[] {
  const pass1 = new Map<AgentPubKeyB64, ScoreRec>();
  const pass2 = new Map<AgentPubKeyB64, ScoreRec>();
  for (const r of scoresOfCell) (r.pass === 1 ? pass1 : pass2).set(r.author, r);
  return effectiveScores(scoresOfCell)
    .map((r) => {
      const before = pass1.get(r.author);
      const after = pass2.get(r.author);
      return {
        author: r.author,
        value: r.value,
        reason: r.reason.trim() === '' && before ? before.reason : r.reason,
        change: before && after ? `${before.value} → ${after.value}` : null,
      };
    })
    .sort((a, b) => b.value - a.value);
}

/**
 * The rows of the cell dialog: `cellRows` over the scores of one cell that the person may see
 * in this stage. In 'rescore', no pass-2 score of another person is in the result.
 */
export function cellDetailRows(
  scores: ScoreRec[],
  stage: Stage,
  me: AgentPubKeyB64,
  itemHash: ActionHashB64,
  frameHash: ActionHashB64,
): CellRow[] {
  return cellRows(
    visibleScores(scores, stage, me).filter((r) => r.itemHash === itemHash && r.frameHash === frameHash),
  );
}

export type WeightSource = 'group' | 'mine' | 'whatif';

/**
 * Group: the group weights of all allocations. Mine: of my allocation only.
 * What-if: the slider values, the group weight for a frame without one.
 */
export function weightsFor(
  source: WeightSource,
  allocations: AllocationRec[],
  me: AgentPubKeyB64,
  liveFrameHashes: ActionHashB64[],
  whatIf: Weights,
): Weights {
  if (source === 'mine') return groupWeights(allocations.filter((a) => a.author === me), liveFrameHashes);
  const group = groupWeights(allocations, liveFrameHashes);
  if (source === 'group') return group;
  const weights: Weights = {};
  for (const f of liveFrameHashes) weights[f] = whatIf[f] ?? group[f];
  return weights;
}

export function rankText(score: number | null): string {
  return score === null ? 'no scores' : oneDecimal(score);
}

/** Sequential blue ramp, steps 100 to 700 of the dataviz reference palette, light to dark. */
const RAMP = [
  '#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced',
  '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e',
];
const DARK_INK = '#000000';
const LIGHT_INK = '#ffffff';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

function luminance(c: number[]): number {
  const lin = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

/**
 * The cell fill for a mean on the 1 to 5 scale, light for 1 and dark for 5,
 * with the text ink of higher contrast. No mean: null, the cell keeps the surface.
 */
export function meanColor(mean: number | null): { fill: string; ink: string } | null {
  if (mean === null) return null;
  const t = (Math.min(5, Math.max(1, mean)) - 1) / 4;
  const pos = t * (RAMP.length - 1);
  const i = Math.min(Math.floor(pos), RAMP.length - 2);
  const [a, b] = [rgb(RAMP[i]), rgb(RAMP[i + 1])];
  const c = a.map((v, k) => v + (b[k] - v) * (pos - i));
  const l = luminance(c);
  // WCAG contrast against black is (l + 0.05) / 0.05, against white 1.05 / (l + 0.05).
  const ink = (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? DARK_INK : LIGHT_INK;
  return { fill: toHex(c), ink };
}
