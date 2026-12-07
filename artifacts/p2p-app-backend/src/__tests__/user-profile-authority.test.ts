import { sanitizeUserProfileUpdates } from "../modules/user/user.service";

describe("profile update authority boundary", () => {
  test("drops tenant and privilege fields while preserving profile fields", () => {
    const result = sanitizeUserProfileUpdates({
      firstName: "Sebastian",
      bio: "KMF owner",
      tenantId: "kmf-fitness",
      gymAdminTenantIds: ["kmf-fitness"],
      role: "admin",
      isVerified: true,
      subscriptionTier: "annual",
    } as any);

    expect(result).toEqual({
      firstName: "Sebastian",
      bio: "KMF owner",
    });
    expect(result).not.toHaveProperty("tenantId");
    expect(result).not.toHaveProperty("gymAdminTenantIds");
    expect(result).not.toHaveProperty("role");
  });
});