import { pgTable, serial, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const emailSubscribersTable = pgTable("email_subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  source: text("source").notNull().default("website_popup"),
  isNew: boolean("is_new").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertEmailSubscriberSchema = createInsertSchema(emailSubscribersTable).omit({ id: true, createdAt: true, isNew: true });
export type InsertEmailSubscriber = (typeof insertEmailSubscriberSchema)["_output"];
export type EmailSubscriber = typeof emailSubscribersTable.$inferSelect;

export const emailBlastsTable = pgTable("email_blasts", {
  id: serial("id").primaryKey(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  blastType: text("blast_type").notNull().default("announcement"),
  recipientCount: text("recipient_count").notNull().default("0"),
  status: text("status").notNull().default("sent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type EmailBlast = typeof emailBlastsTable.$inferSelect;
