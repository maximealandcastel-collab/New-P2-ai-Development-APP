import {
  ALLOWED_SIGNUP_TENANTS,
  normalizeTenantId,
  isPublicSignupRoleAllowed,
  tenantScopeForUser,
} from "../config/tenants";

describe("enterprise tenant allowlist", () => {
  test("allows the activated KMF and YMCA tenants", () => {
    expect(ALLOWED_SIGNUP_TENANTS).toEqual(["kmf-fitness", "ymca-yonkers"]);
    expect(normalizeTenantId("KMF-FITNESS")).toBe("kmf-fitness");
    expect(normalizeTenantId(" YMCA-YONKERS ")).toBe("ymca-yonkers");
  });

  test("rejects arbitrary client-supplied tenant IDs", () => {
    expect(normalizeTenantId("unapproved-gym")).toBeUndefined();
    expect(normalizeTenantId(null)).toBeUndefined();
  });

  test("allows ordinary P2P roles but rejects protected tenant escalation", () => {
    expect(isPublicSignupRoleAllowed(undefined, "trainer")).toBe(true);
    expect(isPublicSignupRoleAllowed(undefined, "user")).toBe(true);
    expect(isPublicSignupRoleAllowed("ymca-yonkers", "trainer")).toBe(false);
    expect(isPublicSignupRoleAllowed("ymca-yonkers", "admin")).toBe(false);
  });

  test("retains dynamic tenant scope without granting global admin access", () => {
    expect(
      tenantScopeForUser({
        role: "user",
        tenantId: "ymca-yonkers",
        gymAdminTenantIds: ["ymca-yonkers", "dynamic-gym"],
      }),
    ).toEqual({
      tenantId: "ymca-yonkers",
      gymAdminTenantIds: ["ymca-yonkers", "dynamic-gym"],
      capabilities: ["gym_admin"],
    });
  });
});
