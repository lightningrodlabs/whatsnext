const STEWARD_ROLES = ['Steward', 'Progenitor'];

/** True when any group lists a role named 'Steward' or 'Progenitor'. */
export function isSteward(accountabilities: [unknown, { role: { name: string } }[]][]): boolean {
  return accountabilities.some(([, roles]) => roles.some((r) => STEWARD_ROLES.includes(r.role.name)));
}

/**
 * Whether the group has people who are not stewards.
 * 'none': everyone is a steward (outside Moss).
 * 'some': this person is a Member, or a Steward of a stewarded group.
 * 'unknown': this person is a Progenitor. Moss reports that role to every member of an open group,
 * and to the one creator of a stewarded group, and the tool cannot tell the two apart.
 */
export type Members = 'none' | 'unknown' | 'some';

/** `null` is outside Moss. */
export function membersOf(accountabilities: [unknown, { role: { name: string } }[]][] | null): Members {
  if (accountabilities === null) return 'none';
  const names = accountabilities.flatMap(([, roles]) => roles.map((r) => r.role.name));
  return names.length > 0 && names.every((n) => n === 'Progenitor') ? 'unknown' : 'some';
}

/** The two "members can add" switches show unless everyone is known to be a steward. */
export function showMemberSwitches(members: Members): boolean {
  return members !== 'none';
}

/** The note under the switches while the tool cannot tell whether the group has members. */
export function memberSwitchNote(members: Members): string {
  return members === 'unknown' ? 'These two switches matter only in a group where some people are not stewards.' : '';
}
