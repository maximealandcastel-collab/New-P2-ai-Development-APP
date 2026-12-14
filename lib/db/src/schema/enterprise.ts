import { pgTable, serial, text, integer, boolean, timestamp, decimal, varchar } from "drizzle-orm/pg-core";

export const enterpriseLeads = pgTable("enterprise_leads", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  company: text("company"),
  title: text("title"),
  city: text("city"),
  source: text("source").notNull().default("manual"),
  segment: text("segment").notNull().default("enterprise_high"),
  status: text("status").notNull().default("new"),
  hunterVerified: boolean("hunter_verified").default(false),
  hunterScore: integer("hunter_score"),
  notes: text("notes"),
  lastContactedAt: timestamp("last_contacted_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const emailTemplates = pgTable("email_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  segment: text("segment").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  ctaLink: text("cta_link"),
  isActive: boolean("is_active").default(false),
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  segment: text("segment").notNull(),
  templateId: integer("template_id"),
  templateName: text("template_name"),
  recipientCount: integer("recipient_count").default(0),
  sentCount: integer("sent_count").default(0),
  openCount: integer("open_count").default(0),
  clickCount: integer("click_count").default(0),
  bounceCount: integer("bounce_count").default(0),
  status: text("status").notNull().default("pending"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const senderRails = pgTable("sender_rails", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  segment: text("segment").notNull(),
  domain: text("domain"),
  fromEmail: text("from_email"),
  resendKeyMasked: text("resend_key_masked"),
  warmupStage: integer("warmup_stage").default(0),
  warmupStartedAt: timestamp("warmup_started_at"),
  dailyCap: integer("daily_cap").default(50),
  sentToday: integer("sent_today").default(0),
  totalSent: integer("total_sent").default(0),
  bounceRate: decimal("bounce_rate", { precision: 5, scale: 2 }).default("0"),
  status: text("status").notNull().default("warming"),
  isPaused: boolean("is_paused").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const smsList = pgTable("sms_list", {
  id: serial("id").primaryKey(),
  phone: text("phone").notNull(),
  name: text("name"),
  segment: text("segment").notNull().default("enterprise_sms"),
  optIn: boolean("opt_in").default(true),
  optOut: boolean("opt_out").default(false),
  lastSmsSentAt: timestamp("last_sms_sent_at"),
  status: text("status").default("active"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainerProfiles = pgTable("trainer_profiles", {
  id: serial("id").primaryKey(),
  gymId: text("gym_id"),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  photoUrl: text("photo_url"),
  specialties: text("specialties"),
  bio: text("bio"),
  rating: decimal("rating", { precision: 3, scale: 2 }).default("0"),
  reviewCount: integer("review_count").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const gymCulture = pgTable("gym_culture", {
  id: serial("id").primaryKey(),
  gymId: text("gym_id").notNull(),
  mission: text("mission"),
  tone: text("tone"),
  keywords: text("keywords"),
  aiGenerated: text("ai_generated"),
  brandVibe: text("brand_vibe"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const domainHealth = pgTable("domain_health", {
  id: serial("id").primaryKey(),
  domain: text("domain").notNull(),
  railSegment: text("rail_segment"),
  totalSent: integer("total_sent").default(0),
  bounceRate: decimal("bounce_rate", { precision: 5, scale: 2 }).default("0"),
  complaintRate: decimal("complaint_rate", { precision: 5, scale: 2 }).default("0"),
  warmupComplete: boolean("warmup_complete").default(false),
  warmupCompletedAt: timestamp("warmup_completed_at"),
  status: text("status").default("warming"),
  rotationNeeded: boolean("rotation_needed").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const suppressedEmails = pgTable("suppressed_emails", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow(),
});
