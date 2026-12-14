import {
  buildEnterpriseAIContext,
  getEnterpriseFitnessKnowledge,
} from "../knowledge/enterpriseFitnessKnowledge";

describe("enterprise fitness knowledge", () => {
  it("scopes facility guidance to the normalized tenant", () => {
    const knowledge = getEnterpriseFitnessKnowledge(" KMF-FITNESS ");

    expect(knowledge.tenantId).toBe("kmf-fitness");
    expect(knowledge.tenantGuidance.join(" ")).toContain("KMF tenant branding");
  });

  it("does not invent a tenant for the flagship experience", () => {
    const knowledge = getEnterpriseFitnessKnowledge("invalid tenant!");

    expect(knowledge.tenantId).toBeNull();
    expect(knowledge.tenantGuidance.join(" ")).toContain(
      "do not invent a facility affiliation",
    );
  });

  it("always injects safety, privacy, and authoritative-data rules", () => {
    const context = buildEnterpriseAIContext("ymca-yonkers");

    expect(context).toContain("do not diagnose disease or injury");
    expect(context).toContain("Never expose one tenant");
    expect(context).toContain("Use only authoritative context");
    expect(context).toContain("YMCA Yonkers");
  });
});