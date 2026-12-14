import {
  normalizeTenantRole,
  normalizeTenantSlug,
  platformRoleForTenantRole,
  tenantRoleHasAdminAccess,
} from "../modules/tenantAccess/tenantAccess.service";

describe("tenant professional role access", () => {
  it("normalizes supported role labels", () => {
    expect(normalizeTenantRole("Member")).toBe("member");
    expect(normalizeTenantRole("Gym Staff")).toBe("staff");
    expect(normalizeTenantRole("Gym Admin")).toBe("admin");
    expect(normalizeTenantRole("Gym Partner")).toBe("owner");
    expect(normalizeTenantRole("Trainer")).toBe("trainer");
  });

  it("rejects malformed tenant identifiers and unknown roles", () => {
    expect(normalizeTenantSlug("YMCA-Yonkers")).toBe("ymca-yonkers");
    expect(normalizeTenantSlug("../global-admin")).toBeUndefined();
    expect(normalizeTenantRole("global admin")).toBeUndefined();
  });

  it("never maps a tenant role to the global admin role", () => {
    expect(platformRoleForTenantRole("admin")).toBe("user");
    expect(platformRoleForTenantRole("owner")).toBe("user");
    expect(platformRoleForTenantRole("trainer")).toBe("trainer");
  });

  it("limits tenant management capability to staff, admin, and owner", () => {
    expect(tenantRoleHasAdminAccess("member")).toBe(false);
    expect(tenantRoleHasAdminAccess("trainer")).toBe(false);
    expect(tenantRoleHasAdminAccess("staff")).toBe(true);
    expect(tenantRoleHasAdminAccess("admin")).toBe(true);
    expect(tenantRoleHasAdminAccess("owner")).toBe(true);
  });
});