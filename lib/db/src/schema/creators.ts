import { pgTable, serial, text, timestamp, boolean, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const badgeStatusEnum = pgEnum("badge_status", [
  "not_claimed", "claimed", "eligible", "approved", "paid"
]);

export const creatorTypeEnum = pgEnum("creator_type", [
  "clipper", "ugc_creator", "editor", "social_growth", "multi_platform"
]);

export const cuCreatorsTable = pgTable("cu_creators", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  creatorType: text("creator_type").notNull().default("clipper"),
  tiktokHandle: text("tiktok_handle"),
  instagramHandle: text("instagram_handle"),
  youtubeHandle: text("youtube_handle"),
  snapchatHandle: text("snapchat_handle"),
  stripeAccountId: text("stripe_account_id"),
  stripeOnboarded: boolean("stripe_onboarded").notNull().default(false),
  badgeStatus: text("badge_status").notNull().default("not_claimed"),
  tier: text("tier").notNull().default("Starter"),
  totalViews: integer("total_views").notNull().default(0),
  totalEarningsCents: integer("total_earnings_cents").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cuCampaignApplicationsTable = pgTable("cu_campaign_applications", {
  id: serial("id").primaryKey(),
  creatorId: integer("creator_id").notNull(),
  campaignId: text("campaign_id").notNull(),
  campaignName: text("campaign_name").notNull(),
  status: text("status").notNull().default("pending"),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  reviewedAt: timestamp("reviewed_at"),
  reviewNote: text("review_note"),
});

export const cuSubmissionsTable = pgTable("cu_submissions", {
  id: serial("id").primaryKey(),
  creatorId: integer("creator_id").notNull(),
  campaignId: text("campaign_id").notNull(),
  campaignName: text("campaign_name").notNull(),
  platform: text("platform").notNull(),
  contentUrl: text("content_url").notNull(),
  caption: text("caption"),
  cpmRate: integer("cpm_rate_cents").notNull().default(100),
  status: text("status").notNull().default("pending"),
  views: integer("views").notNull().default(0),
  likes: integer("likes").notNull().default(0),
  comments: integer("comments").notNull().default(0),
  shares: integer("shares").notNull().default(0),
  payoutCents: integer("payout_cents").notNull().default(0),
  payoutStatus: text("payout_status").notNull().default("pending"),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  reviewedAt: timestamp("reviewed_at"),
  reviewNote: text("review_note"),
});

export const cuPageViewsTable = pgTable("cu_page_views", {
  id: serial("id").primaryKey(),
  path: text("path").notNull(),
  visitorId: text("visitor_id"),
  referrer: text("referrer"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cuTransactionsTable = pgTable("cu_transactions", {
  id: serial("id").primaryKey(),
  creatorId: integer("creator_id").notNull(),
  submissionId: integer("submission_id"),
  type: text("type").notNull().default("cpm_payout"),
  amountCents: integer("amount_cents").notNull(),
  stripeTransferId: text("stripe_transfer_id"),
  status: text("status").notNull().default("pending"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCreatorSchema = createInsertSchema(cuCreatorsTable).omit({
  id: true, createdAt: true, passwordHash: true, stripeAccountId: true,
  stripeOnboarded: true, badgeStatus: true, tier: true, totalViews: true, totalEarningsCents: true
});
export type InsertCreator = (typeof insertCreatorSchema)["_output"];
export type Creator = typeof cuCreatorsTable.$inferSelect;
