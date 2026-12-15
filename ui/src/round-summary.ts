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

/** The introduction the round list shows when there are no rounds. */
export const INTRO = {
  title: 'Decide together what comes next',
  lead:
    'WhatsNext helps a group rank a short list of options, such as features to build or posts to write. ' +
    'Everyone scores each option from several points of view, and then the group sees where it agrees and where it does not.',
  steps: [
    { name: STAGE_NAMES.collect, text: 'List the items to rank, and the frames (points of view) to judge them from.' },
    { name: STAGE_NAMES.score, text: 'Each person scores every item in every frame, from 1 to 5, with a reason. Nobody sees the scores of other people yet.' },
    { name: STAGE_NAMES.reveal, text: 'All scores show. The group talks about the cells where the scores are split.' },
    { name: STAGE_NAMES.rescore, text: 'Each person can change a score after the talk.' },
    { name: STAGE_NAMES.final, text: 'The ranked list shows, weighted by the frames that matter most to the group.' },
  ],
};

/** The one-line form of the introduction: the title and the five steps in order. */
export const INTRO_SUMMARY = `${INTRO.title}: ${INTRO.steps.map((s) => s.name).join(' → ')}`;

/** What the empty round list tells this person to do next. Only a steward can start a round. */
export function emptyRoundsText(amSteward: boolean): string {
  return amSteward
    ? 'Nothing is here yet. Start the first prioritization: pick a template, then add your items.'
    : 'Nothing is here yet. A steward of this group can start one. You will see it here.';
}
