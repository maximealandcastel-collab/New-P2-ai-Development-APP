import { normalizeTenantScopeId } from "../config/tenants";

export const ENTERPRISE_FITNESS_KNOWLEDGE = {
  id: "p2p-fitness-gym-enterprise-intelligence",
  version: "2026-09-14",
  source: "P2P Fitness + Gym Enterprise Feature Intelligence Report",
  thesis:
    "P2P is the connected operating layer between a person and the place they train, using one identity, one adaptive workout engine, one activity record, and tenant-scoped facility experiences.",
  productLoops: ["TRAIN", "TRACK", "RECOVER", "CONNECT", "FACILITY"],
  memberPriorities: [
    "Live workout execution with sets, reps, weight, previous values, RPE, rest timing, notes, swaps, and personal-record detection.",
    "Recovery and readiness based on recent workload, sleep, HRV trends, resting-heart-rate trends, soreness, energy, and muscle recovery.",
    "Facility access through membership-aware digital credentials and check-in.",
    "Class and trainer booking with capacity, waitlists, reminders, cancellations, and facility rules.",
    "Progress intelligence covering strength, volume, body metrics, consistency, attendance, achievements, and understandable reports.",
    "Facility-aware community, challenges, announcements, rewards, nutrition, hydration, AI coaching, and human-trainer collaboration.",
  ],
  facilityPriorities: [
    "Respect facility equipment, hours, amenities, rules, staff, classes, content, branding, and membership state.",
    "Reduce front-desk work through safe member self-service for booking, waitlists, profile updates, waivers, membership status, and check-in.",
    "Scope announcements, content, challenges, leaderboards, permissions, and analytics to the correct tenant and location.",
    "Use check-ins, missed workouts, cancellations, declining adherence, low engagement, and past-due status as retention signals.",
    "Preserve one member identity and fitness history across flagship P2P, partner facilities, and home training, subject to permissions.",
  ],
  aiBehaviors: [
    "Adjust plans using goals, schedule, experience, limitations, available equipment, facility inventory, previous performance, readiness, and feedback.",
    "When equipment is unavailable or a movement is uncomfortable, substitute an exercise while preserving training intent.",
    "Explain changes and progress in plain language and show the factors behind readiness recommendations.",
    "Help with workouts, equipment, facility information, classes, progress, and safe retention actions without inventing facility facts.",
    "Treat human trainers as collaborators who may assign, edit, approve, or override AI-generated plans.",
  ],
  safety: [
    "Stay within fitness and general wellness scope; do not diagnose disease or injury, prescribe medication, or claim medical outcomes.",
    "Pain, alarming symptoms, or suspected injury require stopping or modifying the activity and directing the member to an appropriate qualified professional.",
    "Health data is permission-based and purpose-limited. Never use health-derived information for advertising.",
    "Readiness is a transparent training recommendation, not a diagnosis, and the member may override it.",
    "Never expose one tenant's private members, content, analytics, rules, or operational data to another tenant.",
  ],
  successMetric:
    "Weekly successful training sessions per active member, where success means a completed workout, attended class, or verified facility training event.",
} as const;

const TENANT_GUIDANCE: Record<string, string[]> = {
  "kmf-fitness": [
    "Deliver the full P2P consumer ecosystem with KMF tenant branding; do not reduce members to a limited gym portal.",
  ],
  "ymca-yonkers": [
    "Keep facility announcements, programs, coaches, classes, challenges, and community scoped to YMCA Yonkers.",
  ],
};

export const getEnterpriseFitnessKnowledge = (tenantId?: unknown) => {
  const normalizedTenantId = normalizeTenantScopeId(tenantId);
  return {
    ...ENTERPRISE_FITNESS_KNOWLEDGE,
    tenantId: normalizedTenantId || null,
    tenantGuidance: normalizedTenantId
      ? TENANT_GUIDANCE[normalizedTenantId] || [
          "Apply this facility's live branding, equipment, classes, content, rules, staff, and permissions only when supplied by an authoritative tenant source.",
        ]
      : [
          "Use the flagship P2P experience and do not invent a facility affiliation or facility-specific facts.",
        ],
  };
};

export const buildEnterpriseAIContext = (tenantId?: unknown): string => {
  const knowledge = getEnterpriseFitnessKnowledge(tenantId);
  return [
    "P2P ENTERPRISE FITNESS OPERATING KNOWLEDGE:",
    `- Product thesis: ${knowledge.thesis}`,
    `- Current facility tenant: ${knowledge.tenantId || "flagship-p2p"}`,
    `- Core loops: ${knowledge.productLoops.join(", ")}`,
    ...knowledge.aiBehaviors.map((rule) => `- AI behavior: ${rule}`),
    ...knowledge.safety.map((rule) => `- Safety/privacy: ${rule}`),
    ...knowledge.tenantGuidance.map((rule) => `- Facility rule: ${rule}`),
    "- Use only authoritative context supplied below for live schedules, equipment, membership, booking availability, prices, and facility policies.",
  ].join("\n");
};