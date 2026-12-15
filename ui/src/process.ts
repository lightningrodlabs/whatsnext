import type { ActionHashB64 } from '@holochain/client';
import { STAGES, STAGE_NAMES, type Progress, type Round, type Stage } from './types';

export interface FrameBar {
  frameHash: ActionHashB64;
  /** People who scored every live item in this frame. */
  complete: number;
  of: number;
  /** Nobody scored any item in this frame. */
  unscored: boolean;
}

export interface ProcessView {
  /** "Step 2 of 5: Score" */
  label: string;
  groupLine: string;
  personalLine: string | null;
  /** 0 to 1, or null for no bar. */
  bar: number | null;
  /** Empty outside score and rescore. */
  frameBars: FrameBar[];
  /** null for members and in 'collect'. */
  back: Stage | null;
  /** null for members and in 'final'. */
  next: Stage | null;
  /** "12 of 20 people scored. Reveal now?" */
  nextQuestion: string | null;
}

/** The question for moving into a stage, keyed by that stage. */
const QUESTION: Record<Stage, string> = {
  collect: '',
  score: 'Start scoring?',
  reveal: 'Reveal now?',
  rescore: 'Start the re-score?',
  final: 'Close the prioritization?',
};

function cellsLine(p: Progress): string {
  const { split, mixed, aligned } = p.cells;
  return `${split} cells split, ${mixed} mixed, ${aligned} aligned`;
}

function groupLine(stage: Stage, p: Progress): string {
  switch (stage) {
    case 'collect':
      return `${p.items} items, ${p.frames} frames`;
    case 'score':
      return `${p.scorers} of ${p.participants} people scored. ${p.allocators} split their points`;
    case 'rescore':
      return `${p.scorers} of ${p.participants} people re-scored. ${p.allocators} split their points. ${p.changed} scores changed`;
    case 'reveal':
    case 'final':
      return cellsLine(p);
  }
}

function personalLine(round: Round, p: Progress, amSteward: boolean): string | null {
  switch (round.stage) {
    case 'collect':
      // A steward can add in every case. A member only with a round switch on.
      return amSteward || round.members_add_items || round.members_add_frames ? 'Add items and frames' : null;
    case 'score':
      return p.mine.total === 0 ? 'Pick a frame to start' : `You scored ${p.mine.scored} of ${p.mine.total}`;
    case 'reveal':
      return 'Read the split cells first';
    case 'rescore':
      return 'Change a score only where the discussion moved you';
    case 'final':
      return null;
  }
}

/** Every text and number of the process bar. */
export function processView(round: Round, p: Progress, amSteward: boolean): ProcessView {
  const stage = round.stage;
  const index = STAGES.indexOf(stage);
  const scoring = stage === 'score' || stage === 'rescore';
  const group = groupLine(stage, p);
  const back = amSteward && index > 0 ? STAGES[index - 1] : null;
  const next = amSteward && index < STAGES.length - 1 ? STAGES[index + 1] : null;
  return {
    label: `Step ${index + 1} of ${STAGES.length}: ${STAGE_NAMES[stage]}`,
    groupLine: group,
    personalLine: personalLine(round, p, amSteward),
    bar: scoring ? (p.participants > 0 ? p.scorers / p.participants : 0) : null,
    frameBars: scoring
      ? Object.entries(p.perFrame).map(([frameHash, f]) => ({
          frameHash,
          complete: f.complete,
          of: p.participants,
          unscored: f.scorers === 0,
        }))
      : [],
    back,
    next,
    nextQuestion: next ? `${group}. ${QUESTION[next]}` : null,
  };
}

/** The visible and accessible text of one frame's bar. */
export function frameBarText(name: string, bar: FrameBar): string {
  const text = `${name}: ${bar.complete} of ${bar.of} people scored every item`;
  return bar.unscored ? `${text}. Nobody has scored it yet` : text;
}

export type Tab = 'items' | 'score' | 'results';

/**
 * The tabs of a round and the one that opens first, by stage.
 * Collect has nothing to score or show yet, so it has the items and frames alone.
 */
export function tabsFor(stage: Stage): { tabs: Tab[]; active: Tab } {
  switch (stage) {
    case 'collect':
      return { tabs: ['items'], active: 'items' };
    case 'score':
    case 'rescore':
      return { tabs: ['items', 'score', 'results'], active: 'score' };
    case 'reveal':
    case 'final':
      return { tabs: ['items', 'score', 'results'], active: 'results' };
  }
}

export const TAB_NAMES: Record<Tab, string> = { items: 'Items and frames', score: 'Score', results: 'Results' };
