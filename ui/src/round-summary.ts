import type { AgentPubKeyB64 } from '@holochain/client';
import { progress as countProgress } from './aggregate';
import type { RoundData } from './stores/whatsnext.svelte';
import { STAGES, STAGE_NAMES, type Progress, type Round, type Versioned } from './types';

/** The rounds the round list shows: all that are not trashed. */
export function listedRounds(rounds: Versioned<Round>[]): Versioned<Round>[] {
  return rounds.filter((r) => !r.entry.trashed);
}

/** The counts of one round, over its items and frames that are not trashed. */
export function roundProgress(round: Round, data: RoundData, me: AgentPubKeyB64, participants: number): Progress {
  const live = (list: { originalHash: string; entry: { trashed: boolean } }[]) =>
    list.filter((v) => !v.entry.trashed).map((v) => v.originalHash);
  return countProgress(data.scores, data.allocations, live(data.items), live(data.frames), round.stage, me, participants);
}

/** The round list's one-line process text: the step and the completion of the current stage. */
export function roundSummary(round: Round, progress: Progress): { step: string; completion: string } {
  const step = `Step ${STAGES.indexOf(round.stage) + 1} of ${STAGES.length}: ${STAGE_NAMES[round.stage]}`;
  switch (round.stage) {
    case 'collect':
      return { step, completion: `${progress.frames} frames` };
    case 'score':
    case 'rescore':
      return { step, completion: `${progress.scorers} of ${progress.participants} scored` };
    case 'reveal':
    case 'final': {
      const { split, mixed, aligned } = progress.cells;
      return { step, completion: `${split} split, ${mixed} mixed, ${aligned} aligned` };
    }
  }
}

/** What the round list says when there are no rounds. Only a steward can start one. */
export function emptyRoundsText(amSteward: boolean): string {
  return amSteward ? 'No rounds yet.' : 'No rounds yet. A steward can start one.';
}
