// Mastodon role permissions (CredentialAccount.role.permissions is a bit-flag string).
export const PERMISSION = {
  administrator: 0x1,
  viewDashboard: 0x8,
  manageReports: 0x10,
};

export function hasPermission(account, flag) {
  const raw = account?.role?.permissions;
  if (raw === undefined || raw === null) return false;
  const bits = Number(raw);
  if (!Number.isFinite(bits)) return false;
  return (bits & PERMISSION.administrator) !== 0 || (bits & flag) !== 0;
}

/** Sidebar links to the server's moderation / admin pages, like Mastodon shows them. */
export const canModerate = (account) => hasPermission(account, PERMISSION.manageReports);
export const canAdminister = (account) => hasPermission(account, PERMISSION.viewDashboard);
