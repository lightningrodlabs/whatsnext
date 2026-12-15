import type { ActionHashB64, AgentPubKeyB64 } from '@holochain/client';
import { cellStats, effectiveScores, passForStage, visibleScores } from './aggregate';
import type { TemplateFrame } from './templates';
import type { AllocationRec, Frame, Round, ScoreRec, Stage, Versioned } from './types';

const filled = (s: string) => s.trim() !== '';

/** A steward adds in every stage. A member adds only in collect, with the round switch on. */
export function canAddItem(round: Round, amSteward: boolean): boolean {
  return amSteward || (round.stage === 'collect' && round.members_add_items);
}

export function canAddFrame(round: Round, amSteward: boolean): boolean {
  return amSteward || (round.stage === 'collect' && round.members_add_frames);
}

/** Only a steward edits or trashes items and frames. */
export function canEdit(amSteward: boolean): boolean {
  return amSteward;
}

export function itemReady(title: string): boolean {
  return filled(title);
}

export function frameReady(frame: TemplateFrame): boolean {
  return filled(frame.name) && filled(frame.question);
}

/** Live frames by `group`, groups in the order they first appear. */
export function framesByGroup(frames: Versioned<Frame>[]): { group: string; frames: Versioned<Frame>[] }[] {
  const groups = new Map<string, Versioned<Frame>[]>();
  for (const f of frames) {
    if (f.entry.trashed) continue;
    if (!groups.has(f.entry.group)) groups.set(f.entry.group, []);
    groups.get(f.entry.group)!.push(f);
  }
  return [...groups].map(([group, frames]) => ({ group, frames }));
}

export interface FrameCount {
  scored: number;
  total: number;
}

/**
 * Per live frame, the live items the person scored in `pass`.
 * `mine` holds only the person's own scores. A null pass counts an item scored in either pass once.
 */
export function myFrameCounts(
  mine: ScoreRec[],
  liveItemHashes: ActionHashB64[],
  liveFrameHashes: ActionHashB64[],
  pass: 1 | 2 | null,
): Record<ActionHashB64, FrameCount> {
  const items = new Set(liveItemHashes);
  const counts: Record<ActionHashB64, FrameCount> = {};
  for (const f of liveFrameHashes) {
    const scored = new Set(
      mine
        .filter((r) => r.frameHash === f && items.has(r.itemHash) && (pass === null || r.pass === pass))
        .map((r) => r.itemHash),
    );
    counts[f] = { scored: scored.size, total: liveItemHashes.length };
  }
  return counts;
}

export function frameCountText(c: FrameCount): string {
  return `${c.scored} of ${c.total} scored`;
}

/** Points over the live frames. Save needs whole numbers from 0 and a sum of 100 at most. */
export function allocationState(
  points: Record<ActionHashB64, number>,
  liveFrameHashes: ActionHashB64[],
): { sum: number; remaining: number; canSave: boolean } {
  const values = liveFrameHashes.map((f) => points[f] ?? 0);
  const sum = values.reduce((a, v) => a + v, 0);
  const valid = values.every((v) => Number.isInteger(v) && v >= 0);
  return { sum, remaining: 100 - sum, canSave: valid && sum <= 100 };
}

/** The person's latest points per live frame, 0 where none. */
export function myAllocation(
  allocs: AllocationRec[],
  me: AgentPubKeyB64,
  liveFrameHashes: ActionHashB64[],
): Record<ActionHashB64, number> {
  let latest: AllocationRec | undefined;
  for (const a of allocs) if (a.author === me && (!latest || a.timestamp >= latest.timestamp)) latest = a;
  const points: Record<ActionHashB64, number> = {};
  for (const f of liveFrameHashes) points[f] = latest?.points[f] ?? 0;
  return points;
}

export interface ScoreRow {
  itemHash: ActionHashB64;
  /** The person's own value and reason for the current pass, or their effective one when scoring is closed. */
  value: number | null;
  reason: string;
  /** rescore only: the person's pass-1 value and the mean of every pass-1 score of the cell. */
  pass1: number | null;
  pass1Mean: number | null;
}

/**
 * One row per live item of a frame. Reads only `visibleScores`, so in 'score'
 * no value of another person reaches the pane, not even as a mean.
 */
export function scoreRows(
  scores: ScoreRec[],
  stage: Stage,
  me: AgentPubKeyB64,
  frameHash: ActionHashB64,
  liveItemHashes: ActionHashB64[],
): ScoreRow[] {
  const visible = visibleScores(scores, stage, me).filter((r) => r.frameHash === frameHash);
  const own = visible.filter((r) => r.author === me);
  const pass = passForStage(stage);
  const shown = pass === null ? effectiveScores(own) : own.filter((r) => r.pass === pass);
  return liveItemHashes.map((itemHash) => {
    const mine = shown.find((r) => r.itemHash === itemHash);
    const row: ScoreRow = { itemHash, value: mine?.value ?? null, reason: mine?.reason ?? '', pass1: null, pass1Mean: null };
    if (stage === 'rescore') {
      const pass1 = visible.filter((r) => r.itemHash === itemHash && r.pass === 1);
      row.pass1 = pass1.find((r) => r.author === me)?.value ?? null;
      row.pass1Mean = cellStats(pass1.map((r) => r.value)).mean;
    }
    return row;
  });
}

/** The pass-1 context shown beside a rescore row. */
export function rescoreHint(row: ScoreRow): string {
  const mean = row.pass1Mean === null ? 'none' : row.pass1Mean.toFixed(1);
  return `Your first score: ${row.pass1 ?? 'none'}. Group mean: ${mean}`;
}

/** The DNA rejects a reason over this many UTF-8 bytes. */
export const MAX_REASON_BYTES = 2000;

export function reasonState(reason: string): { bytes: number; tooLong: boolean } {
  const bytes = new TextEncoder().encode(reason).length;
  return { bytes, tooLong: bytes > MAX_REASON_BYTES };
}

export function reasonTooLongText(bytes: number): string {
  return `Reason is too long (${bytes} of ${MAX_REASON_BYTES} bytes)`;
}

/** The reason field shows the person's unsaved draft when one exists, else the saved reason. */
export function reasonShown(saved: { reason: string } | null, draft: string | null): string {
  return draft ?? saved?.reason ?? '';
}
