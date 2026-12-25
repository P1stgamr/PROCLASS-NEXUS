export type AppRole = "student" | "teacher" | "moderator" | "admin" | "super_admin" | "owner";

/** The single configured account that can open the full administration panel. */
export const SUPER_ADMIN_UID = "loGI3rIEZ6SJOqDIc88I2BwnrDj2";

export function isConfiguredSuperAdmin(uid: unknown): boolean {
  return typeof uid === "string" && uid === SUPER_ADMIN_UID;
}

const ROLE_ALIASES: Record<string, AppRole> = {
  student: "student",
  teacher: "teacher",
  moderator: "moderator",
  admin: "admin",
  "basic admin": "admin",
  basic_admin: "admin",
  "super admin": "super_admin",
  superadmin: "super_admin",
  super_admin: "super_admin",
  owner: "owner",
};

export function normalizeRole(role: unknown): AppRole {
  const normalized = String(role || "student").trim().toLowerCase().replace(/-/g, "_").replace(/\s+/g, "_");
  return ROLE_ALIASES[normalized] || "student";
}

export function roleLabel(role: unknown): string {
  switch (normalizeRole(role)) {
    case "super_admin": return "Super Admin";
    case "admin": return "Basic Admin";
    case "owner": return "Owner";
    case "moderator": return "Moderator";
    case "teacher": return "Teacher";
    default: return "Student";
  }
}

export function isAdminRole(role: unknown): boolean {
  const normalized = normalizeRole(role);
  return normalized === "admin" || normalized === "super_admin" || normalized === "owner";
}

export function isSuperAdminRole(role: unknown): boolean {
  const normalized = normalizeRole(role);
  return normalized === "super_admin" || normalized === "owner";
}

export function isTeacherRole(role: unknown): boolean {
  return normalizeRole(role) === "teacher";
}

export function isStudentRole(role: unknown): boolean {
  return normalizeRole(role) === "student";
}