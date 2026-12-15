import { titleReady } from './setup';
import type { Round } from './types';

/** What the edit form of a round holds. */
export interface RoundDraft {
  title: string;
  description: string;
  membersAddItems: boolean;
  membersAddFrames: boolean;
}

/** Only a steward edits or removes a round. */
export function canEditRound(amSteward: boolean): boolean {
  return amSteward;
}

export function roundDraft(round: Round): RoundDraft {
  return {
    title: round.title,
    description: round.description,
    membersAddItems: round.members_add_items,
    membersAddFrames: round.members_add_frames,
  };
}

/** The fields of the round that the draft changes, trimmed. Never the stage or `trashed`. */
export function roundChanges(round: Round, draft: RoundDraft): Partial<Round> {
  const changes: Partial<Round> = {};
  const title = draft.title.trim();
  const description = draft.description.trim();
  if (title !== round.title) changes.title = title;
  if (description !== round.description) changes.description = description;
  if (draft.membersAddItems !== round.members_add_items) changes.members_add_items = draft.membersAddItems;
  if (draft.membersAddFrames !== round.members_add_frames) changes.members_add_frames = draft.membersAddFrames;
  return changes;
}

/** Save needs a title, as in the setup form, and at least one change. */
export function canSaveRound(round: Round, draft: RoundDraft): boolean {
  return titleReady(draft.title) && Object.keys(roundChanges(round, draft)).length > 0;
}

export function removeRoundQuestion(title: string): string {
  return `Remove the prioritization "${title}"? It goes away for everyone. You cannot bring it back.`;
}

/** What an open round shows after a steward removed it. */
export const ROUND_REMOVED_TEXT = 'A steward removed this prioritization.';
