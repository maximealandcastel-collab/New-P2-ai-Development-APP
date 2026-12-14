/** Tenant identifiers are server-owned; never accept arbitrary client values. */
export const ALLOWED_SIGNUP_TENANTS = ["kmf-fitness", "ymca-yonkers"] as const;
export type TenantId = (typeof ALLOWED_SIGNUP_TENANTS)[number];

export const normalizeTenantId = (value: unknown): TenantId | undefined => {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  return ALLOWED_SIGNUP_TENANTS.includes(normalized as TenantId)
    ? (normalized as TenantId)
    : undefined;
};

export const normalizeTenantScopeId = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized) ? normalized : undefined;
};

export const isPublicSignupRoleAllowed = (
  tenantId: TenantId | undefined,
  role: unknown,
): boolean => role === "user" || (!tenantId && role === "trainer");

export const tenantScopeForUser = (user: {
  role?: string;
  tenantId?: string;
  tenantRole?: string;
  gymAdminTenantIds?: string[];
}) => {
  const tenantId = normalizeTenantScopeId(user.tenantId);
  const gymAdminTenantIds = Array.isArray(user.gymAdminTenantIds)
    ? Array.from(
        new Set(
          user.gymAdminTenantIds
            .map((id) => normalizeTenantScopeId(id))
            .filter((id): id is string => Boolean(id)),
        ),
      )
    : [];
  return {
    tenantId: tenantId || null,
    ...(user.tenantRole ? { tenantRole: user.tenantRole } : {}),
    gymAdminTenantIds,
    capabilities: [
      ...(user.role === "admin" ? ["global_admin"] : []),
      ...(gymAdminTenantIds.length ? ["gym_admin"] : []),
    ],
  };
};
