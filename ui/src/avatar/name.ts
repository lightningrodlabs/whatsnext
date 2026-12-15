import type { AgentPubKeyB64 } from '@holochain/client';
import type { ProfileLike } from './source';

/** Every base64 agent key starts with these characters, so they tell nobody apart. */
const KEY_PREFIX = 'uhCAk';
const SHORT_KEY_LENGTH = 8;

/**
 * The text that names a person: the nickname of their Moss profile.
 * With no profile or a blank nickname, and outside Moss: a short part of the agent key.
 */
export function agentName(profile: ProfileLike | null | undefined, agent: AgentPubKeyB64): string {
  const nickname = profile?.nickname?.trim();
  if (nickname) return nickname;
  const start = agent.startsWith(KEY_PREFIX) ? KEY_PREFIX.length : 0;
  return `${agent.slice(start, start + SHORT_KEY_LENGTH)}…`;
}
