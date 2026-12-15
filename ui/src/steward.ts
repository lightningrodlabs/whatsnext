const STEWARD_ROLES = ['Steward', 'Progenitor'];

/** True when any group lists a role named 'Steward' or 'Progenitor'. */
export function isSteward(accountabilities: [unknown, { role: { name: string } }[]][]): boolean {
  return accountabilities.some(([, roles]) => roles.some((r) => STEWARD_ROLES.includes(r.role.name)));
}
