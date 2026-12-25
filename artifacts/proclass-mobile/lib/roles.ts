export type MobileRole = 'student' | 'teacher' | 'moderator' | 'admin' | 'super_admin' | 'owner';

export function normalizeMobileRole(role: unknown): MobileRole {
  const normalized = String(role || 'student').trim().toLowerCase().replace(/-/g, '_').replace(/\s+/g, '_');
  if (normalized === 'basic_admin') return 'admin';
  if (normalized === 'superadmin') return 'super_admin';
  if (normalized === 'student' || normalized === 'teacher' || normalized === 'moderator' || normalized === 'admin' || normalized === 'super_admin' || normalized === 'owner') {
    return normalized;
  }
  return 'student';
}

export function isMobileStudent(role: unknown): boolean {
  return typeof role === 'string' && role.trim().length > 0 && normalizeMobileRole(role) === 'student';
}

export function isMobileAdmin(role: unknown): boolean {
  const normalized = normalizeMobileRole(role);
  return normalized === 'admin' || normalized === 'super_admin' || normalized === 'owner';
}

export function isMobileSuperAdmin(role: unknown): boolean {
  const normalized = normalizeMobileRole(role);
  return normalized === 'super_admin' || normalized === 'owner';
}

/** The one account that controls the whole app. The server checks this too. */
export const SUPER_ADMIN_UID = 'loGI3rIEZ6SJOqDIc88I2BwnrDj2';

export function isConfiguredSuperAdmin(uid: unknown): boolean {
  return typeof uid === 'string' && uid === SUPER_ADMIN_UID;
}
