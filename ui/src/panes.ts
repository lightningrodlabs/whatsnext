import type { ActionHashB64, AgentPubKeyB64 } from '@holochain/client';
import { cellStats, effectiveScores, passForStage, visibleScores } from './aggregate';
import type { Members } from './steward';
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

/**
 * The line under the Items or Frames heading in collect: what the list is, and who can change it.
 * In a group with members, it tells a steward why the edit tools show while the switch for members is off.
 */
export function collectHint(
  kind: 'item' | 'frame',
  round: Round,
  amSteward: boolean,
  members: Members = 'some',
): string {
  const what =
    kind === 'item'
      ? 'Items are the options the group ranks.'
      : 'Frames are the points of view. Each person scores every item in every frame.';
  const plural = kind === 'item' ? 'items' : 'frames';
  const membersAdd = round.stage === 'collect' && (kind === 'item' ? round.members_add_items : round.members_add_frames);
  // A steward in a group with no known members reads nothing about members.
  if (amSteward && members !== 'some') return what;
  let who: string;
  if (amSteward)
    who = membersAdd
      ? `Any member can add ${plural}. As a steward, you can also edit and remove them.`
      : `Members cannot add ${plural} here. As a steward, you can add, edit and remove them.`;
  else who = membersAdd ? `You can add ${plural}. Stewards can edit and remove them.` : `Only stewards add ${plural} here.`;
  return `${what} ${who}`;
}

/** The placeholder of the field for a new heading. Stored as `group`. */
export const FRAME_HEADING_PLACEHOLDER = 'New heading, such as "Users"';

/** The headings to pick from: each one once, trimmed, in the order given, blank ones left out. */
export function headings(groups: string[]): string[] {
  return [...new Set(groups.map((g) => g.trim()).filter((g) => g !== ''))];
}

/** What the heading of a frame is for. Shown beside the form that adds a frame. */
export const FRAME_HEADING_HINT =
  'The heading sorts the frames into sets, such as "Users" and "Delivery". Frames with the same heading show together. It does not change the result.';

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

/** The top of an importance slider. */
export const SLIDER_MAX = 10;

/**
 * Slider positions to points. The points keep the ratios of the sliders and sum to 100,
 * so no slider can go over a total. All sliders at 0 gives all points 0.
 */
export function pointsFromSliders(
  sliders: Record<ActionHashB64, number>,
  liveFrameHashes: ActionHashB64[],
): Record<ActionHashB64, number> {
  const values = liveFrameHashes.map((f) => Math.max(0, sliders[f] ?? 0));
  const sum = values.reduce((a, v) => a + v, 0);
  const points: Record<ActionHashB64, number> = {};
  if (sum === 0) {
    for (const f of liveFrameHashes) points[f] = 0;
    return points;
  }
  const exact = values.map((v) => (v / sum) * 100);
  const floors = exact.map(Math.floor);
  let left = 100 - floors.reduce((a, v) => a + v, 0);
  // The points left after rounding down go to the largest remainders.
  const order = exact.map((v, i) => ({ i, rest: v - floors[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  liveFrameHashes.forEach((f, i) => (points[f] = floors[i]));
  return points;
}

/** Saved points to slider positions: the largest sits at the top, the others keep their ratio to it. */
export function slidersFromPoints(
  points: Record<ActionHashB64, number>,
  liveFrameHashes: ActionHashB64[],
): Record<ActionHashB64, number> {
  const max = Math.max(0, ...liveFrameHashes.map((f) => points[f] ?? 0));
  const sliders: Record<ActionHashB64, number> = {};
  for (const f of liveFrameHashes) sliders[f] = max === 0 ? 0 : Math.round(((points[f] ?? 0) / max) * SLIDER_MAX);
  return sliders;
}

/** The color of the frame at `index` in the share bar. Hues spread evenly, so neighbors differ. */
export function shareColor(index: number, count: number): string {
  return `hsl(${Math.round((360 * index) / Math.max(1, count))} 55% 50%)`;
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
